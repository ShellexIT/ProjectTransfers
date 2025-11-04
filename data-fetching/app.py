from fastapi.middleware.cors import CORSMiddleware
import datetime
from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse
from routers import upload_router, templates_router, placeholders_router

app = FastAPI(
    title="Data Fetching Service",
    description="API for fetching and processing data-fetching operations",
    version="1.0.0"
)

# Register routers (upload + templates + placeholders router)
app.include_router(upload_router)
app.include_router(templates_router)
app.include_router(placeholders_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:7000", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", response_model=dict)
async def root():
    """Root endpoint with API information about the data-fetching service"""
    return {
        "message": "Data Fetching Service is running",
        "version": "1.0.0",
        "endpoints": "GET /templates, GET /templates/{name}, POST /upload-doc, POST /extract-placeholders, GET /health"
    }


class HealthResponse(dict):
    """Simple health response shape (kept generic)."""


@app.get("/health", response_model=dict)
async def health_check():
    """Generic health check endpoint for the data-fetching app"""
    return {
        "status": "healthy",
        "service": "Data Fetching Service",
        "version": "1.0.0",
        "timestamp": datetime.datetime.now().isoformat()
    }


@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    """Handle HTTP exceptions with a consistent JSON shape"""
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": exc.detail,
            "status_code": exc.status_code,
            "timestamp": datetime.datetime.now().isoformat()
        }
    )