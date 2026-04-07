import tempfile
import os
import pytest
from fastapi.testclient import TestClient
from docx import Document
from unittest.mock import patch, MagicMock
from io import BytesIO
from app import app


def _build_docx_bytes(paragraphs=None, header_text=None, footer_text=None):
    """Create an in-memory .docx file and return bytes."""
    paragraphs = paragraphs or []
    with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
        tmp_path = tmp.name

    try:
        doc = Document()
        for p in paragraphs:
            doc.add_paragraph(p)

        if header_text or footer_text:
            section = doc.sections[0]
            if header_text:
                header = section.header
                header.paragraphs[0].text = header_text
            if footer_text:
                footer = section.footer
                footer.paragraphs[0].text = footer_text

        doc.save(tmp_path)

        with open(tmp_path, "rb") as f:
            data = f.read()

        return data
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass


class TestProcessPlaceholders:
    """Test the process_placeholders function"""

    def test_process_placeholders_with_single_placeholder(self):
        """Should convert ${key} to proper TipTap span"""
        from routers.convert_docx import process_placeholders

        html = "<p>Hello ${name}</p>"
        result = process_placeholders(html)

        assert 'data-type="placeholder"' in result
        assert 'data-key="name"' in result
        assert 'data-label="name"' in result
        assert 'data-field-type="text"' in result
        assert 'data-required="true"' in result
        assert '${name}' in result

    def test_process_placeholders_with_multiple_placeholders(self):
        """Should convert multiple ${key} patterns"""
        from routers.convert_docx import process_placeholders

        html = "<p>${first} ${last} ${email}</p>"
        result = process_placeholders(html)

        assert 'data-key="first"' in result
        assert 'data-key="last"' in result
        assert 'data-key="email"' in result

    def test_process_placeholders_with_empty_string(self):
        """Should handle empty string"""
        from routers.convert_docx import process_placeholders

        result = process_placeholders("")
        assert result == ""

    def test_process_placeholders_with_none(self):
        """Should handle None input"""
        from routers.convert_docx import process_placeholders

        result = process_placeholders(None)
        assert result == ""

    def test_process_placeholders_without_placeholders(self):
        """Should return unchanged HTML if no placeholders"""
        from routers.convert_docx import process_placeholders

        html = "<p>No placeholders here</p>"
        result = process_placeholders(html)
        assert result == html

    def test_process_placeholders_preserves_html_structure(self):
        """Should preserve HTML structure while replacing placeholders"""
        from routers.convert_docx import process_placeholders

        html = "<h1>Title ${heading}</h1><p>Paragraph ${body}</p>"
        result = process_placeholders(html)

        assert "<h1>" in result
        assert "</h1>" in result
        assert "<p>" in result
        assert "</p>" in result
        assert 'data-key="heading"' in result
        assert 'data-key="body"' in result


