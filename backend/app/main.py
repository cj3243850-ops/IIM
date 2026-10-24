from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings

# Active Portal & Auth Routers
from app.api.v1.auth import router as auth_router
from app.api.v1.students import router as student_router
from app.api.v1.faculty import router as faculty_router
from app.api.v1.parents import router as parents_router

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["Health Check"])
def root():
    return {
        "status": "online",
        "system": settings.PROJECT_NAME,
        "docs_url": "/docs"
    }


api_prefix = settings.API_V1_STR

# 1. Auth Router (Dono paths support karega: /api/v1/login aur /api/v1/auth/login)
app.include_router(auth_router, prefix=api_prefix, tags=["Authentication"], include_in_schema=False)
app.include_router(auth_router, prefix=f"{api_prefix}/auth", tags=["Authentication"])

# 2. Student Portal
app.include_router(student_router, prefix=api_prefix, tags=["Student Portal"])

# 3. Faculty Portal
app.include_router(faculty_router, prefix=api_prefix, tags=["Faculty Portal"])

# 4. Parent Portal
app.include_router(parents_router, prefix=f"{api_prefix}/parents", tags=["Parent Portal"])