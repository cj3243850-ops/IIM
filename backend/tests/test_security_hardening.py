import sys
from datetime import date, timedelta
from pathlib import Path
from uuid import UUID

from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import text

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.core.config import Settings
from app.core.rate_limit import rate_limiter
from app.core.security import decode_access_token, decode_refresh_token
from app.db.session import SessionLocal
from app.main import app

client = TestClient(app)


def _login(role: str, identifier: str, email: str, password: str):
    resp = client.post(
        "/api/v1/auth/login",
        json={
            "role": role,
            "identifier": identifier,
            "email": email,
            "password": password,
        },
    )
    assert resp.status_code == 200, resp.text
    return resp.json()


def test_secrets_fail_fast_validation():
    # Weak secret must fail
    try:
        Settings(
            DATABASE_URL="postgresql://user:pass@localhost/db",
            ACCESS_JWT_SECRET="weak",
            REFRESH_JWT_SECRET="83a5283d7321e54d03ad75e3f4fcc7c78130361a87f94b29649f9b4e6cbc2eea",
        )
        assert False, "Expected weak ACCESS_JWT_SECRET to fail"
    except ValidationError:
        pass

    # Identical access & refresh secrets must fail
    same = "a" * 64
    try:
        Settings(
            DATABASE_URL="postgresql://user:pass@localhost/db",
            ACCESS_JWT_SECRET=same,
            REFRESH_JWT_SECRET=same,
        )
        assert False, "Expected identical secrets to fail"
    except ValidationError:
        pass

    # Wildcard CORS must fail
    try:
        Settings(
            DATABASE_URL="postgresql://user:pass@localhost/db",
            ACCESS_JWT_SECRET="a" * 64,
            REFRESH_JWT_SECRET="b" * 64,
            CORS_ALLOWED_ORIGINS="*",
        )
        assert False, "Expected wildcard CORS to fail"
    except ValidationError:
        pass


def test_double_jwt_rotation_reuse_detection_and_logout():
    rate_limiter.reset_all()
    auth1 = _login("STUDENT", "25CS01", "rahul.sharma@campus.edu", "pass123")
    acc1 = auth1["access_token"]
    ref1 = auth1["refresh_token"]
    assert acc1 != ref1

    acc_claims = decode_access_token(acc1)
    ref_claims = decode_refresh_token(ref1)
    assert acc_claims["typ"] == "access"
    assert ref_claims["typ"] == "refresh"

    # Access token must be rejected on /refresh; refresh token must be rejected on /me
    bad_refresh = client.post("/api/v1/auth/refresh", json={"refresh_token": acc1})
    assert bad_refresh.status_code == 401

    bad_me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {ref1}"})
    assert bad_me.status_code == 401

    # Rotate refresh token
    rot = client.post("/api/v1/auth/refresh", json={"refresh_token": ref1})
    assert rot.status_code == 200, rot.text
    acc2 = rot.json()["access_token"]
    ref2 = rot.json()["refresh_token"]
    assert ref2 != ref1

    # Replay revoked ref1 -> reuse detection must return 401 AND revoke ref2's entire family
    replay = client.post("/api/v1/auth/refresh", json={"refresh_token": ref1})
    assert replay.status_code == 401
    assert "reuse" in replay.json()["detail"].lower()

    victim_next = client.post("/api/v1/auth/refresh", json={"refresh_token": ref2})
    assert victim_next.status_code == 401

    # Fresh login + logout revocation
    auth2 = _login("STUDENT", "25CS01", "rahul.sharma@campus.edu", "pass123")
    acc3 = auth2["access_token"]
    ref3 = auth2["refresh_token"]
    out = client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {acc3}"},
        json={"refresh_token": ref3},
    )
    assert out.status_code == 200
    after_logout = client.post("/api/v1/auth/refresh", json={"refresh_token": ref3})
    assert after_logout.status_code == 401

    # Clean up test refresh_tokens rows for 25CS01 created during this test
    with SessionLocal() as db:
        db.execute(
            text("DELETE FROM public.refresh_tokens WHERE user_id = :uid"),
            {"uid": UUID(auth1["user"]["id"])},
        )
        db.commit()


