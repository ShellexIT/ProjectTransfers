from fastapi import APIRouter, HTTPException, File, UploadFile, Form, status
from typing import Optional
import os
import anyio
from pathlib import Path

from log.monitoring import write_log

router = APIRouter()


@router.post("/upload-doc")
async def upload_doc(file: UploadFile = File(...), relative_path: Optional[str] = Form(None)):
    """Upload a template file and write it to the network drive (simulated).

    Environmental configuration:
    - NETWORK_DRIVE_PATH: path to write files (defaults to ./simulated_network_drive)
    - MONITORING_LOG_PATH: path to monitoring log file (overridden inside monitoring module)
    """
    # Validate file extension
    filename = os.path.basename(file.filename or "")
    if not filename.lower().endswith(('.doc', '.docx', '.csv', '.xls', '.xlsx')):
        write_log("ERROR", f"Unsupported file type '{filename}'. Only .doc, .docx, .csv, .xls, .xlsx accepted.")
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{filename}'. Only .doc, .docx, .csv, .xls, .xlsx accepted."
        )

    # Determine network drive path; allow tests to override via env var
    NETWORK_DRIVE = Path(os.getenv('NETWORK_DRIVE_PATH', "/sharedFiles"))
    write_log("test", f"{relative_path}")

    # Build the file path using pathlib
    if relative_path:
        # Reject absolute paths
        if os.path.isabs(relative_path):
            write_log("ERROR", f"Rejected absolute relative_path '{relative_path}' from request")
            raise HTTPException(status_code=400, detail="relative_path must be a relative path")

        file_path = Path(NETWORK_DRIVE, relative_path, filename)
    else:
        file_path = Path(NETWORK_DRIVE, filename)

    # Resolve to canonical path and validate it's within NETWORK_DRIVE
    canonical_path = file_path.resolve()
    try:
        canonical_path.relative_to(NETWORK_DRIVE.resolve())
    except ValueError:
        write_log("ERROR", f"Rejected path traversal attempt - path is outside target directory: '{file_path}'")
        raise HTTPException(status_code=400, detail="relative_path contains invalid path segments")

    # Create parent directory if needed
    try:
        canonical_path.parent.mkdir(parents=True, exist_ok=True)
    except Exception as e:
        write_log("ERROR", f"Failed to create network drive path '{canonical_path.parent}': {e}")
        raise HTTPException(status_code=500, detail="Failed to prepare network drive path")

    try:
        # Write file content to the simulated network drive
        contents = await file.read()
        async with await anyio.open_file(str(canonical_path), 'wb') as out_f:
            await out_f.write(contents)
    except Exception as e:
        write_log("ERROR", f"Failed to write file '{filename}' to '{canonical_path}': {e}")
        raise HTTPException(status_code=500, detail="Failed to write file to network drive")

    write_log("INFO", f"File '{filename}' saved to network drive at '{canonical_path}'")

    return {
        "message": "uploaded",
        "filename": filename,
        "path": str(canonical_path)
    }
