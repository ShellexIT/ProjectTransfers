from datetime import datetime
import os


def _ensure_log_dir(path: str):
    try:
        dirpath = os.path.dirname(path)
        if dirpath and not os.path.exists(dirpath):
            os.makedirs(dirpath, exist_ok=True)
    except Exception:
        # best-effort; if we cannot create the dir, let the write call fail later
        pass


def write_log(level: str, message: str):
    """Write a simple monitoring log line.

    Uses env var MONITORING_LOG_PATH if set, otherwise defaults to
    ./monitoring/logs/sda-data-fetching.log so tests can read it easily.
    """
    log_path = os.getenv('MONITORING_LOG_PATH', os.path.join(os.getcwd(), 'monitoring', 'logs', 'sda-data-fetching.log'))
    _ensure_log_dir(log_path)
    try:
        with open(log_path, 'a', encoding='utf-8') as log_file:
            log_file.write(f"level={level} ts={datetime.now()} service=sda-data-fetching msg=\"{message}\"\n")
    except Exception:
        # swallow errors to avoid bringing down the service
        pass
