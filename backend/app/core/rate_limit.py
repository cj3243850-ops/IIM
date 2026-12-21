import asyncio
import json
import math
import threading
import time
from typing import Dict, Optional, Tuple
import jwt

from app.core.config import settings
from app.core.security import decode_access_token


class TokenBucketStore:
    """
    Thread-safe in-process Token Bucket rate limiter with bounded memory eviction.
    No Redis or external infra required.
    """

    def __init__(self, capacity: float, refill_per_sec: float, ttl_seconds: float = 1800.0):
        self.capacity = float(capacity)
        self.refill_per_sec = float(refill_per_sec)
        self.ttl_seconds = float(ttl_seconds)
        self._buckets: Dict[str, Tuple[float, float]] = {}  # key -> (tokens, last_monotonic)
        self._lock = threading.Lock()
        self._last_evict = time.monotonic()

    def configure(self, capacity: float, refill_per_sec: float) -> None:
        with self._lock:
            self.capacity = float(capacity)
            self.refill_per_sec = float(refill_per_sec)
            self._buckets.clear()

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()

    def consume(self, key: str, cost: float = 1.0) -> Tuple[bool, int, int]:
        now = time.monotonic()
        with self._lock:
            if now - self._last_evict > 300.0:
                cutoff = now - self.ttl_seconds
                stale = [k for k, (_, ts) in self._buckets.items() if ts < cutoff]
                for k in stale:
                    del self._buckets[k]
                self._last_evict = now

            tokens, last_ts = self._buckets.get(key, (self.capacity, now))
            elapsed = max(0.0, now - last_ts)
            tokens = min(self.capacity, tokens + elapsed * self.refill_per_sec)

            if tokens >= cost:
                tokens -= cost
                self._buckets[key] = (tokens, now)
                return True, 0, int(math.floor(tokens))

            deficit = cost - tokens
            retry_after = max(1, int(math.ceil(deficit / self.refill_per_sec))) if self.refill_per_sec > 0 else 60
            self._buckets[key] = (tokens, now)
            return False, retry_after, 0


class RateLimiterRegistry:
    """
    Holds tiered token buckets + global server concurrency guard.
    """

    def __init__(self):
        # Global bucket protects DB pool & event loop from aggregate floods
        self.global_bucket = TokenBucketStore(capacity=400.0, refill_per_sec=120.0)
        # Route-tier per-IP buckets
        self.auth_ip_bucket = TokenBucketStore(capacity=15.0, refill_per_sec=0.5)
        self.write_ip_bucket = TokenBucketStore(capacity=40.0, refill_per_sec=2.0)
        self.read_ip_bucket = TokenBucketStore(capacity=180.0, refill_per_sec=8.0)
        # Per-user / per-account buckets (resistant to distributed-IP floods)
        self.auth_account_bucket = TokenBucketStore(capacity=8.0, refill_per_sec=0.15)
        self.write_user_bucket = TokenBucketStore(capacity=20.0, refill_per_sec=1.0)
        self.read_user_bucket = TokenBucketStore(capacity=120.0, refill_per_sec=5.0)
        # Concurrency guard (bounded in-flight requests)
        self.max_concurrent = max(1, int(settings.MAX_CONCURRENT_REQUESTS))
        self._in_flight = 0
        self._conc_lock = threading.Lock()

    def try_acquire_slot(self) -> bool:
        with self._conc_lock:
            if self._in_flight >= self.max_concurrent:
                return False
            self._in_flight += 1
            return True

    def release_slot(self) -> None:
        with self._conc_lock:
            if self._in_flight > 0:
                self._in_flight -= 1

    def reset_all(self) -> None:
        for b in (
            self.global_bucket,
            self.auth_ip_bucket,
            self.write_ip_bucket,
            self.read_ip_bucket,
            self.auth_account_bucket,
            self.write_user_bucket,
            self.read_user_bucket,
        ):
            b.reset()


rate_limiter = RateLimiterRegistry()


def extract_client_ip(scope) -> str:
    headers = {k.decode("latin1").lower(): v.decode("latin1") for k, v in scope.get("headers", [])}
    if settings.TRUST_PROXY_HEADERS:
        xff = headers.get("x-forwarded-for", "")
        if xff:
            first_ip = xff.split(",")[0].strip()
            if first_ip:
                return first_ip
        xri = headers.get("x-real-ip", "").strip()
        if xri:
            return xri
    client = scope.get("client")
    return client[0] if client else "unknown"


def _extract_user_id_from_auth_header(headers: Dict[str, str]) -> Optional[str]:
    auth = headers.get("authorization", "")
    if not auth.lower().startswith("bearer "):
        return None
    token = auth[7:].strip()
    if not token:
        return None
    try:
        payload = decode_access_token(token)
        return str(payload.get("sub") or "") or None
    except jwt.PyJWTError:
        return None


