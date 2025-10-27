import os
import pytest
from log.monitoring import write_log


def test_write_log_creates_file_and_contains_message(tmp_path, monkeypatch):
    log_file = tmp_path / "sda-data-fetching.log"
    monkeypatch.setenv('MONITORING_LOG_PATH', str(log_file))

    write_log("INFO", "pytest-monitoring-test")

    assert os.path.exists(str(log_file))
    with open(str(log_file), 'r', encoding='utf-8') as f:
        content = f.read()
    assert "pytest-monitoring-test" in content
