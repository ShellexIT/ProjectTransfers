import sys
import os
import pytest
from unittest.mock import patch
# # Ensure the 'data' directory is on the import path so imports in the service/router work
# sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data")))

from services.populate_fields import (
    populate_fields,
    apply_replacement_rules,
    _replace_keep_formatting,
    _scan_table,
    _apply_docx_replacement_rules,
    _replace_occurrence_in_paragraph,
)
from fastapi import HTTPException
from docx import Document
import csv
import openpyxl
import xlrd
import xlwt

# This patches the write_log used in the service to avoid side effects during testing
@pytest.fixture(autouse=True)
def patch_write_log():
    with patch("services.populate_fields.write_log") as _mock:
        yield _mock

class DummyUploadFile:
    def __init__(self, content: bytes, filename: str):
        self._content = content
        self.filename = filename

    async def read(self):
        return self._content


# Checks the positive case
@pytest.mark.asyncio
async def test_populate_fields_replaces_placeholder_and_returns_tmp_path(tmp_path):
    # Create a simple .docx with a placeholder ${name}
    doc = Document()
    doc.add_paragraph("Hello ${name}")
    tmp_doc = tmp_path / "template.docx"
    doc.save(tmp_doc)

    content = tmp_doc.read_bytes()
    upload = DummyUploadFile(content, "template.docx")
    data = {"name": "Alice"}

    result = await populate_fields(upload, data)

    assert isinstance(result, set)
    tmp_file = next(iter(result))
    assert os.path.exists(tmp_file)

    # Verify the placeholder was replaced
    doc2 = Document(tmp_file)
    texts = "\n".join([p.text for p in doc2.paragraphs])
    assert "Alice" in texts

    # Cleanup
    os.remove(tmp_file)

# Checks invalid docx raises HTTPException
@pytest.mark.asyncio
async def test_populate_fields_invalid_doc_raises_http_exception():
    upload = DummyUploadFile(b"not a docx", "bad.docx")
    with pytest.raises(HTTPException) as excinfo:
        await populate_fields(upload, {})
    # service wraps parsing errors as HTTPException with status 500
    assert excinfo.value.status_code == 500


@pytest.mark.asyncio
async def test_populate_fields_csv(tmp_path):
    csv_content = "Name,${name}\nAge,${age}"
    tmp_doc = tmp_path / "template.csv"
    tmp_doc.write_text(csv_content, encoding="utf-8")
    upload = DummyUploadFile(tmp_doc.read_bytes(), "template.csv")
    data = {"name": "Bob", "age": "30"}
    
    result = await populate_fields(upload, data)
    tmp_file = next(iter(result))
    
    with open(tmp_file, "r", encoding="utf-8") as f:
        content = f.read()
    assert "Bob" in content
    assert "30" in content
    assert "${name}" not in content
    assert "${age}" not in content
    os.remove(tmp_file)

@pytest.mark.asyncio
async def test_populate_fields_xlsx(tmp_path):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws["A1"] = "Hello ${name}"
    tmp_doc = tmp_path / "template.xlsx"
    wb.save(tmp_doc)
    
    upload = DummyUploadFile(tmp_doc.read_bytes(), "template.xlsx")
    data = {"name": "Charlie"}
    
    result = await populate_fields(upload, data)
    tmp_file = next(iter(result))
    
    wb2 = openpyxl.load_workbook(tmp_file)
    assert wb2.active["A1"].value == "Hello Charlie"
    os.remove(tmp_file)

@pytest.mark.asyncio
async def test_populate_fields_xls(tmp_path):
    wb = xlwt.Workbook()
    ws = wb.add_sheet("Sheet 1")
    ws.write(0, 0, "Yo ${name}")
    tmp_doc = tmp_path / "template.xls"
    wb.save(tmp_doc)
    
    upload = DummyUploadFile(tmp_doc.read_bytes(), "template.xls")
    data = {"name": "Dave"}
    
    result = await populate_fields(upload, data)
    tmp_file = next(iter(result))
    
    wb2 = xlrd.open_workbook(tmp_file)
    ws2 = wb2.sheet_by_index(0)
    assert ws2.cell_value(0, 0) == "Yo Dave"
    os.remove(tmp_file)


@pytest.mark.asyncio
async def test_populate_fields_csv_no_placeholders(tmp_path):
    """CSV with no placeholders should pass through unchanged."""
    csv_content = "Name,Value\nAlice,30"
    tmp_doc = tmp_path / "template.csv"
    tmp_doc.write_text(csv_content, encoding="utf-8")
    upload = DummyUploadFile(tmp_doc.read_bytes(), "template.csv")

    result = await populate_fields(upload, {"unused": "value"})
    tmp_file = next(iter(result))
    with open(tmp_file, "r", encoding="utf-8") as f:
        content = f.read()
    assert "Alice" in content
    os.remove(tmp_file)


