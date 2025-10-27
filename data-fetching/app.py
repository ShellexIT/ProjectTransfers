from pathlib import Path
from typing import List, Dict, Optional, Any
from fastapi.middleware.cors import CORSMiddleware 
import datetime
import os
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import JSONResponse, FileResponse
from pydantic import BaseModel

class TemplateInfo:
    """Data class for template information"""
    def __init__(
        self,
        name: str,
        path: str,
        size: int,
        last_modified: datetime.datetime,
        language: str,
        full_path: Path
    ):
        self.name = name
        self.path = path
        self.size = size
        self.last_modified = last_modified
        self.language = language
        self.full_path = full_path
    
    def to_dict(self) -> Dict:
        """Convert to dictionary for easy serialization"""
        return {
            "name": self.name,
            "path": self.path,
            "size": self.size,
            "size_formatted": self._format_size(self.size),
            "last_modified": self.last_modified.isoformat(),
            "language": self.language,
            "file_type": "docm"
        }
    
    @staticmethod
    def _format_size(size_bytes: int) -> str:
        """Convert bytes to human-readable format"""
        for unit in ['B', 'KB', 'MB', 'GB']:
            if size_bytes < 1024.0:
                return f"{size_bytes:.2f} {unit}"
            size_bytes /= 1024.0
        return f"{size_bytes:.2f} TB"
    
    def __repr__(self):
        return f"TemplateInfo(name={self.name}, language={self.language}, size={self._format_size(self.size)})"
    
class TemplateService:
    """Core service for managing document templates"""
    
    SUPPORTED_LANGUAGES = ["english", "french"]
    TEMPLATE_EXTENSION = ".docm"
    
    def __init__(self, base_path: Optional[Path] = None):
        """
        Initialize the template service
        
        Args:
            base_path: Optional custom base path. If None, uses project structure
        """
        if base_path:
            self.shared_files_path = base_path
        else:
            self.shared_files_path = self._get_default_shared_files_path()
        
        self.templates_directory = self.shared_files_path / "templates"
    
    def _get_default_shared_files_path(self) -> Path:
        """Get the default path to sharedFiles directory"""
        current_dir = Path(__file__).parent  # data-fetching folder
        project_root = current_dir.parent     # ShellexDocumentAutomation folder
        shared_files_path = project_root / "sharedFiles"
        return shared_files_path
    
    def validate_structure(self) -> Dict[str, bool]:
        """
        Validate that the required directory structure exists
        
        Returns:
            Dictionary with validation results
        """
        results = {
            "shared_files_exists": self.shared_files_path.exists(),
            "templates_dir_exists": self.templates_directory.exists(),
            "english_dir_exists": (self.templates_directory / "english").exists(),
            "french_dir_exists": (self.templates_directory / "french").exists()
        }
        return results
    
    def scan_language_directory(self, language: str) -> List[TemplateInfo]:
        """
        Scan a specific language directory for template files
        
        Args:
            language: Language to scan ('english' or 'french')
            
        Returns:
            List of TemplateInfo objects
        """
        if language.lower() not in self.SUPPORTED_LANGUAGES:
            raise ValueError(f"Unsupported language: {language}. Must be one of {self.SUPPORTED_LANGUAGES}")
        
        language_dir = self.templates_directory / language.lower()
        templates = []
        
        if not language_dir.exists():
            print(f"Warning: Directory does not exist: {language_dir}")
            return templates
        
        # Find all .docm files
        docm_files = list(language_dir.glob(f"*{self.TEMPLATE_EXTENSION}"))
        
        for file_path in docm_files:
            try:
                stat = file_path.stat()
                
                template_info = TemplateInfo(
                    name=file_path.name,
                    path=f"templates/{language.lower()}/{file_path.name}",
                    size=stat.st_size,
                    last_modified=datetime.datetime.fromtimestamp(stat.st_mtime),
                    language=language.lower(),
                    full_path=file_path
                )
                templates.append(template_info)
                
            except (OSError, IOError) as e:
                print(f"Error accessing file {file_path}: {e}")
                continue
        
        return templates
    
    def get_all_templates(self) -> List[TemplateInfo]:
        """
        Get all templates from all supported languages
        
        Returns:
            List of all TemplateInfo objects
        """
        all_templates = []
        
        for language in self.SUPPORTED_LANGUAGES:
            templates = self.scan_language_directory(language)
            all_templates.extend(templates)
        
        return all_templates
    
    def get_templates_by_language(self, language: str) -> List[TemplateInfo]:
        """
        Get templates for a specific language
        
        Args:
            language: Language to filter by
            
        Returns:
            List of TemplateInfo objects for the specified language
        """
        return self.scan_language_directory(language)
    
    def get_template_by_name(self, language: str, template_name: str) -> Optional[TemplateInfo]:
        """
        Get a specific template by name and language
        
        Args:
            language: Language of the template
            template_name: Name of the template (with or without .docm extension)
            
        Returns:
            TemplateInfo object or None if not found
        """
        # Ensure the name has the correct extension
        if not template_name.endswith(self.TEMPLATE_EXTENSION):
            template_name += self.TEMPLATE_EXTENSION
        
        templates = self.scan_language_directory(language)
        
        for template in templates:
            if template.name == template_name:
                return template
        
        return None
    
    def get_template_file_path(self, language: str, template_name: str) -> Optional[Path]:
        """
        Get the full file path for a template
        
        Args:
            language: Language of the template
            template_name: Name of the template
            
        Returns:
            Path object or None if not found
        """
        template = self.get_template_by_name(language, template_name)
        return template.full_path if template else None
    
    def get_summary(self) -> Dict:
        """
        Get a summary of all available templates
        
        Returns:
            Dictionary with summary information
        """
        all_templates = self.get_all_templates()
        
        summary = {
            "total_templates": len(all_templates),
            "by_language": {},
            "total_size": 0,
            "templates": [t.to_dict() for t in all_templates]
        }
        
        for language in self.SUPPORTED_LANGUAGES:
            lang_templates = [t for t in all_templates if t.language == language]
            summary["by_language"][language] = {
                "count": len(lang_templates),
                "templates": [t.name for t in lang_templates]
            }
        
        summary["total_size"] = sum(t.size for t in all_templates)
        summary["total_size_formatted"] = TemplateInfo._format_size(summary["total_size"])
        
        return summary


