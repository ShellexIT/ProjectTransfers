import os
import pytest
from fastapi.testclient import TestClient
from app import app


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def setup_test_file(tmp_path, monkeypatch):
    """Setup a test file in the network drive for testing download and delete operations"""
    network_dir = tmp_path / "network_drive"
    log_file = tmp_path / "logs" / "sda-data-fetching.log"
    monkeypatch.setenv('NETWORK_DRIVE_PATH', str(network_dir))
    monkeypatch.setenv('MONITORING_LOG_PATH', str(log_file))
    
    # Create a test file
    network_dir.mkdir(parents=True, exist_ok=True)
    test_file = network_dir / "test_document.docx"
    test_file.write_bytes(b"PK\x03\x04fake-docx-content")
    
    return {
        "network_dir": network_dir,
        "log_file": log_file,
        "test_file": test_file,
        "filename": "test_document.docx"
    }


@pytest.fixture
def setup_test_file_with_subdirectory(tmp_path, monkeypatch):
    """Setup a test file in a subdirectory within the network drive"""
    network_dir = tmp_path / "network_drive"
    log_file = tmp_path / "logs" / "sda-data-fetching.log"
    monkeypatch.setenv('NETWORK_DRIVE_PATH', str(network_dir))
    monkeypatch.setenv('MONITORING_LOG_PATH', str(log_file))
    
    # Create a test file in a subdirectory
    subdir = network_dir / "some" / "subdir"
    subdir.mkdir(parents=True, exist_ok=True)
    test_file = subdir / "test_subdoc.docx"
    test_file.write_bytes(b"PK\x03\x04fake-subdocx-content")
    
    return {
        "network_dir": network_dir,
        "log_file": log_file,
        "test_file": test_file,
        "filename": "test_subdoc.docx",
        "relative_path": "some/subdir"
    }


# ===== DOWNLOAD TESTS =====

def test_download_document_success(setup_test_file, client):
    """Test successful document download"""
    setup = setup_test_file
    
    response = client.get(f"/download-doc?filename={setup['filename']}")
    assert response.status_code == 200
    assert response.content == b"PK\x03\x04fake-docx-content"
    assert response.headers["content-type"] == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    
    # Check that a log entry was written
    assert os.path.exists(str(setup["log_file"]))
    with open(str(setup["log_file"]), 'r', encoding='utf-8') as lf:
        logs = lf.read()
    assert "Downloading file" in logs
    assert setup["filename"] in logs


def test_download_document_with_relative_path_success(setup_test_file_with_subdirectory, client):
    """Test successful document download from subdirectory"""
    setup = setup_test_file_with_subdirectory
    
    response = client.get(f"/download-doc?filename={setup['filename']}&relative_path={setup['relative_path']}")
    assert response.status_code == 200
    assert response.content == b"PK\x03\x04fake-subdocx-content"
    
    # Check log
    assert os.path.exists(str(setup["log_file"]))
    with open(str(setup["log_file"]), 'r', encoding='utf-8') as lf:
        logs = lf.read()
    assert "Downloading file" in logs
    assert setup["filename"] in logs


def test_download_document_not_found(tmp_path, monkeypatch, client):
    """Test download of non-existent document"""
    network_dir = tmp_path / "network_drive"
    log_file = tmp_path / "logs" / "sda-data-fetching.log"
    monkeypatch.setenv('NETWORK_DRIVE_PATH', str(network_dir))
    monkeypatch.setenv('MONITORING_LOG_PATH', str(log_file))
    network_dir.mkdir(parents=True, exist_ok=True)
    
    response = client.get("/download-doc?filename=nonexistent.docx")
    assert response.status_code == 404
    assert "not found" in response.json()["error"].lower()


