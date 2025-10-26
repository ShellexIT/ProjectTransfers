from pathlib import Path
from typing import List, Dict, Optional
import datetime
import os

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
        # Current file is in: D:\$OEN 490\ShellexDocumentAutomation\data-fetching\app.py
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
    