# FastAPI Application Setup
app = FastAPI(
    title="Template Service API",
    description="API for fetching and managing document templates",
    version="1.0.0"
)

# include modular routers
app.include_router(upload_router)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:7000", "http://localhost:3000"],  # Add your frontend URLs
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)

# Pydantic Models for API Responses
class TemplateResponse(BaseModel):
    """Response model for template information"""
    name: str
    path: str
    size: int
    size_formatted: str
    last_modified: str
    language: str
    file_type: str

class TemplatesListResponse(BaseModel):
    """Response model for list of templates"""
    templates: List[TemplateResponse]
    count: int
    message: str

class TemplateSummaryResponse(BaseModel):
    """Response model for template summary"""
    total_templates: int
    total_size: int
    total_size_formatted: str
    by_language: Dict[str, Dict[str, Any]]
    message: str

class HealthResponse(BaseModel):
    """Response model for health check"""
    status: str
    service: str
    version: str
    timestamp: str

# Initialize Template Service
template_service = TemplateService()

# API Endpoints
@app.get("/", response_model=Dict[str, str])
async def root():
    """Root endpoint with API information"""
    return {
        "message": "Template Service API is running!",
        "version": "1.0.0",
        "endpoints": "GET /templates,  GET /documents, GET /documents/folders, GET /templates/{name}/info, GET /templates/{name}, GET /documents/download/{path}, GET /templates/summary, GET /health"
    }

