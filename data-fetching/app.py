from pathlib import Path
from typing import List, Dict, Optional, Any
from fastapi.middleware.cors import CORSMiddleware 
import datetime
import os
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import JSONResponse, FileResponse
from pydantic import BaseModel
from routers import upload_router

class TemplateInfo:
    """Template file information"""
    def __init__(self, name: str, path: str, size: int, last_modified: datetime.datetime, language: str, full_path: Path):
        self.name = name
        self.path = path
        self.size = size
        self.last_modified = last_modified
        self.language = language
        self.full_path = full_path
    
    @staticmethod
    def _format_size(size_bytes: int) -> str:
        """Convert bytes to human-readable format"""
        for unit in ['B', 'KB', 'MB', 'GB']:
            if size_bytes < 1024.0:
                return f"{size_bytes:.2f} {unit}"
            size_bytes /= 1024.0
        return f"{size_bytes:.2f} TB"

class TemplateService:
    """Service for managing document templates"""
    
    SUPPORTED_LANGUAGES = ["english", "french"]
    TEMPLATE_EXTENSION = ".docx"
    
    def __init__(self, base_path: Optional[Path] = None):
        """Initialize template service with sharedFiles path"""
        if base_path:
            self.shared_files_path = base_path
        else:
            current_dir = Path(__file__).parent
            self.shared_files_path = current_dir.parent / "sharedFiles"
    
    def get_templates_by_language(self, language: str) -> List[TemplateInfo]:
        """Get all templates for a specific language"""
        if language.lower() not in self.SUPPORTED_LANGUAGES:
            raise ValueError(f"Unsupported language: {language}")
        
        templates = []
        if not self.shared_files_path.exists():
            return templates
        
        # Find all .docx files recursively
        docx_files = list(self.shared_files_path.rglob(f"*{self.TEMPLATE_EXTENSION}"))
        
        for file_path in docx_files:
            try:
                stat = file_path.stat()
                file_language = self._determine_language(file_path)
                
                if file_language == language.lower():
                    relative_path = file_path.relative_to(self.shared_files_path)
                    template_info = TemplateInfo(
                        name=file_path.name,
                        path=str(relative_path),
                        size=stat.st_size,
                        last_modified=datetime.datetime.fromtimestamp(stat.st_mtime),
                        language=file_language,
                        full_path=file_path
                    )
                    templates.append(template_info)
            except (OSError, IOError):
                continue
        
        return templates
    
    def get_all_templates(self) -> List[TemplateInfo]:
        """Get all templates from all languages"""
        all_templates = []
        for language in self.SUPPORTED_LANGUAGES:
            all_templates.extend(self.get_templates_by_language(language))
        return all_templates
    
    def get_template_by_name(self, language: str, template_name: str) -> Optional[TemplateInfo]:
        """Get specific template by name and language"""
        if not template_name.endswith(self.TEMPLATE_EXTENSION):
            template_name += self.TEMPLATE_EXTENSION
        
        templates = self.get_templates_by_language(language)
        for template in templates:
            if template.name == template_name:
                return template
        return None
    
    def get_template_file_path(self, language: str, template_name: str) -> Optional[Path]:
        """Get full file path for a template"""
        template = self.get_template_by_name(language, template_name)
        return template.full_path if template else None
    
    def _determine_language(self, file_path: Path) -> str:
        """Determine language based on file path"""
        path_str = str(file_path).lower()
        
        # Check for explicit language indicators
        if 'english' in path_str or 'tender_general_english' in path_str:
            return 'english'
        elif 'francais' in path_str or 'french' in path_str or 'général' in path_str:
            return 'french'
        
        # Check for French-specific terms
        french_indicators = ['devis', 'bâtiment', 'mécanique', 'électricité', 'annexes', 'municipal']
        if any(indicator in path_str for indicator in french_indicators):
            return 'french'
        
        return 'french'  # Default to French

# FastAPI Application
app = FastAPI(title="Template Service API", version="1.0.0")
app.include_router(upload_router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:7000", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Response Models
class TemplateResponse(BaseModel):
    """Template information response"""
    name: str
    path: str
    size: int
    size_formatted: str
    last_modified: str
    language: str
    file_type: str

class TemplatesListResponse(BaseModel):
    """List of templates response"""
    templates: List[TemplateResponse]
    count: int
    message: str

class HealthResponse(BaseModel):
    """Health check response"""
    status: str
    service: str
    version: str
    timestamp: str

# Initialize service
template_service = TemplateService()

@app.get("/", response_model=Dict[str, str])
async def root():
    """Root endpoint with API information"""
    return {
        "message": "Template Service API is running!",
        "version": "1.0.0",
        "endpoints": "GET /templates, GET /templates/{name}, GET /health"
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
    language: Optional[str] = Query(None, description="Filter by language (english/french)"),
    limit: Optional[int] = Query(None, ge=1, le=100, description="Limit number of templates"),
    skip: Optional[int] = Query(0, ge=0, description="Skip number of templates")
):
    """Get all available templates with optional filtering"""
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
                file_type="docx"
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

@app.get("/templates/{template_name}")
async def download_template(
    template_name: str,
    language: Optional[str] = Query(None, description="Language preference (english/french)")
):
    """Download a specific template file"""
    try:
        clean_name = template_name.replace('.docx', '')
        
        # Try specified language first
        if language:
            template_path = template_service.get_template_file_path(language, clean_name)
            if template_path and template_path.exists():
                return FileResponse(
                    path=str(template_path),
                    filename=template_path.name,
                    media_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                )
        
        # Try all languages
        for lang in template_service.SUPPORTED_LANGUAGES:
            template_path = template_service.get_template_file_path(lang, clean_name)
            if template_path and template_path.exists():
                return FileResponse(
                    path=str(template_path),
                    filename=template_path.name,
                    media_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                )
        
        raise HTTPException(status_code=404, detail=f"Template '{template_name}' not found")
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    """Handle HTTP exceptions"""
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": exc.detail,
            "status_code": exc.status_code,
            "timestamp": datetime.datetime.now().isoformat()
        }
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5000, reload=True)