def test_download_document_rejects_absolute_path(setup_test_file, client):
    """Test download rejects absolute paths in relative_path"""
    setup = setup_test_file
    
    response = client.get(f"/download-doc?filename={setup['filename']}&relative_path=/absolute/path")
    assert response.status_code == 400
    assert "must be a relative path" in response.json()["error"]


def test_download_document_rejects_path_traversal(setup_test_file, client):
    """Test download rejects path traversal attempts"""
    setup = setup_test_file
    
    response = client.get(f"/download-doc?filename={setup['filename']}&relative_path=../secrets")
    assert response.status_code == 400
    assert "invalid path segments" in response.json()["error"]


def test_download_document_rejects_wrong_file_type(setup_test_file, client):
    """Test download rejects non-.doc/.docx files"""
    setup = setup_test_file
    
    response = client.get("/download-doc?filename=badfile.txt")
    assert response.status_code == 415
    assert "Unsupported file type" in response.json()["error"]


# ===== DELETE TESTS =====

def test_delete_document_success(setup_test_file, client):
    """Test successful document deletion"""
    setup = setup_test_file
    
    # Verify file exists before deletion
    assert setup["test_file"].exists()
    
    response = client.delete(f"/delete-doc?filename={setup['filename']}")
    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "deleted"
    assert data["filename"] == setup["filename"]
    assert setup["filename"] in data["path"]
    
    # Verify file no longer exists
    assert not setup["test_file"].exists()
    
    # Check that a log entry was written
    assert os.path.exists(str(setup["log_file"]))
    with open(str(setup["log_file"]), 'r', encoding='utf-8') as lf:
        logs = lf.read()
    assert "Successfully deleted file" in logs
    assert setup["filename"] in logs


def test_delete_document_with_relative_path_success(setup_test_file_with_subdirectory, client):
    """Test successful document deletion from subdirectory"""
    setup = setup_test_file_with_subdirectory
    
    # Verify file exists before deletion
    assert setup["test_file"].exists()
    
    response = client.delete(f"/delete-doc?filename={setup['filename']}&relative_path={setup['relative_path']}")
    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "deleted"
    assert data["filename"] == setup["filename"]
    
    # Verify file no longer exists
    assert not setup["test_file"].exists()


def test_delete_document_not_found(tmp_path, monkeypatch, client):
    """Test deletion of non-existent document"""
    network_dir = tmp_path / "network_drive"
    log_file = tmp_path / "logs" / "sda-data-fetching.log"
    monkeypatch.setenv('NETWORK_DRIVE_PATH', str(network_dir))
    monkeypatch.setenv('MONITORING_LOG_PATH', str(log_file))
    network_dir.mkdir(parents=True, exist_ok=True)
    
    response = client.delete("/delete-doc?filename=nonexistent.docx")
    assert response.status_code == 404
    assert "not found" in response.json()["error"].lower()


def test_delete_document_rejects_absolute_path(setup_test_file, client):
    """Test delete rejects absolute paths in relative_path"""
    setup = setup_test_file
    
    response = client.delete(f"/delete-doc?filename={setup['filename']}&relative_path=/absolute/path")
    assert response.status_code == 400
    assert "must be a relative path" in response.json()["error"]
    
    # Verify file still exists (wasn't deleted)
    assert setup["test_file"].exists()


def test_delete_document_rejects_path_traversal(setup_test_file, client):
    """Test delete rejects path traversal attempts"""
    setup = setup_test_file
    
    response = client.delete(f"/delete-doc?filename={setup['filename']}&relative_path=../secrets")
    assert response.status_code == 400
    assert "invalid path segments" in response.json()["error"]
    
    # Verify file still exists (wasn't deleted)
    assert setup["test_file"].exists()


def test_delete_document_rejects_wrong_file_type(setup_test_file, client):
    """Test delete rejects non-.doc/.docx files"""
    setup = setup_test_file
    
    response = client.delete("/delete-doc?filename=badfile.txt")
    assert response.status_code == 415
    assert "Unsupported file type" in response.json()["error"]
