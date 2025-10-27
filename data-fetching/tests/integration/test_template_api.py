import pytest
import tempfile
from pathlib import Path
from fastapi.testclient import TestClient
from unittest.mock import patch
from app import app

class TestTemplateAPI:
    """Integration tests for template API endpoints"""
    
    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(app)
    
    @pytest.fixture
    def mock_shared_files(self):
        """Create mock shared files directory with test templates"""
        with tempfile.TemporaryDirectory() as temp_dir:
            shared_files = Path(temp_dir) / "sharedFiles"
            shared_files.mkdir()
            
            # Create test templates
            template1 = shared_files / "Format.docm"
            template1.write_bytes(b"template content 1")
            
            category_dir = shared_files / "DEV-001"
            category_dir.mkdir()
            template2 = category_dir / "Format2.docm"
            template2.write_bytes(b"template content 2")
            
            another_category = shared_files / "DEV-002"
            another_category.mkdir()
            template3 = another_category / "Format3.docm"
            template3.write_bytes(b"template content 3")
            
            yield shared_files
    
    def test_get_templates_success(self, client, mock_shared_files):
        """Test successful retrieval of templates"""
        with patch('app.get_shared_files_path', return_value=mock_shared_files):
            response = client.get("/templates")
            
            assert response.status_code == 200
            data = response.json()
            
            assert "templates" in data
            assert "count" in data
            assert "message" in data
            assert data["count"] == 3
            assert len(data["templates"]) == 3
            
            # Check template structure
            template = data["templates"][0]
            assert "name" in template
            assert "path" in template
            assert "size" in template
            assert "last_modified" in template
            assert "category" in template
            assert "file_type" in template
            assert "language" in template
            assert "download_url" in template
            assert template["file_type"] == "docm"
            assert template["language"] in ["french", "english"]
            assert template["download_url"].startswith("/templates/")
    
    def test_get_templates_with_category_filter(self, client, mock_shared_files):
        """Test template filtering by category"""
        with patch('app.get_shared_files_path', return_value=mock_shared_files):
            response = client.get("/templates?category=DEV-001")
            
            assert response.status_code == 200
            data = response.json()
            
            assert data["count"] == 1
            assert len(data["templates"]) == 1
            assert data["templates"][0]["category"] == "DEV-001"
    
    def test_get_templates_with_language_filter(self, client, mock_shared_files):
        """Test template filtering by language"""
        with patch('app.get_shared_files_path', return_value=mock_shared_files):
            # Test French filter
            response = client.get("/templates?language=french")
            
            assert response.status_code == 200
            data = response.json()
            
            # All templates should be French (based on our mock setup)
            for template in data["templates"]:
                assert template["language"] == "french"
    
    def test_get_templates_with_pagination(self, client, mock_shared_files):
        """Test template pagination"""
        with patch('app.get_shared_files_path', return_value=mock_shared_files):
            # Test limit
            response = client.get("/templates?limit=2")
            assert response.status_code == 200
            data = response.json()
            assert len(data["templates"]) == 2
            assert data["count"] == 3
            
            # Test skip
            response = client.get("/templates?skip=1&limit=1")
            assert response.status_code == 200
            data = response.json()
            assert len(data["templates"]) == 1
            assert data["count"] == 3
    
    def test_get_templates_no_shared_files(self, client):
        """Test when sharedFiles directory doesn't exist"""
        with patch('app.get_shared_files_path') as mock_get_path:
            mock_path = mock_get_path.return_value
            mock_path.exists.return_value = False
            
            response = client.get("/templates")
            
            assert response.status_code == 200
            data = response.json()
            assert data["count"] == 0
            assert len(data["templates"]) == 0
    
    def test_download_template_success(self, client, mock_shared_files):
        """Test successful template download"""
        with patch('app.get_shared_files_path', return_value=mock_shared_files):
            response = client.get("/templates/Format")
            
            assert response.status_code == 200
            assert response.headers["content-type"] == "application/vnd.ms-word.document.macroEnabled.12"
            assert "attachment" in response.headers.get("content-disposition", "")
            assert b"template content" in response.content
    
    def test_download_template_not_found(self, client, mock_shared_files):
        """Test template download when template doesn't exist"""
        with patch('app.get_shared_files_path', return_value=mock_shared_files):
            response = client.get("/templates/NonExistentTemplate")
            
            assert response.status_code == 404
            data = response.json()
            assert "not found" in data["error"].lower()
    
    def test_download_template_multiple_matches(self, client, mock_shared_files):
        """Test template download when multiple files match"""
        with patch('app.get_shared_files_path', return_value=mock_shared_files):
            # Create another Format file in a different category
            another_dir = mock_shared_files / "DEV-003"
            another_dir.mkdir()
            another_format = another_dir / "Format.docm"
            another_format.write_bytes(b"another format content")
            
            response = client.get("/templates/Format")
            
            # Should return the first match
            assert response.status_code == 200
            assert b"template content" in response.content
    
    def test_root_endpoint_includes_templates(self, client):
        """Test that root endpoint includes template endpoints"""
        response = client.get("/")
        
        assert response.status_code == 200
        data = response.json()
        assert "/templates" in data["endpoints"]
        assert "/templates/{template_name}" in data["endpoints"]