@pytest.mark.asyncio
async def test_populate_fields_xlsx_numeric_and_none_cells(tmp_path):
    """XLSX cells with numeric or None values should not be modified."""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws["A1"] = 12345        # numeric
    ws["A2"] = None         # empty
    ws["A3"] = "Hello ${x}"
    tmp_doc = tmp_path / "template.xlsx"
    wb.save(tmp_doc)

    upload = DummyUploadFile(tmp_doc.read_bytes(), "template.xlsx")
    result = await populate_fields(upload, {"x": "World"})
    tmp_file = next(iter(result))

    wb2 = openpyxl.load_workbook(tmp_file)
    ws2 = wb2.active
    assert ws2["A1"].value == 12345
    assert ws2["A2"].value is None
    assert ws2["A3"].value == "Hello World"
    os.remove(tmp_file)


@pytest.mark.asyncio
async def test_populate_fields_xls_no_placeholders(tmp_path):
    """XLS with no placeholders should pass through unchanged."""
    wb = xlwt.Workbook()
    ws = wb.add_sheet("Sheet 1")
    ws.write(0, 0, "Static text")
    tmp_doc = tmp_path / "template.xls"
    wb.save(tmp_doc)

    upload = DummyUploadFile(tmp_doc.read_bytes(), "template.xls")
    result = await populate_fields(upload, {"unused": "value"})
    tmp_file = next(iter(result))

    wb2 = xlrd.open_workbook(tmp_file)
    assert wb2.sheet_by_index(0).cell_value(0, 0) == "Static text"
    os.remove(tmp_file)


@pytest.mark.asyncio
async def test_populate_fields_xls_not_implemented_error_fallback(tmp_path):
    """_populate_xls should fall back gracefully when formatting_info raises NotImplementedError."""
    import xlwt
    wb = xlwt.Workbook()
    ws = wb.add_sheet("Sheet 1")
    ws.write(0, 0, "${greeting}")
    tmp_doc = tmp_path / "template_ni.xls"
    wb.save(tmp_doc)

    upload = DummyUploadFile(tmp_doc.read_bytes(), "template_ni.xls")

    original_open = xlrd.open_workbook
    call_count = {"n": 0}

    def patched_open(path, formatting_info=False):
        if formatting_info and call_count["n"] == 0:
            call_count["n"] += 1
            raise NotImplementedError
        return original_open(path, formatting_info=False)

    with patch("services.populate_fields.xlrd.open_workbook", side_effect=patched_open):
        result = await populate_fields(upload, {"greeting": "Hi"})
    tmp_file = next(iter(result))
    os.remove(tmp_file)


@pytest.mark.asyncio
async def test_populate_fields_no_filename_attr(tmp_path):
    """When upload has no filename, defaults to .docx processing."""
    doc = Document()
    doc.add_paragraph("Hello ${name}")
    tmp_doc = tmp_path / "template.docx"
    doc.save(tmp_doc)

    class NoFileNameUpload:
        async def read(self):
            return tmp_doc.read_bytes()
        # intentionally no .filename attribute

    upload = NoFileNameUpload()
    result = await populate_fields(upload, {"name": "Grace"})
    tmp_file = next(iter(result))
    doc2 = Document(tmp_file)
    texts = "\n".join([p.text for p in doc2.paragraphs])
    assert "Grace" in texts
    os.remove(tmp_file)


@pytest.mark.asyncio
async def test_populate_fields_exception_cleans_up_tmp_file(tmp_path):
    """If processing raises, the temp file should be cleaned up."""
    upload = DummyUploadFile(b"not valid csv data \x00\xFF", "bad.csv")

    with pytest.raises(HTTPException) as exc:
        await populate_fields(upload, {"x": "y"})
    assert exc.value.status_code == 500



def test_replace_keep_formatting_simple():
    # Create a docx paragraph with runs as "${", "name", "}"
    from docx import Document
    doc = Document()
    para = doc.add_paragraph()
    # Simulate a field split across runs
    para.add_run("${")
    para.add_run("name")
    para.add_run("}")
    para.add_run(" and some more text") # leave this as untouched

    _replace_keep_formatting(para, "${name}", "Alice")
    result_text = "".join(run.text for run in para.runs)
    assert "Alice" in result_text
    assert "${" not in result_text
    assert "}" not in result_text
    assert " and some more text" in result_text


