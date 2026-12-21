import logging
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.rate_limit import SecurityAndRateLimitMiddleware
from app.db.session import check_db_health

# Active Portal & Auth Routers
from app.api.v1.auth import router as auth_router
from app.api.v1.students import router as student_router
from app.api.v1.faculty import router as faculty_router
from app.api.v1.parents import router as parents_router
from app.api.v1.timetable import router as timetable_router

logger = logging.getLogger("icms.security")
is_prod = settings.ENVIRONMENT == "production"

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=None if is_prod else f"{settings.API_V1_STR}/openapi.json",
    docs_url=None if is_prod else "/docs",
    redoc_url=None if is_prod else "/redoc",
)

# Middleware execution order is LIFO: CORSMiddleware is added last so it wraps
# SecurityAndRateLimitMiddleware and ensures preflight + 429/503 responses carry strict CORS headers.
app.add_middleware(SecurityAndRateLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "X-Requested-With", "Idempotency-Key"],
    expose_headers=["Retry-After", "X-RateLimit-Remaining"],
    max_age=600,
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled exception on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error."},
    )


@app.get("/", tags=["Health Check"])
def root():
    return {
        "status": "online",
        "system": settings.PROJECT_NAME,
    }


@app.get("/health", tags=["Health Check"])
def health():
    db_ok = check_db_health()
    return {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "disconnected",
    }


api_prefix = settings.API_V1_STR

# 1. Auth Router
app.include_router(auth_router, prefix=api_prefix, tags=["Authentication"], include_in_schema=False)
app.include_router(auth_router, prefix=f"{api_prefix}/auth", tags=["Authentication"])

# 2. Timetable (registered before student_router so /timetable/class isn't shadowed by /timetable/{student_id})
app.include_router(timetable_router, prefix=api_prefix, tags=["Timetable"])

# 3. Student Portal
app.include_router(student_router, prefix=api_prefix, tags=["Student Portal"])

# 4. Faculty Portal
app.include_router(faculty_router, prefix=api_prefix, tags=["Faculty Portal"])

# 5. Parent Portal
app.include_router(parents_router, prefix=f"{api_prefix}/parents", tags=["Parent Portal"])
