from fastapi import APIRouter, HTTPException, File, UploadFile, status
from typing import List
from pydantic import BaseModel
import re
import os
import tempfile

from log.monitoring import write_log
from docx import Document


router = APIRouter()


class PlaceholdersResponse(BaseModel):
    """Response model for placeholder extraction"""
    placeholders: List[str]
    count: int
    message: str


async def extract_placeholders_from_document(file_content: bytes, filename: str) -> List[str]:
    """
    Extract unique placeholders in format ${placeholder_name} from a Word document.
    Searches in body paragraphs, headers, and footers.
    
    Args:
        file_content: The binary content of the document file
        filename: The name of the file (for logging)
        
    Returns:
        List of unique placeholder names (without ${} wrapper)
        
    Raises:
        HTTPException: If document cannot be parsed
    """
    placeholders_set = set()
    
    try:
        # Create a temporary file to hold the uploaded content
        with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp_file:
            tmp_file.write(file_content)
            tmp_path = tmp_file.name
        
        try:
            # Load the document
            doc = Document(tmp_path)
            write_log("INFO", f"Document '{filename}' loaded successfully for placeholder extraction")
            
            # Pattern to match ${placeholder_name}
            placeholder_pattern = r'\$\{([^}]+)\}'
            
            # Extract placeholders from body paragraphs
            for paragraph in doc.paragraphs:
                matches = re.findall(placeholder_pattern, paragraph.text)
                for match in matches:
                    placeholders_set.add(match.strip())

            # Extract placeholders from tables in the document body
            for table in doc.tables:
                for row in table.rows:
                    for cell in row.cells:
                        # cell.text aggregates paragraphs in the cell
                        matches = re.findall(placeholder_pattern, cell.text)
                        for match in matches:
                            placeholders_set.add(match.strip())
            
            # Extract placeholders from headers and footers
            for section in doc.sections:
                # Check header paragraphs
                header = section.header
                for paragraph in header.paragraphs:
                    matches = re.findall(placeholder_pattern, paragraph.text)
                    for match in matches:
                        placeholders_set.add(match.strip())

                # Check header tables (placeholders may live inside table cells)
                for table in header.tables:
                    for row in table.rows:
                        for cell in row.cells:
                            matches = re.findall(placeholder_pattern, cell.text)
                            for match in matches:
                                placeholders_set.add(match.strip())
                
                # Check footer paragraphs
                footer = section.footer
                for paragraph in footer.paragraphs:
                    matches = re.findall(placeholder_pattern, paragraph.text)
                    for match in matches:
                        placeholders_set.add(match.strip())

                # Check footer tables
                for table in footer.tables:
                    for row in table.rows:
                        for cell in row.cells:
                            matches = re.findall(placeholder_pattern, cell.text)
                            for match in matches:
                                placeholders_set.add(match.strip())
            
            # Convert set to sorted list for consistent output
            placeholders_list = sorted(list(placeholders_set))
            
            write_log("INFO", f"Extracted {len(placeholders_list)} unique placeholders from '{filename}': {placeholders_list}")
            
            return placeholders_list
            
        finally:
            # Clean up temporary file
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
                
    except Exception as e:
        write_log("ERROR", f"Failed to extract placeholders from document '{filename}': {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to parse document: {str(e)}"
        )

@router.post("/extract-placeholders", response_model=PlaceholdersResponse)
async def extract_placeholders(file: UploadFile = File(...)):
    """
    Extract unique placeholders from a Word document (.doc or .docx).
    
    Searches for placeholders in the format ${placeholder_name} in:
    - Document body paragraphs
    - Headers
    - Footers
    
    Returns a list of unique placeholder names (without the ${} wrapper).
    
    *Request:*
    - file: Word document file (.doc or .docx) via multipart/form-data
    
    *Response:*
    - placeholders: List of unique placeholder names
    - count: Number of unique placeholders found
    - message: Status message
    """
    # Validate file extension
    filename = os.path.basename(file.filename or "")
    if not filename.lower().endswith(('.doc', '.docx')):
        write_log("ERROR", f"Unsupported file type '{filename}'. Only .doc/.docx accepted.")
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{filename}'. Only .doc/.docx accepted."
        )
    
    # Note: .doc files (old format) may not be fully supported by python-docx
    # This service primarily supports .docx files
    if filename.lower().endswith('.doc'):
        write_log("WARNING", f"File '{filename}' is a .doc file. python-docx primarily supports .docx format.")
    
    try:
        # Read file content
        file_content = await file.read()
        
        if not file_content:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file is empty"
            )
        
        # Extract placeholders
        placeholders = await extract_placeholders_from_document(file_content, filename)
        
        return PlaceholdersResponse(
            placeholders=placeholders,
            count=len(placeholders),
            message=f"Successfully extracted {len(placeholders)} unique placeholder(s) from '{filename}'"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        write_log("ERROR", f"Unexpected error extracting placeholders from '{filename}': {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to extract placeholders: {str(e)}"
        )


