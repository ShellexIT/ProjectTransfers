import os
import io
import pytest
from fastapi.testclient import TestClient
from app import app


@pytest.fixture
def client():
    return TestClient(app)


def test_upload_doc_saves_file_and_logs(tmp_path, monkeypatch, client):
    # Configure environment to use temporary dirs for network drive and logs
    network_dir = tmp_path / "network_drive"
    log_file = tmp_path / "logs" / "sda-data-fetching.log"
    monkeypatch.setenv('NETWORK_DRIVE_PATH', str(network_dir))
    monkeypatch.setenv('MONITORING_LOG_PATH', str(log_file))

    # Prepare a fake .docx file content
    file_content = b"PK\x03\x04fake-docx-content"
    # specify a relative path inside the network drive
    relative = "some/subdir"
    files = {"file": ("test_upload.docx", io.BytesIO(file_content), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    data = {"relative_path": relative}

    response = client.post("/upload-doc", files=files, data=data)
    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "uploaded"
    saved_path = data["path"]

    # Check that file exists at the expected location
    assert os.path.exists(saved_path)
    with open(saved_path, 'rb') as f:
        saved = f.read()
    assert saved == file_content

    # Check that a log entry was written
    assert os.path.exists(str(log_file))
    with open(str(log_file), 'r', encoding='utf-8') as lf:
        logs = lf.read()
    assert "sda-data-fetching" in logs
    # log should include filename or save information
    assert "test_upload.docx" in logs


def test_upload_doc_rejects_absolute_relative_path(tmp_path, monkeypatch, client):
    network_dir = tmp_path / "network_drive"
    log_file = tmp_path / "logs" / "sda-data-fetching.log"
    monkeypatch.setenv('NETWORK_DRIVE_PATH', str(network_dir))
    monkeypatch.setenv('MONITORING_LOG_PATH', str(log_file))

    file_content = b"PK\x03\x04fake-docx-content"
    files = {"file": ("test_upload.docx", io.BytesIO(file_content), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    data = {"relative_path": "/absolute/path"}

    response = client.post("/upload-doc", files=files, data=data)
    assert response.status_code == 400


def test_upload_doc_rejects_path_traversal(tmp_path, monkeypatch, client):
    network_dir = tmp_path / "network_drive"
    log_file = tmp_path / "logs" / "sda-data-fetching.log"
    monkeypatch.setenv('NETWORK_DRIVE_PATH', str(network_dir))
    monkeypatch.setenv('MONITORING_LOG_PATH', str(log_file))

    file_content = b"PK\x03\x04fake-docx-content"
    files = {"file": ("test_upload.docx", io.BytesIO(file_content), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    data = {"relative_path": "../secrets"}

    response = client.post("/upload-doc", files=files, data=data)
    assert response.status_code == 400


def test_upload_doc_rejects_wrong_file_type(tmp_path, monkeypatch, client):
    network_dir = tmp_path / "network_drive"
    log_file = tmp_path / "logs" / "sda-data-fetching.log"
    monkeypatch.setenv('NETWORK_DRIVE_PATH', str(network_dir))
    monkeypatch.setenv('MONITORING_LOG_PATH', str(log_file))

    file_content = b"this is plain text"
    files = {"file": ("not_a_doc.txt", io.BytesIO(file_content), "text/plain")}

    response = client.post("/upload-doc", files=files)
    # Unsupported media type expected
    assert response.status_code == 415
    # Optionally check the log was written
    if os.path.exists(str(log_file)):
        with open(str(log_file), 'r', encoding='utf-8') as lf:
            logs = lf.read()
        assert "Unsupported file type" in logs or "Unsupported" in logs
