# Data Fetching - Endpoint documentation

This document describes the single active endpoint for the Data Fetching service (the other endpoints are being removed and are not documented here).

## POST /upload-doc

Upload a Microsoft Word document (.doc or .docx) and write it to the configured network drive (simulated locally during development).

Request

- Method: POST
- Path: /upload-doc
- Content type: multipart/form-data
- Parameters:
  - `file` — the uploaded file. Only `.doc` and `.docx` extensions accepted.
  - `relative_path` (optional) — a relative path inside the network drive where the file should be written. Example: `some/subdir`.

Response (200)

- JSON object:
  - `message`: "uploaded"
  - `filename`: the original uploaded filename
  - `path`: absolute path on the server where the file was written

Error responses

- 415 Unsupported Media Type: file has an unsupported extension
- 400 Bad Request: invalid `relative_path` (absolute paths or path traversal not allowed)
- 500 Internal Server Error: failure creating network path or writing file

Monitoring / logs

- The service writes log lines to a monitoring log file. By default the log file is:

```
./monitoring/logs/sda-data-fetching.log
```

You can override the log path with the environment variable `MONITORING_LOG_PATH`.

Simulated network drive

- The path used for writing uploaded files is controlled by environment variable `NETWORK_DRIVE_PATH`.
- Default (if `NETWORK_DRIVE_PATH` not set): `./simulated_network_drive` inside the service working directory.
- When deployed on the real server, `NETWORK_DRIVE_PATH` should point to the mounted network drive location.
