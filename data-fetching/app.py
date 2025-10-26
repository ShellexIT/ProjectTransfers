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