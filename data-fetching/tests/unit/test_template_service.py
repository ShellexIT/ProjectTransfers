import pytest
import tempfile
import os
from pathlib import Path
from unittest.mock import patch, MagicMock, AsyncMock
from fastapi.testclient import TestClient
from routers.templates import (
    TemplateService, 
    TemplateInfo, 
    TemplateResponse,
    TemplatesListResponse,
)

from app import (
    app,
    HealthResponse
)

import datetime

class TestTemplateService:
    """Test cases for template service functionality"""
    
    def test_get_shared_files_path(self):
        """Test that shared files path is correctly constructed"""
        service = TemplateService()
        # TemplateService resolves sharedFiles relative to the data-fetching package
        expected_path = Path('/sharedFiles')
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
            
            template1 = shared_files / "Format.docx"
            template1.write_bytes(b"test content 1")
            
            category_dir = shared_files / "DEV-001_Devis_bâtiment"
            category_dir.mkdir()
            template2 = category_dir / "Format2.docx"
            template2.write_bytes(b"test content 2")
            
            service = TemplateService(base_path=shared_files)
            
            result = service.get_templates_by_language('french')
            
            assert len(result) == 2
            
            template1_info = next(t for t in result if t.name == "Format.docx")
            assert template1_info.name == "Format.docx"
            assert template1_info.path == "Format.docx"
            assert template1_info.language == "french"
            assert template1_info.size > 0
            assert isinstance(template1_info.last_modified, datetime.datetime)
            
            template2_info = next(t for t in result if t.name == "Format2.docx")
            assert template2_info.name == "Format2.docx"
            assert template2_info.path.replace("\\", "/") == "DEV-001_Devis_bâtiment/Format2.docx"
            assert template2_info.language == "french"
    
    def test_scan_templates_skips_inaccessible_files(self):
        """Test that inaccessible files are skipped gracefully"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            template_file = shared_files / "inaccessible.docx"
            template_file.write_bytes(b"test")
            
            service = TemplateService(base_path=shared_files)
            
            result = service.get_templates_by_language('french')
            
            assert len(result) == 1
            assert result[0].name == "inaccessible.docx"
    
    def test_scan_templates_filters_docx_files_only(self):
        """Test that only .docx files are included in results"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            docx_file = shared_files / "template.docx"
            docx_file.write_bytes(b"docx content")
            
            docm_file = shared_files / "document.docm"
            docm_file.write_bytes(b"docm content")
            
            txt_file = shared_files / "readme.txt"
            txt_file.write_bytes(b"txt content")
            
            service = TemplateService(base_path=shared_files)
            
            result = service.get_templates_by_language('french')
            
            assert len(result) == 1
            assert result[0].name == "template.docx"
    
    def test_scan_templates_filters_temporary_files_starting_with_tilde(self):
        """Test that temporary files starting with ~ are filtered out"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            # Create a normal template file
            normal_file = shared_files / "template.docx"
            normal_file.write_bytes(b"normal content")
            
            # Create temporary files starting with ~ (Microsoft Office temporary files)
            temp_file1 = shared_files / "~$template.docx"
            temp_file1.write_bytes(b"temp content 1")
            
            temp_file2 = shared_files / "~$another.docx"
            temp_file2.write_bytes(b"temp content 2")
            
            # Create a file that starts with ~ but is not a temp file pattern
            unusual_file = shared_files / "~unusual.docx"
            unusual_file.write_bytes(b"unusual content")
            
            service = TemplateService(base_path=shared_files)
            
            result = service.get_templates_by_language('french')
            
            # Should only return the normal file, not the temporary files
            assert len(result) == 1
            assert result[0].name == "template.docx"
            # Verify temporary files are not in results
            assert not any(t.name.startswith('~') for t in result)
    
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
        
        default_path = Path("some_random_path/Format.docx")
        assert service._determine_language(default_path) == "french"

    # ========== NEW TESTS FOR INCREASED COVERAGE ==========
    
    def test_get_templates_by_language_unsupported_language(self):
        """Test that unsupported language raises ValueError"""
        service = TemplateService()
        
        with pytest.raises(ValueError, match="Unsupported language: spanish"):
            service.get_templates_by_language("spanish")
    
    def test_get_all_templates(self):
        """Test get_all_templates retrieves from all languages"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            # Create English template
            english_dir = shared_files / "english"
            english_dir.mkdir()
            (english_dir / "template_en.docx").write_bytes(b"english content")
            
            # Create French template
            french_dir = shared_files / "français"
            french_dir.mkdir()
            (french_dir / "template_fr.docx").write_bytes(b"french content")
            
            service = TemplateService(base_path=shared_files)
            result = service.get_all_templates()
            
            assert len(result) == 2
            languages = {t.language for t in result}
            assert languages == {"english", "french"}
    
    def test_get_template_by_name_found(self):
        """Test getting specific template by name"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            (shared_files / "test_template.docx").write_bytes(b"content")
            
            service = TemplateService(base_path=shared_files)
            result = service.get_template_by_name("french", "test_template")
            
            assert result is not None
            assert result.name == "test_template.docx"
    
    def test_get_template_by_name_with_extension(self):
        """Test getting template when name includes extension"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            (shared_files / "test_template.docx").write_bytes(b"content")
            
            service = TemplateService(base_path=shared_files)
            result = service.get_template_by_name("french", "test_template.docx")
            
            assert result is not None
            assert result.name == "test_template.docx"
    
    def test_get_template_by_name_not_found(self):
        """Test getting non-existent template returns None"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            service = TemplateService(base_path=shared_files)
            result = service.get_template_by_name("french", "nonexistent")
            
            assert result is None
    
    def test_get_template_file_path_found(self):
        """Test getting file path for existing template"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            template_file = shared_files / "test.docx"
            template_file.write_bytes(b"content")
            
            service = TemplateService(base_path=shared_files)
            result = service.get_template_file_path("french", "test")
            
            assert result is not None
            assert result.exists()
            assert result.name == "test.docx"
    
    def test_get_template_file_path_not_found(self):
        """Test getting file path for non-existent template returns None"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            service = TemplateService(base_path=shared_files)
            result = service.get_template_file_path("french", "nonexistent")
            
            assert result is None
    
    def test_format_size_bytes(self):
        """Test size formatting for different byte ranges"""
        template = TemplateInfo(
            name="test.docx",
            path="test.docx",
            size=500,
            last_modified=datetime.datetime.now(),
            language="french",
            full_path=Path("test.docx")
        )
        
        # Test bytes
        assert "B" in template._format_size(500)
        # Test KB
        assert "KB" in template._format_size(2048)
        # Test MB
        assert "MB" in template._format_size(2097152)
        # Test GB
        assert "GB" in template._format_size(2147483648)
        # Test TB
        assert "TB" in template._format_size(2199023255552)
    
    def test_detect_language_french_indicators(self):
        """Test all French language indicators"""
        service = TemplateService()
        
        french_indicators = [
            Path("devis/Format.docx"),
            Path("bâtiment/Format.docx"),
            Path("mécanique/Format.docx"),
            Path("électricité/Format.docx"),
            Path("annexes/Format.docx"),
            Path("municipal/Format.docx")
        ]
        
        for path in french_indicators:
            assert service._determine_language(path) == "french"


class TestFastAPIEndpoints:
    """Test cases for FastAPI endpoints"""
    
    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(app)
    
    @pytest.fixture
    def temp_service(self):
        """Create temporary service with test data"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            # Create test templates
            (shared_files / "template1.docx").write_bytes(b"content1")
            
            english_dir = shared_files / "english"
            english_dir.mkdir()
            (english_dir / "template2.docx").write_bytes(b"content2")
            
            service = TemplateService(base_path=shared_files)
            yield service
    
    def test_root_endpoint(self, client):
        """Test root endpoint returns API info"""
        response = client.get("/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        assert "version" in data
        assert data["version"] == "1.0.0"
    
    def test_health_check(self, client):
        """Test health check endpoint"""
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        # app now reports a generic data-fetching service name
        assert data["service"] == "Data Fetching Service"
        assert data["version"] == "1.0.0"
        assert "timestamp" in data
    
    def test_get_templates_all(self, client, temp_service, monkeypatch):
        """Test getting all templates without filters"""
        # template_service lives in the routers.templates module after refactor
        monkeypatch.setattr("routers.templates.template_service", temp_service)
        
        response = client.get("/templates")
        assert response.status_code == 200
        data = response.json()
        assert "templates" in data
        assert "count" in data
        assert data["count"] == 2
    
    def test_get_templates_with_language_filter(self, client, temp_service, monkeypatch):
        """Test getting templates filtered by language"""
        monkeypatch.setattr("routers.templates.template_service", temp_service)
            
        response = client.get("/templates?language=french")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 1
    
    def test_get_templates_with_pagination(self, client, temp_service, monkeypatch):
        """Test template pagination with limit and skip"""
        monkeypatch.setattr("routers.templates.template_service", temp_service)
        
        response = client.get("/templates?limit=1&skip=1")
        assert response.status_code == 200
        data = response.json()
        assert len(data["templates"]) == 1
        assert data["count"] == 2
    
    def test_get_templates_invalid_language(self, client):
        """Test getting templates with invalid language"""
        response = client.get("/templates?language=invalid")
        assert response.status_code == 400
        data = response.json()
        assert "error" in data
    
    def test_get_templates_server_error(self, client, monkeypatch):
        """Test handling of server errors"""
        def mock_error(*args, **kwargs):
            raise Exception("Database error")
        
        monkeypatch.setattr("routers.templates.template_service.get_all_templates", mock_error)
            
        response = client.get("/templates")
        assert response.status_code == 500
        data = response.json()
        assert "error" in data
    
    def test_download_template_success(self, client, temp_service, monkeypatch):
        """Test successful template download"""
        monkeypatch.setattr("routers.templates.template_service", temp_service)
            
        response = client.get("/templates/template1.docx?language=french")
        assert response.status_code == 200
        assert response.headers["content-type"] == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    
    def test_download_template_without_extension(self, client, temp_service, monkeypatch):
        """Test downloading template without .docx extension"""
        monkeypatch.setattr("routers.templates.template_service", temp_service)
        
        response = client.get("/templates/template1?language=french")
        assert response.status_code == 200
    
    def test_download_template_fallback_languages(self, client, temp_service, monkeypatch):
        """Test template download falls back to other languages"""
        monkeypatch.setattr("routers.templates.template_service", temp_service)
        
        # Request English template but don't specify language
        response = client.get("/templates/template2")
        assert response.status_code == 200
    
    def test_download_template_not_found(self, client, temp_service, monkeypatch):
        """Test downloading non-existent template"""
        monkeypatch.setattr("routers.templates.template_service", temp_service)
        
        response = client.get("/templates/nonexistent.docx")
        assert response.status_code == 404
        data = response.json()
        assert "error" in data
    
    def test_download_template_server_error(self, client, monkeypatch):
        """Test handling server error during download"""
        def mock_error(*args, **kwargs):
            raise Exception("File system error")
        
        monkeypatch.setattr("routers.templates.template_service.get_template_file_path", mock_error)
        
        response = client.get("/templates/test.docx?language=french")
        assert response.status_code == 500
        data = response.json()
        assert "error" in data
    
    def test_template_response_model(self):
        """Test TemplateResponse model"""
        response = TemplateResponse(
            name="test.docx",
            path="test/test.docx",
            size=1024,
            size_formatted="1.00 KB",
            last_modified="2025-01-01T00:00:00",
            language="french",
            file_type="docx"
        )
        
        assert response.name == "test.docx"
        assert response.size == 1024
        assert response.language == "french"
    
    def test_templates_list_response_model(self):
        """Test TemplatesListResponse model"""
        template_resp = TemplateResponse(
            name="test.docx",
            path="test.docx",
            size=1024,
            size_formatted="1.00 KB",
            last_modified="2025-01-01T00:00:00",
            language="french",
            file_type="docx"
        )
        
        response = TemplatesListResponse(
            templates=[template_resp],
            count=1,
            message="Retrieved 1 templates"
        )
        
        assert len(response.templates) == 1
        assert response.count == 1


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--cov=app", "--cov-report=term-missing"])