@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint"""
    return HealthResponse(
        status="healthy",
        service="Template Service",
        version="1.0.0",
        timestamp=datetime.datetime.now().isoformat()
    )

@app.get("/templates", response_model=TemplatesListResponse)
async def get_templates(
    language: Optional[str] = Query(None, description="Filter templates by language (english/french)"),
    limit: Optional[int] = Query(None, ge=1, le=100, description="Limit number of templates"),
    skip: Optional[int] = Query(0, ge=0, description="Skip number of templates")
):
    """
    Get all available templates with optional filtering
    
    - **language**: Filter by specific language (english/french)
    - **limit**: Maximum number of templates to return (1-100)
    - **skip**: Number of templates to skip for pagination
    """
    try:
        if language:
            templates = template_service.get_templates_by_language(language)
        else:
            templates = template_service.get_all_templates()
        
        # Apply pagination
        total_count = len(templates)
        if skip:
            templates = templates[skip:]
        if limit:
            templates = templates[:limit]
        
        # Convert to response format
        template_responses = [
            TemplateResponse(
                name=t.name,
                path=t.path,
                size=t.size,
                size_formatted=t._format_size(t.size),
                last_modified=t.last_modified.isoformat(),
                language=t.language,
                file_type="docm"
            )
            for t in templates
        ]
        
        return TemplatesListResponse(
            templates=template_responses,
            count=total_count,
            message=f"Retrieved {len(template_responses)} templates"
        )
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.get("/templates/summary", response_model=TemplateSummaryResponse)
async def get_templates_summary():
    """
    Get a summary of all available templates including statistics
    """
    try:
        summary = template_service.get_summary()
        
        return TemplateSummaryResponse(
            total_templates=summary["total_templates"],
            total_size=summary["total_size"],
            total_size_formatted=summary["total_size_formatted"],
            by_language=summary["by_language"],
            message=f"Summary of {summary['total_templates']} templates"
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.get("/templates/{template_name}/info", response_model=TemplateResponse)
async def get_template_info(
    template_name: str,
    language: Optional[str] = Query(None, description="Language preference (english/french)")
):
    """
    Get information about a specific template
    
    - **template_name**: Name of the template (with or without .docm extension)
    - **language**: Preferred language version
    """
    try:
        # Remove .docm extension if present for consistency
        clean_name = template_name.replace('.docm', '')
        
        # If language is specified, try that first
        if language:
            template = template_service.get_template_by_name(language, clean_name)
            if template:
                return TemplateResponse(
                    name=template.name,
                    path=template.path,
                    size=template.size,
                    size_formatted=template._format_size(template.size),
                    last_modified=template.last_modified.isoformat(),
                    language=template.language,
                    file_type="docm"
                )
        
        # If no language specified or not found, try both languages
        for lang in template_service.SUPPORTED_LANGUAGES:
            template = template_service.get_template_by_name(lang, clean_name)
            if template:
                return TemplateResponse(
                    name=template.name,
                    path=template.path,
                    size=template.size,
                    size_formatted=template._format_size(template.size),
                    last_modified=template.last_modified.isoformat(),
                    language=template.language,
                    file_type="docm"
                )
        
        raise HTTPException(
            status_code=404,
            detail=f"Template '{template_name}' not found"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.get("/templates/{template_name}")
async def download_template(
    template_name: str,
    language: Optional[str] = Query(None, description="Language preference (english/french)")
):
    """
    Download a specific template file
    
    - **template_name**: Name of the template (with or without .docm extension)
    - **language**: Preferred language version
    """
    try:
        # Remove .docm extension if present for consistency
        clean_name = template_name.replace('.docm', '')
        
        # If language is specified, try that first
        if language:
            template_path = template_service.get_template_file_path(language, clean_name)
            if template_path and template_path.exists():
                return FileResponse(
                    path=str(template_path),
                    filename=template_path.name,
                    media_type='application/vnd.ms-word.document.macroEnabled.12'
                )
        
        # If no language specified or not found, try both languages
        for lang in template_service.SUPPORTED_LANGUAGES:
            template_path = template_service.get_template_file_path(lang, clean_name)
            if template_path and template_path.exists():
                return FileResponse(
                    path=str(template_path),
                    filename=template_path.name,
                    media_type='application/vnd.ms-word.document.macroEnabled.12'
                )
        
        raise HTTPException(
            status_code=404,
            detail=f"Template '{template_name}' not found"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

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

class DocumentResponse(BaseModel):
    """Response model for document information"""
    name: str
    path: str
    size: int
    size_formatted: str
    last_modified: str
    language: str
    file_type: str
    folder: str

class DocumentsListResponse(BaseModel):
    """Response model for list of documents"""
    documents: List[DocumentResponse]
    count: int
    message: str

@app.get("/documents", response_model=DocumentsListResponse)
async def get_documents(
    folder: Optional[str] = Query(None, description="Specific folder to scan"),
    language: Optional[str] = Query(None, description="Filter by language")
):
    """
    Get all DOCX documents from sharedFiles directory
    
    - **folder**: Specific subfolder to scan
    - **language**: Filter by language
    """
    try:
        # Start from shared_files_path and scan for DOCX files
        shared_files_path = template_service.shared_files_path
        documents = []
        
        # If specific folder requested, scan only that folder
        if folder:
            scan_path = shared_files_path / folder
            if not scan_path.exists():
                return DocumentsListResponse(
                    documents=[],
                    count=0,
                    message=f"Folder '{folder}' not found"
                )
            scan_paths = [scan_path]
        else:
            # Scan entire shared_files_path recursively
            scan_paths = [shared_files_path]
        
        # Scan for DOCX files
        for scan_path in scan_paths:
            for root, dirs, files in os.walk(scan_path):
                for file in files:
                    if file.lower().endswith('.docx'):
                        file_path = Path(root) / file
                        stat = file_path.stat()
                        
                        # Get relative path from shared_files_path
                        relative_path = file_path.relative_to(shared_files_path)
                        
                        # Extract folder name
                        folder_name = str(relative_path.parent)
                        
                        # Try to detect language from path
                        detected_language = "english"
                        if "french" in folder_name.lower():
                            detected_language = "french"
                        elif language:
                            detected_language = language
                        
                        document_response = DocumentResponse(
                            name=file,
                            path=str(relative_path),
                            size=stat.st_size,
                            size_formatted=TemplateInfo._format_size(stat.st_size),
                            last_modified=datetime.datetime.fromtimestamp(stat.st_mtime).isoformat(),
                            language=detected_language,
                            file_type="docx",
                            folder=folder_name
                        )
                        documents.append(document_response)
        
        return DocumentsListResponse(
            documents=documents,
            count=len(documents),
            message=f"Found {len(documents)} DOCX documents"
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error scanning documents: {str(e)}")

@app.get("/documents/download/{document_path:path}")
async def download_document(document_path: str):
    """
    Download a specific document by path
    
    - **document_path**: Relative path to the document from sharedFiles folder
    """
    try:
        full_path = template_service.shared_files_path / document_path
        
        if not full_path.exists() or not full_path.is_file():
            raise HTTPException(status_code=404, detail="Document not found")
        
        if not full_path.name.lower().endswith('.docx'):
            raise HTTPException(status_code=400, detail="Not a DOCX file")
        
        return FileResponse(
            path=str(full_path),
            filename=full_path.name,
            media_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error downloading document: {str(e)}")

@app.get("/documents/folders")
async def get_document_folders():
    """
    Get all folders containing DOCX documents
    """
    try:
        shared_files_path = template_service.shared_files_path
        folders = set()
        
        # Scan for all folders containing DOCX files
        for root, dirs, files in os.walk(shared_files_path):
            for file in files:
                if file.lower().endswith('.docx'):
                    folder_path = Path(root).relative_to(shared_files_path)
                    folders.add(str(folder_path))
        
        return {
            "folders": sorted(list(folders)),
            "count": len(folders),
            "message": f"Found {len(folders)} folders containing documents"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error scanning folders: {str(e)}")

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

# Run the application
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5000, reload=True)