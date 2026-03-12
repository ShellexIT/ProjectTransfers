from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel
import datetime

from log.monitoring import write_log

router = APIRouter()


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
    TEMPLATE_EXTENSIONS = [".doc", ".docx", ".csv", ".xls", ".xlsx"]

    def __init__(self, base_path: Optional[Path] = None):
        """Initialize template service with sharedFiles path"""
        if base_path:
            self.shared_files_path = base_path
        else:
            current_dir = Path(__file__).parent
            project_root = current_dir.parent.parent
            self.shared_files_path = project_root / "sharedFiles"

    def get_templates_by_language(self, language: str) -> List[TemplateInfo]:
        """Get all templates for a specific language"""
        if language.lower() not in self.SUPPORTED_LANGUAGES:
            write_log("ERROR", f"Unsupported language requested: '{language}'")
            raise ValueError(f"Unsupported language: {language}")

        templates: List[TemplateInfo] = []
        if not self.shared_files_path.exists():
            write_log("WARNING", f"Shared files path does not exist: '{self.shared_files_path}'")
            return templates

        write_log("INFO", f"Searching for templates with language '{language}' in '{self.shared_files_path}'")
        
        # Find all valid template files recursively
        template_files = []
        for ext in self.TEMPLATE_EXTENSIONS:
            template_files.extend(list(self.shared_files_path.rglob(f"*{ext}")))
        write_log("INFO", f"Found {len(template_files)} total template files in shared files directory")

        for file_path in template_files:
            # Skip temporary files that start with ~ (e.g., ~$filename.docx created by Microsoft Office)
            if file_path.name.startswith('~'):
                write_log("INFO", f"Skipping temporary file '{file_path.name}' (starts with ~)")
                continue
            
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
            except (OSError, IOError) as e:
                write_log("WARNING", f"Failed to process template file '{file_path}': {str(e)}")
                continue

        write_log("INFO", f"Found {len(templates)} template(s) for language '{language}'")
        return templates

    def get_all_templates(self) -> List[TemplateInfo]:
        """Get all templates from all languages"""
        write_log("INFO", f"Retrieving all templates from all supported languages: {self.SUPPORTED_LANGUAGES}")
        all_templates: List[TemplateInfo] = []
        for language in self.SUPPORTED_LANGUAGES:
            all_templates.extend(self.get_templates_by_language(language))
        write_log("INFO", f"Retrieved {len(all_templates)} total template(s) from all languages")
        return all_templates

    def get_template_by_name(self, language: str, template_name: str) -> Optional[TemplateInfo]:
        """Get specific template by name and language"""
        has_ext = any(template_name.endswith(ext) for ext in self.TEMPLATE_EXTENSIONS)
        if not has_ext:
            template_name += ".docx"

        write_log("INFO", f"Searching for template '{template_name}' in language '{language}'")
        templates = self.get_templates_by_language(language)
        for template in templates:
            if template.name == template_name:
                write_log("INFO", f"Found template '{template_name}' at path '{template.path}'")
                return template
        write_log("WARNING", f"Template '{template_name}' not found in language '{language}'")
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


# Initialize service
template_service = TemplateService()


@router.get("/templates", response_model=TemplatesListResponse)
async def get_templates(
    language: Optional[str] = Query(None, description="Filter by language (english/french)"),
    limit: Optional[int] = Query(None, ge=1, le=100, description="Limit number of templates"),
    skip: Optional[int] = Query(0, ge=0, description="Skip number of templates")
):
    """Get all available templates with optional filtering"""
    try:
        write_log("INFO", f"Received request for templates - language: {language}, limit: {limit}, skip: {skip}")
        
        if language:
            templates = template_service.get_templates_by_language(language)
        else:
            templates = template_service.get_all_templates()

        # Apply pagination
        total_count = len(templates)
        if skip:
            templates = templates[skip:]
            write_log("INFO", f"Applied skip={skip}, remaining templates: {len(templates)}")
        if limit:
            templates = templates[:limit]
            write_log("INFO", f"Applied limit={limit}, returned templates: {len(templates)}")

        # Convert to response format
        template_responses = [
            TemplateResponse(
                name=t.name,
                path=t.path,
                size=t.size,
                size_formatted=t._format_size(t.size),
                last_modified=t.last_modified.isoformat(),
                language=t.language,
                file_type=t.name.split('.')[-1] if '.' in t.name else 'unknown'
            )
            for t in templates
        ]

        write_log("INFO", f"Successfully retrieved {len(template_responses)} template(s) (total available: {total_count})")
        
        return TemplatesListResponse(
            templates=template_responses,
            count=total_count,
            message=f"Retrieved {len(template_responses)} templates"
        )

    except ValueError as e:
        write_log("ERROR", f"Invalid request parameter: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        write_log("ERROR", f"Internal server error while retrieving templates: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/templates/{template_name}")
async def download_template(
    template_name: str,
    language: Optional[str] = Query(None, description="Language preference (english/french)")
):
    """Download a specific template file"""
    try:
        write_log("INFO", f"Received download request for template '{template_name}' with language preference: {language}")
        # Try specified language first
        if language:
            template_path = template_service.get_template_file_path(language, template_name)
            if template_path and template_path.exists():
                write_log("INFO", f"Found template '{template_name}' in requested language '{language}' at '{template_path}'")
                ext = template_path.suffix.lower()
                mime_type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                if ext == '.csv':
                    mime_type = 'text/csv'
                elif ext == '.xls':
                    mime_type = 'application/vnd.ms-excel'
                elif ext == '.xlsx':
                    mime_type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                    
                return FileResponse(
                    path=str(template_path),
                    filename=template_path.name,
                    media_type=mime_type
                )
            else:
                write_log("INFO", f"Template '{template_name}' not found in requested language '{language}', searching all languages")

        # Try all languages
        for lang in template_service.SUPPORTED_LANGUAGES:
            template_path = template_service.get_template_file_path(lang, template_name)
            if template_path and template_path.exists():
                write_log("INFO", f"Found template '{template_name}' in language '{lang}' at '{template_path}'")
                ext = template_path.suffix.lower()
                mime_type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                if ext == '.csv':
                    mime_type = 'text/csv'
                elif ext == '.xls':
                    mime_type = 'application/vnd.ms-excel'
                elif ext == '.xlsx':
                    mime_type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                    
                return FileResponse(
                    path=str(template_path),
                    filename=template_path.name,
                    media_type=mime_type
                )

        write_log("WARNING", f"Template '{template_name}' not found in any language")
        raise HTTPException(status_code=404, detail=f"Template '{template_name}' not found")

    except HTTPException:
        raise
    except Exception as e:
        write_log("ERROR", f"Internal server error while downloading template '{template_name}': {str(e)}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")