class TestConvertPartToHtml:
    """Test the convert_part_to_html function"""

    @pytest.mark.asyncio
    async def test_convert_header_with_content(self):
        """Should extract and convert header content"""
        from routers.convert_docx import convert_part_to_html

        doc_bytes = _build_docx_bytes(
            paragraphs=["Body content"],
            header_text="Header content"
        )

        with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
            tmp.write(doc_bytes)
            tmp_path = tmp.name

        try:
            result = await convert_part_to_html(tmp_path, "header")
            assert "Header content" in result
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    @pytest.mark.asyncio
    async def test_convert_footer_with_content(self):
        """Should extract and convert footer content"""
        from routers.convert_docx import convert_part_to_html

        doc_bytes = _build_docx_bytes(
            paragraphs=["Body content"],
            footer_text="Footer content"
        )

        with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
            tmp.write(doc_bytes)
            tmp_path = tmp.name

        try:
            result = await convert_part_to_html(tmp_path, "footer")
            assert "Footer content" in result
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    @pytest.mark.asyncio
    async def test_convert_part_with_no_sections(self):
        """Should return empty string if document has no sections"""
        from routers.convert_docx import convert_part_to_html

        # Create minimal docx
        doc_bytes = _build_docx_bytes(paragraphs=["Content"])

        with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
            tmp.write(doc_bytes)
            tmp_path = tmp.name

        try:
            # Mock Document to have no sections
            with patch('routers.convert_docx.docx.Document') as mock_doc:
                mock_instance = MagicMock()
                mock_instance.sections = []
                mock_doc.return_value = mock_instance

                result = await convert_part_to_html(tmp_path, "header")
                assert result == ""
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    @pytest.mark.asyncio
    async def test_convert_part_handles_exception(self):
        """Should return empty string on exception"""
        from routers.convert_docx import convert_part_to_html

        # Non-existent file should cause exception
        result = await convert_part_to_html("/nonexistent/path.docx", "header")
        assert result == ""

    @pytest.mark.asyncio
    async def test_convert_part_with_unknown_part_type_returns_empty(self):
        """Should return empty string for unsupported part type"""
        from routers.convert_docx import convert_part_to_html

        doc_bytes = _build_docx_bytes(paragraphs=["Body content"], header_text="Header content")

        with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
            tmp.write(doc_bytes)
            tmp_path = tmp.name

        try:
            result = await convert_part_to_html(tmp_path, "unknown")
            assert result == ""
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    @pytest.mark.asyncio
    async def test_convert_part_handles_image_conversion_exception(self):
        """Should gracefully handle image conversion failures and still return HTML"""
        from routers.convert_docx import convert_part_to_html

        doc_bytes = _build_docx_bytes(paragraphs=["Body content"], header_text="Header content")

        with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
            tmp.write(doc_bytes)
            tmp_path = tmp.name

        class BrokenContextManager:
            def __enter__(self):
                raise RuntimeError("image open failed")

            def __exit__(self, exc_type, exc_val, exc_tb):
                return False

        class BrokenImage:
            content_type = "image/png"

            def open(self):
                return BrokenContextManager()

        def fake_convert_to_html(*args, **kwargs):
            convert_image = kwargs["convert_image"]
            _ = convert_image(BrokenImage())

            class Result:
                value = "<p>Header content</p>"

            return Result()

        try:
            with patch("routers.convert_docx.mammoth.images.img_element", side_effect=lambda fn: fn):
                with patch("routers.convert_docx.mammoth.convert_to_html", side_effect=fake_convert_to_html):
                    result = await convert_part_to_html(tmp_path, "header")
                    assert "Header content" in result
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)