def test_strict_cors_allow_and_block():
    rate_limiter.reset_all()
    # Allowed origin
    ok_preflight = client.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "http://localhost:8081",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Authorization,Content-Type",
        },
    )
    assert ok_preflight.status_code == 200
    assert ok_preflight.headers.get("access-control-allow-origin") == "http://localhost:8081"
    assert ok_preflight.headers.get("access-control-allow-credentials") == "true"
    assert "Origin" in ok_preflight.headers.get("vary", "")

    # Disallowed origin must NOT receive allow-origin
    bad_preflight = client.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "https://evil.attacker.example",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert "access-control-allow-origin" not in {k.lower(): v for k, v in bad_preflight.headers.items()}

    bad_get = client.get("/health", headers={"Origin": "https://evil.attacker.example"})
    assert bad_get.status_code == 200
    assert "access-control-allow-origin" not in {k.lower(): v for k, v in bad_get.headers.items()}


def test_distributed_ip_brute_force_and_no_enumeration():
    rate_limiter.reset_all()
    target_email = "rahul.sharma@campus.edu"
    fake_email = "nonexistent.user@campus.edu"
    try:
        # Generic error parity (no user enumeration)
        r_real = client.post(
            "/api/v1/auth/login",
            json={"role": "STUDENT", "identifier": "25CS01", "email": target_email, "password": "wrong-password-1"},
        )
        r_fake = client.post(
            "/api/v1/auth/login",
            json={"role": "STUDENT", "identifier": "NOPE01", "email": fake_email, "password": "wrong-password-1"},
        )
        assert r_real.status_code == 401
        assert r_fake.status_code == 401
        assert r_real.json()["detail"] == r_fake.json()["detail"] == "Invalid credentials."

        # Simulate distributed IPs hitting the same account: reset IP bucket each attempt
        # while per-account bucket & DB lockout persist
        got_429 = False
        for i in range(10):
            rate_limiter.auth_ip_bucket.reset()
            resp = client.post(
                "/api/v1/auth/login",
                json={"role": "STUDENT", "identifier": "25CS01", "email": target_email, "password": f"wrong-{i}"},
            )
            if resp.status_code == 429:
                got_429 = True
                assert int(resp.headers.get("retry-after", "0")) >= 1
                break
        assert got_429, "Expected distributed-IP per-account throttle/lockout 429"
    finally:
        rate_limiter.reset_all()
        with SessionLocal() as db:
            db.execute(
                text("""
                    DELETE FROM public.auth_lockouts
                    WHERE account_key IN (
                        'email:rahul.sharma@campus.edu',
                        'ident:25CS01',
                        'email:nonexistent.user@campus.edu',
                        'ident:NOPE01'
                    )
                """)
            )
            db.commit()


def test_token_bucket_429_and_global_overload_503():
    rate_limiter.reset_all()
    # 1. Token-bucket 429 + Retry-After on auth IP burst
    orig_cap, orig_rate = rate_limiter.auth_ip_bucket.capacity, rate_limiter.auth_ip_bucket.refill_per_sec
    try:
        rate_limiter.auth_ip_bucket.configure(capacity=3.0, refill_per_sec=0.05)
        statuses = []
        last_headers = {}
        for _ in range(5):
            r = client.post(
                "/api/v1/auth/refresh",
                json={"refresh_token": "x" * 30},
            )
            statuses.append(r.status_code)
            last_headers = r.headers
        assert 429 in statuses, f"Expected 429 in {statuses}"
        assert int(last_headers.get("retry-after", "0")) >= 1
    finally:
        rate_limiter.auth_ip_bucket.configure(capacity=orig_cap, refill_per_sec=orig_rate)
        rate_limiter.reset_all()

    # 2. Global overload 503 + Retry-After
    g_cap, g_rate = rate_limiter.global_bucket.capacity, rate_limiter.global_bucket.refill_per_sec
    try:
        rate_limiter.global_bucket.configure(capacity=2.0, refill_per_sec=0.05)
        g_statuses = []
        last_h = {}
        for _ in range(4):
            r = client.get("/health")
            g_statuses.append(r.status_code)
            last_h = r.headers
        assert 503 in g_statuses, f"Expected 503 in {g_statuses}"
        assert int(last_h.get("retry-after", "0")) >= 1
    finally:
        rate_limiter.global_bucket.configure(capacity=g_cap, refill_per_sec=g_rate)
        rate_limiter.reset_all()


