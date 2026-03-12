import pytest
import os
import tempfile
from pathlib import Path
from fastapi.testclient import TestClient
from app import app

@pytest.fixture
def client():
    return TestClient(app)

@pytest.fixture
def temp_network_drive():
    with tempfile.TemporaryDirectory() as temp_dir:
        original_path = os.getenv('NETWORK_DRIVE_PATH')
        os.environ['NETWORK_DRIVE_PATH'] = temp_dir
        
        # Create a sample file for testing downloads and deletions
        sample_file = Path(temp_dir) / "sample.docx"
        sample_file.write_bytes(b"sample content")
        
        yield Path(temp_dir)
        
        if original_path:
            os.environ['NETWORK_DRIVE_PATH'] = original_path
        else:
            del os.environ['NETWORK_DRIVE_PATH']

def test_upload_doc_success(client, temp_network_drive):
    files = {"file": ("test.docx", b"uploaded content", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    response = client.post("/upload-doc", files=files, data={"relative_path": "."})
    assert response.status_code == 200
    assert response.json()["message"] == "uploaded"
    assert (temp_network_drive / "test.docx").exists()

def test_upload_doc_unsupported_type(client):
    files = {"file": ("test.exe", b"binary", "application/octet-stream")}
    response = client.post("/upload-doc", files=files)
    assert response.status_code == 415

def test_upload_doc_path_traversal(client, temp_network_drive):
    files = {"file": ("test.docx", b"content", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    # Attempting to go outside network drive
    response = client.post("/upload-doc", files=files, data={"relative_path": "../outside"})
    assert response.status_code == 400

def test_upload_doc_absolute_path_rejected(client, temp_network_drive):
    files = {"file": ("test.docx", b"content", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    # Attempting absolute path
    response = client.post("/upload-doc", files=files, data={"relative_path": "/etc"})
    assert response.status_code == 400

def test_download_doc_success(client, temp_network_drive):
    response = client.get("/download-doc?filename=sample.docx")
    assert response.status_code == 200
    assert response.content == b"sample content"
    assert response.headers["content-type"] == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

def test_download_doc_csv(client, temp_network_drive):
    csv_file = temp_network_drive / "data.csv"
    csv_file.write_text("a,b,c", encoding="utf-8")
    response = client.get("/download-doc?filename=data.csv")
    assert response.status_code == 200
    assert "text/csv" in response.headers["content-type"]

def test_delete_doc_success(client, temp_network_drive):
    response = client.delete("/delete-doc?filename=sample.docx")
    assert response.status_code == 200
    assert response.json()["message"] == "deleted"
    assert not (temp_network_drive / "sample.docx").exists()

def test_delete_doc_not_found(client, temp_network_drive):
    response = client.delete("/delete-doc?filename=missing.docx")
    assert response.status_code == 404