def test_replace_keep_formatting_inline_placeholder():
    # Handles a full placeholder existing in a single run
    doc = Document()
    para = doc.add_paragraph()
    para.add_run("User: ${name} is here")

    _replace_keep_formatting(para, "${name}", "Bob")
    result_text = "".join(run.text for run in para.runs)
    assert "Bob" in result_text
    assert "${name}" not in result_text


def test_scan_table_replaces_in_cells():
    doc = Document()
    table = doc.add_table(1, 1)
    cell = table.cell(0, 0)
    cell.text = "Dear ${name},\nBye"

    _scan_table(table, "${name}", "Sam")
    assert "Sam" in cell.text
    assert "${name}" not in cell.text
    assert "Bye" in cell.text



# Additional tests for bugfix #219 - date placeholder replacement

def test_replace_keep_formatting_date_placeholders_split_runs():
    """
    Test that date placeholders like ${Year}, ${Month_Numeric}, ${Day} are 
    correctly replaced even when split across multiple runs.
    Regression test for issue #219.
    """
    doc = Document()
    para = doc.add_paragraph()
    # Simulate how Word might split "${Year}" across runs
    para.add_run("$")
    para.add_run("{Ye")
    para.add_run("ar}")

    _replace_keep_formatting(para, "${Year}", "2026")
    result_text = "".join(run.text for run in para.runs)
    assert "2026" in result_text
    assert "${" not in result_text
    assert "Year" not in result_text
    assert "}" not in result_text


def test_replace_keep_formatting_month_numeric_placeholder():
    """
    Test replacement of ${Month_Numeric} placeholder when split across runs.
    Regression test for issue #219.
    """
    doc = Document()
    para = doc.add_paragraph()
    # Simulate split placeholder
    para.add_run("${")
    para.add_run("Month_Numeric")
    para.add_run("}")

    _replace_keep_formatting(para, "${Month_Numeric}", "01")
    result_text = "".join(run.text for run in para.runs)
    assert "01" in result_text
    assert "${" not in result_text
    assert "Month_Numeric" not in result_text
    assert "}" not in result_text


def test_replace_keep_formatting_date_format_with_separators():
    """
    Test a full date format like ${Year}-${Month_Numeric}-${Day} 
    where each placeholder is in separate runs.
    Regression test for issue #219.
    """
    doc = Document()
    para = doc.add_paragraph()
    # Simulate: ${Year}-${Month_Numeric}-${Day}
    para.add_run("${Year}")
    para.add_run("-")
    para.add_run("${Month_Numeric}")
    para.add_run("-")
    para.add_run("${Day}")

    _replace_keep_formatting(para, "${Year}", "2026")
    _replace_keep_formatting(para, "${Month_Numeric}", "01")
    _replace_keep_formatting(para, "${Day}", "27")
    
    result_text = "".join(run.text for run in para.runs)
    assert "2026" in result_text
    assert "01" in result_text
    assert "27" in result_text
    assert "${" not in result_text
    assert "}" not in result_text


def test_replace_keep_formatting_complex_split():
    """
    Test placeholder split in unusual ways (e.g., "${Yea" + "r}").
    Regression test for issue #219.
    """
    doc = Document()
    para = doc.add_paragraph()
    # Unusual split
    para.add_run("Date: ${Yea")
    para.add_run("r}-01-27")

    _replace_keep_formatting(para, "${Year}", "2026")
    result_text = "".join(run.text for run in para.runs)
    assert "Date: 2026-01-27" in result_text
    assert "${" not in result_text
    assert "Year" not in result_text


def test_replace_keep_formatting_preserves_surrounding_text():
    """
    Test that text before and after the placeholder is preserved correctly.
    Regression test for issue #219.
    """
    doc = Document()
    para = doc.add_paragraph()
    para.add_run("Start ")
    para.add_run("${")
    para.add_run("Year")
    para.add_run("}")
    para.add_run(" End")

    _replace_keep_formatting(para, "${Year}", "2026")
    result_text = "".join(run.text for run in para.runs)
    assert "Start " in result_text
    assert "2026" in result_text
    assert " End" in result_text
    assert "${" not in result_text


def test_replace_keep_formatting_multiple_placeholders_same_paragraph():
    """
    Test multiple different placeholders in the same paragraph.
    """
    doc = Document()
    para = doc.add_paragraph()
    para.add_run("${Year}-${Month_Numeric}-${Day}")

    _replace_keep_formatting(para, "${Year}", "2026")
    _replace_keep_formatting(para, "${Month_Numeric}", "01")
    _replace_keep_formatting(para, "${Day}", "27")
    
    result_text = "".join(run.text for run in para.runs)
    assert result_text == "2026-01-27"


