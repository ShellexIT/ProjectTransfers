
## Endpoints
---
### POST /create-document

Creates a new document based on a template and placeholder values.

  
**Request Fields:**

| Field         | Type         | Required | Description                                                               |
| ------------- | ------------ | -------- | ------------------------------------------------------------------------- |
| document_name | string       | Yes      | Name of the document to create                                            |
| file          | file (.docx) | Yes      | The template file to use as the base for the document                     |
| data          | string       | Yes      | JSON string containing placeholder key-value pairs to replace in the docx |

**Request Example (multipart/form-data):**

```
document_name: "My Document"
template: (file upload) template.docx
placeholders: '{"name": "John Doe", "date": "2025-10-09"}
```

**Response Fields:**

| Field | Type | Description                  |
| ----- | ---- | ---------------------------- |
| file  | file | The generated .docx document |

**Response Example:**

- Returns the generated `.docx` file in the response body:
```
Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document  
Content-Disposition: attachment; filename="My Document.docx"
```
---

**Notes:**
- The `data` field must be a valid JSON string.
- The response is a binary `.docx` file; the client should handle it as a download.
- Authentication or other headers may be required depending on the service setup.
---
### GET /hello
Returns a greeting message. Can be used to just verify connection.

**Request Fields:**

- None

**Response Fields:**

| Field   | Type   | Description          |
|---------|--------|--------------------|
| Hello   | string | Greeting message    |

**Response Example:**

```json
{
  "Hello": "World"
}