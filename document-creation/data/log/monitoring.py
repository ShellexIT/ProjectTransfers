# In here we centralize the monitoring

from datetime import datetime


def write_log(level: str, message: str):
    # Each log will be in the format: level=<LEVEL> ts=<TIMESTAMP> service=<CONTAINER> msg="Your message"
    # DV - modified path to include document-creation, issue #102
    with open("/monitoring/logs/document-creation/sda-document-creation.log", "a") as log_file:
        log_file.write(f"level={level} ts={datetime.now()} service=sda-document-creation msg=\"{message}\"\n")