class SecurityAndRateLimitMiddleware:
    """
    Pure ASGI middleware providing:
      1. Global concurrency & token-bucket overload protection (503 + Retry-After).
      2. Tiered Per-IP & Per-User Token-Bucket rate limiting (429 + Retry-After).
      3. Production HTTP security headers + no-store cache control on auth routes.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path = scope.get("path", "")
        method = (scope.get("method") or "GET").upper()

        # Skip rate limiting on CORS preflight OPTIONS so browsers receive CORS headers cleanly
        if method == "OPTIONS":
            await self.app(scope, receive, send)
            return

        # 1. Global concurrency & aggregate burst guard
        if not rate_limiter.try_acquire_slot():
            await self._send_json_error(
                send,
                status_code=503,
                detail="Server busy. Please retry shortly.",
                retry_after=2,
            )
            return

        try:
            g_ok, g_retry, _ = rate_limiter.global_bucket.consume("global")
            if not g_ok:
                await self._send_json_error(
                    send,
                    status_code=503,
                    detail="Service temporarily overloaded. Please retry shortly.",
                    retry_after=g_retry,
                )
                return

            client_ip = extract_client_ip(scope)
            headers_map = {k.decode("latin1").lower(): v.decode("latin1") for k, v in scope.get("headers", [])}
            user_id = _extract_user_id_from_auth_header(headers_map)

            is_auth_route = path.startswith(f"{settings.API_V1_STR}/auth/") or path in (
                f"{settings.API_V1_STR}/login",
                f"{settings.API_V1_STR}/token",
                f"{settings.API_V1_STR}/refresh",
                f"{settings.API_V1_STR}/logout",
            )
            is_write = method in ("POST", "PUT", "PATCH", "DELETE")

            if is_auth_route:
                ok, retry_after, remaining = rate_limiter.auth_ip_bucket.consume(f"auth_ip:{client_ip}")
                if not ok:
                    await self._send_json_error(
                        send,
                        status_code=429,
                        detail="Too many authentication requests. Please wait before retrying.",
                        retry_after=retry_after,
                    )
                    return
            elif is_write:
                ok, retry_after, remaining = rate_limiter.write_ip_bucket.consume(f"write_ip:{client_ip}")
                if not ok:
                    await self._send_json_error(
                        send,
                        status_code=429,
                        detail="Too many write requests from this address.",
                        retry_after=retry_after,
                    )
                    return
                if user_id:
                    u_ok, u_retry, remaining = rate_limiter.write_user_bucket.consume(f"write_user:{user_id}")
                    if not u_ok:
                        await self._send_json_error(
                            send,
                            status_code=429,
                            detail="Too many write requests for this account.",
                            retry_after=u_retry,
                        )
                        return
            else:
                ok, retry_after, remaining = rate_limiter.read_ip_bucket.consume(f"read_ip:{client_ip}")
                if not ok:
                    await self._send_json_error(
                        send,
                        status_code=429,
                        detail="Too many requests. Please slow down.",
                        retry_after=retry_after,
                    )
                    return
                if user_id:
                    u_ok, u_retry, remaining = rate_limiter.read_user_bucket.consume(f"read_user:{user_id}")
                    if not u_ok:
                        await self._send_json_error(
                            send,
                            status_code=429,
                            detail="Account read rate limit exceeded.",
                            retry_after=u_retry,
                        )
                        return

            async def send_with_security_headers(message):
                if message["type"] == "http.response.start":
                    raw_headers = list(message.get("headers", []))
                    existing_names = {h[0].lower() for h in raw_headers}
                    extra = [
                        (b"x-content-type-options", b"nosniff"),
                        (b"x-frame-options", b"DENY"),
                        (b"referrer-policy", b"strict-origin-when-cross-origin"),
                        (b"x-ratelimit-remaining", str(remaining).encode("latin1")),
                    ]
                    if is_auth_route:
                        extra.append((b"cache-control", b"no-store"))
                    for name, val in extra:
                        if name not in existing_names:
                            raw_headers.append((name, val))
                    message = {**message, "headers": raw_headers}
                await send(message)

            await self.app(scope, receive, send_with_security_headers)
        finally:
            rate_limiter.release_slot()

    @staticmethod
    async def _send_json_error(send, status_code: int, detail: str, retry_after: int) -> None:
        body = json.dumps({"detail": detail}).encode("utf-8")
        headers = [
            (b"content-type", b"application/json"),
            (b"content-length", str(len(body)).encode("latin1")),
            (b"retry-after", str(max(1, retry_after)).encode("latin1")),
            (b"x-content-type-options", b"nosniff"),
            (b"cache-control", b"no-store"),
        ]
        await send({
            "type": "http.response.start",
            "status": status_code,
            "headers": headers,
        })
        await send({
            "type": "http.response.body",
            "body": body,
        })