class TestConvertTemplateEndpoint:
    """Test the /convert-template endpoint"""

    def test_convert_template_happy_path(self):
        """Should successfully convert a valid docx file"""
        client = TestClient(app)

        doc_bytes = _build_docx_bytes(
            paragraphs=["Hello ${name}, welcome!"],
            header_text="Header ${company}",
            footer_text="Footer ${year}"
        )

        files = {
            "file": ("template.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
        }

        response = client.post("/convert-template", files=files)

        assert response.status_code == 200
        data = response.json()

        assert "body_html" in data
        assert "header_html" in data
        assert "footer_html" in data
        assert "placeholders" in data
        assert "message" in data

        assert "name" in data["body_html"]
        assert "company" in data["header_html"]
        assert "year" in data["footer_html"]
        assert set(data["placeholders"]) == {"name", "company", "year"}

    def test_convert_template_with_placeholders_in_body(self):
        """Should extract placeholders from body content"""
        client = TestClient(app)

        doc_bytes = _build_docx_bytes(
            paragraphs=["Dear ${first_name} ${last_name}"]
        )

        files = {
            "file": ("test.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
        }

        response = client.post("/convert-template", files=files)

        assert response.status_code == 200
        data = response.json()

        # Check body has placeholder spans
        assert 'data-key="first_name"' in data["body_html"]
        assert 'data-key="last_name"' in data["body_html"]
        assert "first_name" in data["placeholders"]
        assert "last_name" in data["placeholders"]

    def test_convert_template_without_header_footer(self):
        """Should handle documents without headers/footers"""
        client = TestClient(app)

        doc_bytes = _build_docx_bytes(paragraphs=["Simple content"])

        files = {
            "file": ("simple.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
        }

        response = client.post("/convert-template", files=files)

        assert response.status_code == 200
        data = response.json()

        # Headers and footers should be empty or minimal
        assert data["body_html"]
        assert data["message"] == "Template imported successfully"

    def test_convert_template_rejects_non_docx(self):
        """Should reject files that are not .docx"""
        client = TestClient(app)

        files = {
            "file": ("test.txt", b"some text", "text/plain")
        }

        response = client.post("/convert-template", files=files)

        assert response.status_code == 400
        data = response.json()
        assert "Only .docx files are supported" in data["error"]

    def test_convert_template_rejects_doc_extension(self):
        """Should reject .doc files"""
        client = TestClient(app)

        files = {
            "file": ("test.doc", b"some content", "application/msword")
        }

        response = client.post("/convert-template", files=files)

        assert response.status_code == 400

    def test_convert_template_with_empty_content(self):
        """Should handle empty document"""
        client = TestClient(app)

        doc_bytes = _build_docx_bytes(paragraphs=[])

        files = {
            "file": ("empty.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
        }

        response = client.post("/convert-template", files=files)

        # Should still succeed with empty content
        assert response.status_code == 200
        data = response.json()
        assert "body_html" in data

    def test_convert_template_with_complex_formatting(self):
        """Should preserve formatting through conversion"""
        client = TestClient(app)

        # Create document with some structure
        with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
            tmp_path = tmp.name

        try:
            doc = Document()
            doc.add_heading("Title ${heading}", level=1)
            doc.add_paragraph("Body ${body}")
            doc.add_paragraph("Another ${para}")
            doc.save(tmp_path)

            with open(tmp_path, "rb") as f:
                doc_bytes = f.read()

            files = {
                "file": ("structured.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
            }

            response = client.post("/convert-template", files=files)

            assert response.status_code == 200
            data = response.json()

            # Should have all placeholders
            assert "heading" in data["placeholders"]
            assert "body" in data["placeholders"]
            assert "para" in data["placeholders"]

            # Should preserve heading structure (mammoth converts to h1)
            body_html = data["body_html"]
            assert "h1" in body_html.lower() or "heading" in body_html.lower()
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def test_convert_template_handles_corrupt_file(self):
        """Should return 500 for corrupt/invalid docx file"""
        client = TestClient(app)

        files = {
            "file": ("corrupt.docx", b"not a valid docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
        }

        response = client.post("/convert-template", files=files)

        assert response.status_code == 500
        data = response.json()
        assert "Conversion failed" in data["error"]

    def test_convert_template_cleans_up_temp_files(self):
        """Should clean up temporary files even on error"""
        client = TestClient(app)

        # Track temp directory before request
        tmp_dir = tempfile.gettempdir()
        existing_files = set(os.listdir(tmp_dir))

        doc_bytes = _build_docx_bytes(paragraphs=["Content"])

        files = {
            "file": ("test.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
        }

        response = client.post("/convert-template", files=files)

        # Check that no new upload-*.docx files remain
        current_files = set(os.listdir(tmp_dir))
        new_files = [f for f in (current_files - existing_files) if f.startswith("upload-")]

        assert len(new_files) == 0, f"Temporary files not cleaned up: {new_files}"

    def test_convert_template_handles_body_image_conversion_exception(self):
        """Should still return success when image conversion callback fails"""
        client = TestClient(app)

        doc_bytes = _build_docx_bytes(
            paragraphs=["Hello ${name}"],
            header_text="Header",
            footer_text="Footer",
        )

        class BrokenContextManager:
            def __enter__(self):
                raise RuntimeError("image open failed")

            def __exit__(self, exc_type, exc_val, exc_tb):
                return False

        class BrokenImage:
            content_type = "image/png"

            def open(self):
                return BrokenContextManager()

        def fake_convert_to_html(*args, **kwargs):
            convert_image = kwargs["convert_image"]
            _ = convert_image(BrokenImage())

            class Result:
                value = "<p>Hello ${name}</p>"

            return Result()

        files = {
            "file": ("template.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
        }

        with patch("routers.convert_docx.mammoth.images.img_element", side_effect=lambda fn: fn):
            with patch("routers.convert_docx.mammoth.convert_to_html", side_effect=fake_convert_to_html):
                response = client.post("/convert-template", files=files)

        assert response.status_code == 200
        data = response.json()
        assert "body_html" in data
        assert "message" in data

    def test_convert_template_multiple_placeholders_same_content(self):
        """Should handle multiple instances of same placeholder"""
        client = TestClient(app)

        doc_bytes = _build_docx_bytes(
            paragraphs=["${name} is great. ${name} is awesome."]
        )

        files = {
            "file": ("duplicate.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
        }

        response = client.post("/convert-template", files=files)

        assert response.status_code == 200
        data = response.json()

        # Should only list unique placeholders
        assert data["placeholders"].count("name") == 1

        # But body HTML should have both replaced
        assert data["body_html"].count('data-key="name"') == 2

    def test_convert_template_preserves_special_characters(self):
        """Should handle special characters in content"""
        client = TestClient(app)

        doc_bytes = _build_docx_bytes(
            paragraphs=["Hello ${user_name} & ${company_name}!"]
        )

        files = {
            "file": ("special.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
        }

        response = client.post("/convert-template", files=files)

        assert response.status_code == 200
        data = response.json()

        # Ampersand might be encoded or preserved
        assert "user_name" in data["placeholders"]
        assert "company_name" in data["placeholders"]
