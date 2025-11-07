from unittest.mock import patch, mock_open
from datetime import datetime
from log import monitoring

def test_write_log_writes_correct_format(monkeypatch):
    # Simulate a fixed time
    fake_now = datetime(2024, 1, 2, 3, 4, 5)
    class FixedDatetime(datetime):
        @classmethod
        def now(cls):
            return fake_now

    monkeypatch.setattr(monitoring, "datetime", FixedDatetime)
    m = mock_open()
    with patch("builtins.open", m):
        monitoring.write_log("INFO", "Test log message")

    m.assert_called_once_with(
        "/monitoring/logs/document-creation/sda-document-creation.log", "a"
    )
    # Extract written log line
    logged = m().write.call_args[0][0]
    assert logged == (
        'level=INFO ts=2024-01-02 03:04:05 service=sda-document-creation msg="Test log message"\n'
    )