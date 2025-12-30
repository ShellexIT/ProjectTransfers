from fastapi import APIRouter, HTTPException, File, UploadFile, Form, status
from typing import Optional
import os
import anyio

from log.monitoring import write_log

router = APIRouter()


@router.post("/upload-doc")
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

    # Determine network drive path, changed to the shared
    # network_drive = os.getenv('NETWORK_DRIVE_PATH', os.path.join(os.getcwd(), 'simulated_network_drive'))
    network_drive = "/sharedFiles" # For now this will just upload to sharedFiles folder (Docker volume)
    write_log("test", f"{relative_path}")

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