def test_idor_mass_assignment_and_xss_sanitization():
    rate_limiter.reset_all()
    stu_auth = _login("STUDENT", "25CS01", "rahul.sharma@campus.edu", "pass123")
    stu_headers = {"Authorization": f"Bearer {stu_auth['access_token']}"}
    fac_auth = _login("FACULTY", "FAC-CSE-05", "vikram.rathore@campus.edu", "pass123")
    fac_headers = {"Authorization": f"Bearer {fac_auth['access_token']}"}
    fac_id = fac_auth["user"]["faculty_id"]

    # 1. Student cannot view faculty private timetable (IDOR)
    tt_idor = client.get(f"/api/v1/timetable/faculty/{fac_id}", headers=stu_headers)
    assert tt_idor.status_code == 403

    # 2. Faculty cannot punch attendance for an unallocated subject/department (IDOR)
    unalloc_punch = client.post(
        "/api/v1/faculty/attendance/mark",
        headers=fac_headers,
        json={
            "faculty_id": fac_id,
            "subject_code": "EC301",
            "course_type": "RTU_THEORY",
            "department_code": "ECE",
            "semester": 3,
            "batch": "2025-2029",
            "section": "A",
            "session_date": str(date.today() + timedelta(days=32)),
            "attendance": [{"roll_number": "25ECA01", "status": "PRESENT"}],
        },
    )
    assert unalloc_punch.status_code == 403

    # 3. Mass-assignment extra fields rejected (422)
    mass_assign = client.post(
        "/api/v1/auth/login",
        json={
            "role": "STUDENT",
            "identifier": "25CS01",
            "email": "rahul.sharma@campus.edu",
            "password": "pass123",
            "is_admin": True,
        },
    )
    assert mass_assign.status_code == 422

    # 4. XSS sanitization on announcements
    ann_id = None
    try:
        xss_ann = client.post(
            "/api/v1/faculty/announcements/send",
            headers=fac_headers,
            json={
                "faculty_id": fac_id,
                "title": "<script>alert(1)</script>Exam Update",
                "content": "<img src=x onerror=alert(1)>Please check javascript:alert(2) schedule.",
                "target_audience": "STUDENTS",
                "target_batch": "2025-2029",
                "department_code": "CSE",
                "target_section": "A",
            },
        )
        assert xss_ann.status_code == 201, xss_ann.text
        ann_id = xss_ann.json()["id"]
        assert "<script>" not in xss_ann.json()["title"]
        assert "<img" not in xss_ann.json()["content"]
        assert "javascript:" not in xss_ann.json()["content"].lower()
        assert "Exam Update" in xss_ann.json()["title"]
    finally:
        with SessionLocal() as db:
            if ann_id:
                db.execute(text("DELETE FROM public.announcements WHERE id = :aid"), {"aid": UUID(ann_id)})
            db.execute(
                text("DELETE FROM public.refresh_tokens WHERE user_id IN (:u1, :u2)"),
                {"u1": UUID(stu_auth["user"]["id"]), "u2": UUID(fac_auth["user"]["id"])},
            )
            db.commit()


if __name__ == "__main__":
    test_secrets_fail_fast_validation()
    test_double_jwt_rotation_reuse_detection_and_logout()
    test_strict_cors_allow_and_block()
    test_distributed_ip_brute_force_and_no_enumeration()
    test_token_bucket_429_and_global_overload_503()
    test_idor_mass_assignment_and_xss_sanitization()
    print("ALL_SECURITY_HARDENING_TESTS_PASSED")
