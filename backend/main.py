import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from backend.config import settings
from backend.routers import auth, citizen, rescue, shelter, volunteer, ngo, admin, agents, sql_lab
from backend.database import get_db, db

# Ensure uploads directory exists
os.makedirs("uploads", exist_ok=True)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Verify configuration on startup
    settings.validate_security()
    try:
        get_db()
    except Exception as e:
        print(f"\n[WARNING] MySQL Connection Notice: {e}")
        print("Backend will serve health checks and friendly error responses until MySQL is connected.\n")
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Full-stack Disaster Management & Emergency Response System on MySQL 8 with AI agents.",
    lifespan=lifespan
)

# CORS Middleware (Configured from environment)
allowed_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins or ["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global Exception Handler (Ensures all 500 / unhandled errors return JSON with CORS headers to prevent "Failed to fetch")
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    origin = request.headers.get("origin", "*")
    error_msg = str(exc)
    status_code = 500
    if "MySQL" in error_msg or "pymysql" in type(exc).__module__.lower() or "OperationalError" in type(exc).__name__:
        status_code = 503
        error_msg = "Database connection error. Please verify that MySQL Server 8 is running."

    return JSONResponse(
        status_code=status_code,
        content={"detail": error_msg, "error_type": type(exc).__name__},
        headers={
            "Access-Control-Allow-Origin": origin if origin in allowed_origins else "*",
            "Access-Control-Allow-Credentials": "true",
            "Access-Control-Allow-Methods": "*",
            "Access-Control-Allow-Headers": "*",
        }
    )

@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    origin = request.headers.get("origin", "*")
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers={
            "Access-Control-Allow-Origin": origin if origin in allowed_origins else "*",
            "Access-Control-Allow-Credentials": "true",
            "Access-Control-Allow-Methods": "*",
            "Access-Control-Allow-Headers": "*",
        }
    )

# Static file serving for disaster photos
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# Include Routers
app.include_router(auth.router, prefix=settings.API_PREFIX)
app.include_router(citizen.router, prefix=settings.API_PREFIX)
app.include_router(rescue.router, prefix=settings.API_PREFIX)
app.include_router(shelter.router, prefix=settings.API_PREFIX)
app.include_router(volunteer.router, prefix=settings.API_PREFIX)
app.include_router(ngo.router, prefix=settings.API_PREFIX)
app.include_router(admin.router, prefix=settings.API_PREFIX)
app.include_router(agents.router, prefix=settings.API_PREFIX)
app.include_router(sql_lab.router, prefix=settings.API_PREFIX)

@app.get("/")
def root():
    return {
        "system": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "database_engine": "MYSQL 8",
        "status": "Operational",
        "api_docs": "/docs"
    }

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "engine": "MYSQL 8",
        "database": settings.MYSQL_DATABASE
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
