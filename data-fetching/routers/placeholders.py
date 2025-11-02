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
            
            # Extract placeholders from headers and footers
            for section in doc.sections:
                # Check header paragraphs
                header = section.header
                for paragraph in header.paragraphs:
                    matches = re.findall(placeholder_pattern, paragraph.text)
                    for match in matches:
                        placeholders_set.add(match.strip())
                
                # Check footer paragraphs
                footer = section.footer
                for paragraph in footer.paragraphs:
                    matches = re.findall(placeholder_pattern, paragraph.text)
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




