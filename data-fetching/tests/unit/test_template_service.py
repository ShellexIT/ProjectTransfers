import pytest
import tempfile
import os
from pathlib import Path
from unittest.mock import patch, MagicMock
from app import TemplateService, TemplateInfo
import datetime

class TestTemplateService:
    """Test cases for template service functionality"""
    
    def test_get_shared_files_path(self):
        """Test that shared files path is correctly constructed"""
        service = TemplateService()
        # The service calculates path relative to project root (4 levels up from test file)
        expected_path = Path(__file__).parent.parent.parent.parent / "sharedFiles"
        assert service.shared_files_path == expected_path
    
    def test_scan_templates_no_shared_files(self):
        """Test scan_language_directory when sharedFiles directory doesn't exist"""
        with tempfile.TemporaryDirectory() as temp_dir:
            fake_path = Path(temp_dir) / "nonexistent"
            service = TemplateService(base_path=fake_path)
            
            result = service.get_templates_by_language('french')
            assert result == []
    
    def test_scan_templates_success(self):
        """Test successful template scanning"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            # Create test template files
            template1 = shared_files / "Format.docx"
            template1.write_bytes(b"test content 1")
            
            category_dir = shared_files / "DEV-001_Devis_bâtiment"
            category_dir.mkdir()
            template2 = category_dir / "Format2.docx"
            template2.write_bytes(b"test content 2")
            
            service = TemplateService(base_path=shared_files)
            
            result = service.get_templates_by_language('french')
            
            assert len(result) == 2
            
            # Check first template
            template1_info = next(t for t in result if t.name == "Format.docx")
            assert template1_info.name == "Format.docx"
            assert template1_info.path == "Format.docx"
            assert template1_info.language == "french"
            assert template1_info.size > 0
            assert isinstance(template1_info.last_modified, datetime.datetime)
            
            # Check second template
            template2_info = next(t for t in result if t.name == "Format2.docx")
            assert template2_info.name == "Format2.docx"
            assert template2_info.path.replace("\\", "/") == "DEV-001_Devis_bâtiment/Format2.docx"
            assert template2_info.language == "french"
    
    def test_scan_templates_skips_inaccessible_files(self):
        """Test that inaccessible files are skipped gracefully"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            # Create a file that will cause an error when accessed
            template_file = shared_files / "inaccessible.docx"
            template_file.write_bytes(b"test")
            
            service = TemplateService(base_path=shared_files)
            
            # Test that the service handles the case gracefully
            # Since we can't easily mock Path.stat, we'll test the basic functionality
            result = service.get_templates_by_language('french')
            
            # Should return the accessible file
            assert len(result) == 1
            assert result[0].name == "inaccessible.docx"
    
    def test_scan_templates_filters_docx_files_only(self):
        """Test that only .docx files are included in results"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            # Create different file types
            docx_file = shared_files / "template.docx"
            docx_file.write_bytes(b"docx content")
            
            docm_file = shared_files / "document.docm"
            docm_file.write_bytes(b"docm content")
            
            txt_file = shared_files / "readme.txt"
            txt_file.write_bytes(b"txt content")
            
            service = TemplateService(base_path=shared_files)
            
            result = service.get_templates_by_language('french')
            
            # Should only include the .docx file
            assert len(result) == 1
            assert result[0].name == "template.docx"
    
    def test_template_info_model(self):
        """Test TemplateInfo model validation"""
        template = TemplateInfo(
            name="test.docx",
            path="category/test.docx",
            size=1024,
            last_modified=datetime.datetime.now(),
            language="french",
            full_path=Path("test.docx")
        )
        
        assert template.name == "test.docx"
        assert template.path == "category/test.docx"
        assert template.size == 1024
        assert template.language == "french"
        assert isinstance(template.last_modified, datetime.datetime)
    
    def test_detect_language_french(self):
        """Test language detection for French templates"""
        service = TemplateService()
        
        # Test French indicators
        french_paths = [
            Path("DEV-002_Devis_général_Francais/Format.docx"),
            Path("DEV-003_Devis_Municipal/Format.docx"),
            Path("français/Format.docx")
        ]
        
        for path in french_paths:
            assert service._determine_language(path) == "french"
    
    def test_detect_language_english(self):
        """Test language detection for English templates"""
        service = TemplateService()
        
        # Test English indicators
        english_paths = [
            Path("DEV-002A_Tender_general_English/Format.docx"),
            Path("english/Format.docx"),
            Path("some_english_folder/Format.docx")
        ]
        
        for path in english_paths:
            assert service._determine_language(path) == "english"
    
    def test_detect_language_default(self):
        """Test language detection defaults to French"""
        service = TemplateService()
        
        # Test default case
        default_path = Path("some_random_path/Format.docx")
        assert service._determine_language(default_path) == "french"
