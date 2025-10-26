from fastapi import FastAPI, HTTPException, Query, File, UploadFile, BackgroundTasks, status, Form
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import datetime
import os
import shutil
import anyio

# local monitoring helper
from log.monitoring import write_log

# Initialize FastAPI app
app = FastAPI(
    title="Data Fetching Service",
    description="API for fetching and processing data",
    version="1.0.0"
)

# Pydantic models
class DataItem(BaseModel):
    id: int
    name: str
    value: Any
    timestamp: datetime.datetime = datetime.datetime.now()

class DataResponse(BaseModel):
    data: List[DataItem]
    count: int
    message: str

class HealthResponse(BaseModel):
    status: str
    uptime: float
    timestamp: datetime.datetime
    version: str

# In-memory data store for demo purposes
data_store: List[DataItem] = [
    DataItem(id=1, name="sample_data_1", value="value_1"),
    DataItem(id=2, name="sample_data_2", value=42),
    DataItem(id=3, name="sample_data_3", value={"nested": "object"})
]

# Routes
@app.get("/", response_model=Dict[str, Any])
async def root():
    """Root endpoint with service information"""
    return {
        "message": "Data Fetching Service is running!",
        "version": "1.0.0",
        "timestamp": datetime.datetime.now().isoformat(),
        "endpoints": ["/", "/health", "/data", "/data/{item_id}"]
    }

@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint"""
    import time
    return HealthResponse(
        status="healthy",
        uptime=time.time(),
        timestamp=datetime.datetime.now(),
        version="1.0.0"
    )

@app.get("/data", response_model=DataResponse)
async def get_data(
    limit: Optional[int] = Query(None, ge=1, le=100, description="Limit number of items"),
    skip: Optional[int] = Query(0, ge=0, description="Skip number of items"),
    name_filter: Optional[str] = Query(None, description="Filter by name")
):
    """Get all data items with optional filtering and pagination"""
    filtered_data = data_store
    
    # Apply name filter if provided
    if name_filter:
        filtered_data = [item for item in filtered_data if name_filter.lower() in item.name.lower()]
    
    # Apply pagination
    total_count = len(filtered_data)
    if skip:
        filtered_data = filtered_data[skip:]
    if limit:
        filtered_data = filtered_data[:limit]
    
    return DataResponse(
        data=filtered_data,
        count=total_count,
        message=f"Retrieved {len(filtered_data)} items"
    )

@app.get("/data/{item_id}", response_model=DataItem)
async def get_data_item(item_id: int):
    """Get a specific data item by ID"""
    for item in data_store:
        if item.id == item_id:
            return item
    
    raise HTTPException(
        status_code=404,
        detail=f"Data item with ID {item_id} not found"
    )

@app.post("/data", response_model=DataItem)
async def create_data_item(item: DataItem):
    """Create a new data item"""
    # Check if ID already exists
    if any(existing.id == item.id for existing in data_store):
        raise HTTPException(
            status_code=400,
            detail=f"Data item with ID {item.id} already exists"
        )
    
    # Set timestamp
    item.timestamp = datetime.datetime.now()
    data_store.append(item)
    return item

@app.put("/data/{item_id}", response_model=DataItem)
async def update_data_item(item_id: int, updated_item: DataItem):
    """Update an existing data item"""
    for i, item in enumerate(data_store):
        if item.id == item_id:
            updated_item.id = item_id  # Ensure ID consistency
            updated_item.timestamp = datetime.datetime.now()
            data_store[i] = updated_item
            return updated_item
    
    raise HTTPException(
        status_code=404,
        detail=f"Data item with ID {item_id} not found"
    )

@app.delete("/data/{item_id}")
async def delete_data_item(item_id: int):
    """Delete a data item"""
    for i, item in enumerate(data_store):
        if item.id == item_id:
            deleted_item = data_store.pop(i)
            return {
                "message": f"Data item with ID {item_id} deleted successfully",
                "deleted_item": deleted_item
            }
    
    raise HTTPException(
        status_code=404,
        detail=f"Data item with ID {item_id} not found"
    )


@app.post("/upload-doc")
async def upload_doc(file: UploadFile = File(...), relative_path: Optional[str] = Form(None)):
    """Upload a .doc or .docx file and write it to the network drive (simulated).

    Environmental configuration:
    - NETWORK_DRIVE_PATH: path to write files (defaults to ./simulated_network_drive)
    - MONITORING_LOG_PATH: path to monitoring log file (overridden inside monitoring module)
    """
    # Validate file extension
    filename = os.path.basename(file.filename or "")
    if not filename.lower().endswith(('.doc', '.docx')):
        write_log("ERROR", f"Unsupported file type '{filename}'. Only .doc/.docx accepted.")
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{filename}'. Only .doc/.docx accepted."
        )

    # Determine network drive path (simulated locally)
    network_drive = os.getenv('NETWORK_DRIVE_PATH', os.path.join(os.getcwd(), 'simulated_network_drive'))

    # Validate and sanitize relative_path if provided
    target_dir = network_drive
    if relative_path:
        # Reject absolute paths
        if os.path.isabs(relative_path):
            write_log("ERROR", f"Rejected absolute relative_path '{relative_path}' from request")
            raise HTTPException(status_code=400, detail="relative_path must be a relative path")

        # Normalize and prevent path traversal
        norm_rel = os.path.normpath(relative_path)
        # On Windows normpath may produce backslashes; split on os.sep
        parts = norm_rel.split(os.sep)
        if parts and (parts[0] == '..' or '..' in parts):
            write_log("ERROR", f"Rejected path traversal attempt in relative_path '{relative_path}'")
            raise HTTPException(status_code=400, detail="relative_path contains invalid path segments")

        # Build the final target directory inside the network drive
        # Strip any leading separators to be safe
        norm_rel = norm_rel.lstrip('/\\')
        target_dir = os.path.join(network_drive, norm_rel)

    try:
        os.makedirs(target_dir, exist_ok=True)
    except Exception as e:
        write_log("ERROR", f"Failed to create network drive path '{target_dir}': {e}")
        raise HTTPException(status_code=500, detail="Failed to prepare network drive path")

    save_path = os.path.join(target_dir, filename)
    try:
        # Write file content to the simulated network drive
        contents = await file.read()
        async with await anyio.open_file(save_path, 'wb') as out_f:
            await out_f.write(contents)
    except Exception as e:
        write_log("ERROR", f"Failed to write file '{filename}' to '{save_path}': {e}")
        raise HTTPException(status_code=500, detail="Failed to write file to network drive")

    write_log("INFO", f"File '{filename}' saved to network drive at '{save_path}'")

    return {
        "message": "uploaded",
        "filename": filename,
        "path": save_path
    }

# Exception handlers
@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": exc.detail,
            "status_code": exc.status_code,
            "timestamp": datetime.datetime.now().isoformat()
        }
    )

@app.exception_handler(500)
async def internal_server_error_handler(request, exc):
    return JSONResponse(
        status_code=500,
        content={
            "error": "Internal server error",
            "message": str(exc) if os.getenv("ENVIRONMENT") == "development" else "Something went wrong",
            "timestamp": datetime.datetime.now().isoformat()
        }
    )