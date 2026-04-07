from fastapi.middleware.cors import CORSMiddleware
import datetime
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from routers import upload_router, templates_router, placeholders_router, download_router, delete_router, convert_router

app = FastAPI(
    title="Data Fetching Service",
    description="API for fetching and processing data-fetching operations",
    version="1.0.0"
)

# Register routers (upload + templates + placeholders + download + delete router)
app.include_router(upload_router)
app.include_router(templates_router)
app.include_router(placeholders_router)
app.include_router(download_router)
app.include_router(delete_router)
app.include_router(convert_router)

# Add CORS middleware - MUST be added before other middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allow all HTTP methods
    allow_headers=["*"],  # Allow all headers
    expose_headers=["*"],  # Expose all headers
)

# Add exception handler to ensure CORS headers are always present
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": str(exc)},
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "*",
            "Access-Control-Allow-Headers": "*",
        }
    )


@app.get("/", response_model=dict)
async def root():
    """Root endpoint with API information about the data-fetching service"""
    return {
        "message": "Data Fetching Service is running",
        "version": "1.0.0",
        "endpoints": "GET /templates, GET /templates/{name}, POST /upload-doc, POST /extract-placeholders, GET /download-doc, DELETE /delete-doc, GET /health"
    }

# Add OPTIONS handler for CORS preflight
@app.options("/{full_path:path}")
async def options_handler(request: Request):
    return JSONResponse(
        content={},
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "*",
            "Access-Control-Allow-Headers": "*",
        }
    )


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