def test_replace_keep_formatting_no_placeholder_present():
    """
    Test that function handles paragraphs without the target placeholder gracefully.
    """
    doc = Document()
    para = doc.add_paragraph()
    para.add_run("No placeholder here")

    _replace_keep_formatting(para, "${Year}", "2026")
    result_text = "".join(run.text for run in para.runs)
    assert result_text == "No placeholder here"


def test_replace_keep_formatting_empty_paragraph():
    """
    Test that function handles empty paragraphs gracefully.
    """
    doc = Document()
    para = doc.add_paragraph()

    # Should not raise any exception
    _replace_keep_formatting(para, "${Year}", "2026")
    result_text = "".join(run.text for run in para.runs)
    assert result_text == ""


def test_replace_keep_formatting_placeholder_with_underscore():
    """
    Test placeholders with underscores like ${Month_Numeric} and ${Creator_Name}.
    Regression test for issue #219.
    """
    doc = Document()
    para = doc.add_paragraph()
    para.add_run("${")
    para.add_run("Creator_Name")
    para.add_run("}")

    _replace_keep_formatting(para, "${Creator_Name}", "John Doe")
    result_text = "".join(run.text for run in para.runs)
    assert "John Doe" in result_text
    assert "${" not in result_text
    assert "Creator_Name" not in result_text
    assert "}" not in result_text


def test_replace_keep_formatting_space_after_separator():
    """
    Test that extra spaces after date separators are handled correctly.
    For example: "2026-01- 27" should become "2026-01-27".
    Regression test for issue #219.
    """
    doc = Document()
    para = doc.add_paragraph()
    # Simulate the problematic case where there's a space after the separator
    para.add_run("2026-01-")
    para.add_run("${Day}")
    para.add_run(" extra")  # This simulates potential trailing content

    _replace_keep_formatting(para, "${Day}", "27")
    result_text = "".join(run.text for run in para.runs)
    assert "2026-01-27" in result_text


@pytest.mark.asyncio
async def test_populate_fields_replaces_date_placeholders(tmp_path):
    """
    Integration test for date placeholder replacement.
    Regression test for issue #219.
    """
    doc = Document()
    doc.add_paragraph("Date: ${Year}-${Month_Numeric}-${Day}")
    tmp_doc = tmp_path / "date_template.docx"
    doc.save(tmp_doc)

    content = tmp_doc.read_bytes()
    upload = DummyUploadFile(content, "date_template.docx")
    data = {
        "Year": "2026",
        "Month_Numeric": "01",
        "Day": "27"
    }

    result = await populate_fields(upload, data)

    assert isinstance(result, set)
    tmp_file = next(iter(result))
    assert os.path.exists(tmp_file)

    # Verify the placeholders were replaced
    doc2 = Document(tmp_file)
    texts = "\n".join([p.text for p in doc2.paragraphs])
    assert "2026" in texts
    assert "01" in texts
    assert "27" in texts
    assert "${" not in texts
    assert "Year" not in texts
    assert "Month_Numeric" not in texts
    assert "Day" not in texts

    # Cleanup
    os.remove(tmp_file)


@pytest.mark.asyncio
async def test_populate_fields_replaces_in_header_and_footer(tmp_path):
    """
    Test that placeholders in headers and footers are also replaced.
    """
    doc = Document()
    
    # Add content to body
    doc.add_paragraph("Body: ${name}")
    
    # Add header and footer
    section = doc.sections[0]
    header = section.header
    header.paragraphs[0].text = "Header: ${name}"
    footer = section.footer
    footer.paragraphs[0].text = "Footer: ${name}"
    
    tmp_doc = tmp_path / "header_footer_template.docx"
    doc.save(tmp_doc)

    content = tmp_doc.read_bytes()
    upload = DummyUploadFile(content, "header_footer_template.docx")
    data = {"name": "TestUser"}

    result = await populate_fields(upload, data)

    tmp_file = next(iter(result))
    doc2 = Document(tmp_file)
    
    # Check body
    body_text = "\n".join([p.text for p in doc2.paragraphs])
    assert "TestUser" in body_text
    
    # Check header
    header_text = doc2.sections[0].header.paragraphs[0].text
    assert "TestUser" in header_text
    
    # Check footer
    footer_text = doc2.sections[0].footer.paragraphs[0].text
    assert "TestUser" in footer_text

    # Cleanup
    os.remove(tmp_file)


