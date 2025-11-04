# Data Fetching - Endpoint documentation

This document describes the active endpoints for the Data Fetching service.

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

---

## POST /extract-placeholders

Extract unique placeholders from a Word document (.doc or .docx). The service searches for placeholders in the format `${placeholder_name}` throughout the document, including body paragraphs, headers, and footers.

**Request**

- Method: POST
- Path: `/extract-placeholders`
- Content type: multipart/form-data
- Parameters:
  - `file` (required) — the uploaded Word document file. Only `.doc` and `.docx` extensions accepted.

**Response (200)**

- JSON object:
  - `placeholders`: List of unique placeholder names (without the `${}` wrapper), sorted alphabetically
  - `count`: Number of unique placeholders found
  - `message`: Status message describing the operation result

**Example Response:**
```json
{
  "placeholders": ["date", "name", "project"],
  "count": 3,
  "message": "Successfully extracted 3 unique placeholder(s) from 'template.docx'"
}
```

**Placeholder Format:**
- Placeholders must be in the format: `${placeholder_name}`
- Example: `${name}`, `${date}`, `${project}`
- The service extracts only the inner name (without `${}`)

**Search Locations:**
- Document body paragraphs
- Headers (all sections)
- Footers (all sections)

**Error responses**

- 415 Unsupported Media Type: file has an unsupported extension
- 400 Bad Request: uploaded file is empty
- 500 Internal Server Error: failure parsing the document or extracting placeholders

**Notes:**
- Only `.docx` files are fully supported. `.doc` files (old Word format) may have limited support.
- Placeholders are automatically deduplicated (returns unique values only)
- Placeholder names are sorted alphabetically in the response