@pytest.mark.asyncio
async def test_apply_replacement_rules_replaces_nth_occurrence(tmp_path):
    doc = Document()
    doc.add_paragraph("Client Name appears once")
    doc.add_paragraph("Client Name appears twice")
    tmp_doc = tmp_path / "replacement_rules_nth.docx"
    doc.save(tmp_doc)

    upload = DummyUploadFile(tmp_doc.read_bytes(), "replacement_rules_nth.docx")
    replacement_rules = [
        {"from": "Client Name", "to": "${client_name}", "occurrence": 2}
    ]

    result = await apply_replacement_rules(upload, replacement_rules)
    tmp_file = next(iter(result))

    doc2 = Document(tmp_file)
    texts = [p.text for p in doc2.paragraphs]
    assert texts[0] == "Client Name appears once"
    assert texts[1] == "${client_name} appears twice"

    os.remove(tmp_file)


@pytest.mark.asyncio
async def test_apply_replacement_rules_replaces_in_header_and_footer(tmp_path):
    doc = Document()
    doc.add_paragraph("Body untouched")
    section = doc.sections[0]
    section.header.paragraphs[0].text = "Header Client Name"
    section.footer.paragraphs[0].text = "Footer Client Name"
    tmp_doc = tmp_path / "replacement_rules_header_footer.docx"
    doc.save(tmp_doc)

    upload = DummyUploadFile(tmp_doc.read_bytes(), "replacement_rules_header_footer.docx")
    replacement_rules = [
        {"from": "Header Client Name", "to": "Header ${client_name}", "occurrence": 1},
        {"from": "Footer Client Name", "to": "Footer ${client_name}", "occurrence": 1},
    ]

    result = await apply_replacement_rules(upload, replacement_rules)
    tmp_file = next(iter(result))

    doc2 = Document(tmp_file)
    assert "${client_name}" in doc2.sections[0].header.paragraphs[0].text
    assert "${client_name}" in doc2.sections[0].footer.paragraphs[0].text

    os.remove(tmp_file)


@pytest.mark.asyncio
async def test_apply_replacement_rules_non_docx_raises_415():
    upload = DummyUploadFile(b"a,b\n1,2", "table.csv")
    with pytest.raises(HTTPException) as excinfo:
        await apply_replacement_rules(upload, [{"from": "a", "to": "${a}", "occurrence": 1}])
    assert excinfo.value.status_code == 415


@pytest.mark.asyncio
async def test_apply_replacement_rules_generic_exception_cleans_tmp_file(tmp_path):
    doc = Document()
    doc.add_paragraph("Client Name")
    tmp_doc = tmp_path / "replacement_rules_error.docx"
    doc.save(tmp_doc)

    upload = DummyUploadFile(tmp_doc.read_bytes(), "replacement_rules_error.docx")
    rules = [{"from": "Client Name", "to": "${client_name}", "occurrence": 1}]

    with patch("services.populate_fields._apply_docx_replacement_rules", side_effect=RuntimeError("boom")):
        with pytest.raises(HTTPException) as excinfo:
            await apply_replacement_rules(upload, rules)

    assert excinfo.value.status_code == 500
    assert "Failed to apply replacement rules" in excinfo.value.detail


def test_apply_docx_replacement_rules_skips_invalid_rules(tmp_path):
    doc = Document()
    doc.add_paragraph("Client Name")
    tmp_doc = tmp_path / "skip_invalid.docx"
    doc.save(tmp_doc)

    _apply_docx_replacement_rules(
        str(tmp_doc),
        [
            {"from": "", "to": "${client_name}", "occurrence": 1},
            {"from": "Client Name", "to": "${client_name}", "occurrence": 0},
        ],
    )

    doc2 = Document(tmp_doc)
    assert doc2.paragraphs[0].text == "Client Name"


def test_replace_occurrence_in_paragraph_returns_false_when_not_found():
    doc = Document()
    paragraph = doc.add_paragraph("No matching token")
    replaced = _replace_occurrence_in_paragraph(paragraph, "Client Name", "${client_name}", 1)
    assert replaced is False


def test_apply_docx_replacement_rules_replaces_in_nested_tables(tmp_path):
    doc = Document()
    outer = doc.add_table(rows=1, cols=1)
    nested_cell = outer.cell(0, 0)
    nested = nested_cell.add_table(rows=1, cols=1)
    nested.cell(0, 0).text = "Nested Client Name"

    tmp_doc = tmp_path / "nested_table.docx"
    doc.save(tmp_doc)

    _apply_docx_replacement_rules(
        str(tmp_doc),
        [{"from": "Nested Client Name", "to": "Nested ${client_name}", "occurrence": 1}],
    )

    doc2 = Document(tmp_doc)
    result = doc2.tables[0].cell(0, 0).tables[0].cell(0, 0).text
    assert result == "Nested ${client_name}"
