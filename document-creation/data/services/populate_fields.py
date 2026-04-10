from pydoc import doc
from fastapi import UploadFile
from fastapi import HTTPException
import re


from docx import Document  # Using python-docx as an alternative to Spire.Doc

#This is needed to handle temp files
import os
# Changing to use async writting to the file
import aiofiles.tempfile
import csv
import openpyxl
import xlrd
from xlutils.copy import copy

from log.monitoring import write_log

# In here we will populate the fields in the document
# using the Spire.Doc library and the data dictionary,
# then return the modified document

async def populate_fields(document_content: UploadFile, data: dict):
    """
    This function will take the document content and the data dictionary, then replace all the placeholders in the document with the corresponding values from the data dictionary.
    """
    contents = await document_content.read()
    write_log("INFO", f"Started to populate fields in document '{getattr(document_content, 'filename', 'unknown')}' with data '{data}'.")

    try:
        ext = os.path.splitext(document_content.filename)[1].lower() if getattr(document_content, 'filename', None) else '.docx'
        async with aiofiles.tempfile.NamedTemporaryFile(mode="wb", delete=False, suffix=ext) as f:
            await f.write(contents)
            tmp_path = f.name

        if ext == '.csv':
            _populate_csv(tmp_path, data)
        elif ext == '.xlsx':
            _populate_xlsx(tmp_path, data)
        elif ext == '.xls':
            _populate_xls(tmp_path, data)
        else:
            _populate_docx(tmp_path, data)

        print("Document fields populated and saved successfully.")
        write_log("INFO", "Document fields populated and saved successfully.")

        return {tmp_path}

    except Exception as e:
        if 'tmp_path' in locals() and os.path.exists(tmp_path):
            os.remove(tmp_path)
        write_log("ERROR", f"Failed to load/process document: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to load document: {str(e)}")


async def apply_replacement_rules(document_content: UploadFile, replacement_rules: list[dict]):
    contents = await document_content.read()
    write_log("INFO", f"Started applying replacement rules for document '{getattr(document_content, 'filename', 'unknown')}'.")

    try:
        ext = os.path.splitext(document_content.filename)[1].lower() if getattr(document_content, 'filename', None) else '.docx'
        if ext != '.docx':
            raise HTTPException(status_code=415, detail="Replacement rules are only supported for .docx files")

        async with aiofiles.tempfile.NamedTemporaryFile(mode="wb", delete=False, suffix=ext) as f:
            await f.write(contents)
            tmp_path = f.name

        _apply_docx_replacement_rules(tmp_path, replacement_rules)
        write_log("INFO", "Replacement rules applied successfully.")
        return {tmp_path}
    except HTTPException:
        if 'tmp_path' in locals() and os.path.exists(tmp_path):
            os.remove(tmp_path)
        raise
    except Exception as e:
        if 'tmp_path' in locals() and os.path.exists(tmp_path):
            os.remove(tmp_path)
        write_log("ERROR", f"Failed to apply replacement rules: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to apply replacement rules: {str(e)}")


def _replace_occurrence_in_paragraph(paragraph, target_text, replacement_text, occurrence):
    if not target_text or occurrence < 1:
        return False

    full_text = paragraph.text
    if not full_text or target_text not in full_text:
        return False

    count = 0
    search_start = 0
    match_start = -1
    while count < occurrence:
        idx = full_text.find(target_text, search_start)
        if idx == -1:
            return False
        count += 1
        if count == occurrence:
            match_start = idx
            break
        search_start = idx + len(target_text)

    if match_start == -1:
        return False

    runs = paragraph.runs
    if not runs:
        return False

    char_positions = []
    for run_idx, run in enumerate(runs):
        for char_idx in range(len(run.text)):
            char_positions.append((run_idx, char_idx))

    match_end = match_start + len(target_text)
    if match_end > len(char_positions):
        return False

    start_run_idx, start_char_idx = char_positions[match_start]
    end_run_idx, end_char_idx = char_positions[match_end - 1]

    if start_run_idx == end_run_idx:
        run = runs[start_run_idx]
        run.text = run.text[:start_char_idx] + replacement_text + run.text[end_char_idx + 1:]
        return True

    first_run = runs[start_run_idx]
    text_before = first_run.text[:start_char_idx]
    first_run.text = text_before + replacement_text

    for mid_idx in range(start_run_idx + 1, end_run_idx):
        runs[mid_idx].text = ""

    last_run = runs[end_run_idx]
    text_after = last_run.text[end_char_idx + 1:]
    last_run.text = text_after
    return True


def _iter_table_paragraphs(table):
    for row in table.rows:
        for cell in row.cells:
            for paragraph in cell.paragraphs:
                yield paragraph
            for nested in cell.tables:
                yield from _iter_table_paragraphs(nested)


def _iter_container_paragraphs(container):
    for paragraph in getattr(container, 'paragraphs', []):
        yield paragraph
    for table in getattr(container, 'tables', []):
        yield from _iter_table_paragraphs(table)


def _iter_document_paragraphs(doc):
    yield from _iter_container_paragraphs(doc)
    for section in doc.sections:
        yield from _iter_container_paragraphs(section.header)
        yield from _iter_container_paragraphs(section.footer)


def _replace_nth_in_paragraphs(paragraphs, target_text, replacement_text, occurrence):
    remaining = occurrence
    for paragraph in paragraphs:
        paragraph_text = paragraph.text or ""
        occurrences_in_paragraph = paragraph_text.count(target_text)
        if occurrences_in_paragraph == 0:
            continue

        if remaining > occurrences_in_paragraph:
            remaining -= occurrences_in_paragraph
            continue

        return _replace_occurrence_in_paragraph(paragraph, target_text, replacement_text, remaining)

    return False


def _apply_docx_replacement_rules(tmp_path, replacement_rules):
    doc = Document(tmp_path)

    for rule in replacement_rules:
        target_text = str(rule.get("from", ""))
        replacement_text = str(rule.get("to", ""))
        occurrence = int(rule.get("occurrence", 1))
        if not target_text or occurrence < 1:
            continue

        replaced = _replace_nth_in_paragraphs(
            _iter_document_paragraphs(doc),
            target_text,
            replacement_text,
            occurrence,
        )

        write_log(
            "INFO",
            f"Replacement rule {'applied' if replaced else 'not applied'}: from='{target_text}', to='{replacement_text}', occurrence={occurrence}"
        )

    doc.save(tmp_path)

def _populate_csv(tmp_path, data):
    write_log("INFO", "Processing as CSV.")
    with open(tmp_path, 'r', newline='', encoding='utf-8') as f:
        reader = csv.reader(f)
        rows = list(reader)
        
    for i in range(len(rows)):
        for j in range(len(rows[i])):
            if isinstance(rows[i][j], str):
                new_val = rows[i][j]
                for placeholder, value in data.items():
                    p_code = f"${{{placeholder}}}"
                    if p_code in new_val:
                        new_val = new_val.replace(p_code, str(value))
                rows[i][j] = new_val
                
    with open(tmp_path, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerows(rows)

def _populate_xlsx(tmp_path, data):
    write_log("INFO", "Processing as XLSX.")
    wb = openpyxl.load_workbook(tmp_path)
    for sheet in wb.worksheets:
        for row in sheet.iter_rows():
            for cell in row:
                if cell.value and isinstance(cell.value, str):
                    new_val = cell.value
                    changed = False
                    for placeholder, value in data.items():
                        p_code = f"${{{placeholder}}}"
                        if p_code in new_val:
                            new_val = new_val.replace(p_code, str(value))
                            changed = True
                    if changed:
                        cell.value = new_val
    wb.save(tmp_path)

def _populate_xls(tmp_path, data):
    write_log("INFO", "Processing as XLS.")
    try:
        rb = xlrd.open_workbook(tmp_path, formatting_info=True)
    except NotImplementedError:
        rb = xlrd.open_workbook(tmp_path)
    wb = copy(rb)
    for sheet_idx in range(rb.nsheets):
        rsheet = rb.sheet_by_index(sheet_idx)
        wsheet = wb.get_sheet(sheet_idx)
        for row_idx in range(rsheet.nrows):
            for col_idx in range(rsheet.ncols):
                cell_val = rsheet.cell_value(row_idx, col_idx)
                if isinstance(cell_val, str):
                    new_val = cell_val
                    changed = False
                    for placeholder, value in data.items():
                        p_code = f"${{{placeholder}}}"
                        if p_code in new_val:
                            new_val = new_val.replace(p_code, str(value))
                            changed = True
                    if changed:
                        wsheet.write(row_idx, col_idx, new_val)
    wb.save(tmp_path)

def _populate_docx(tmp_path, data):
    def replace_placeholders_in_container(container, placeholder_code, value):
        for paragraph in getattr(container, 'paragraphs', []):
            _replace_keep_formatting(paragraph, placeholder_code, value)
        for table in getattr(container, 'tables', []):
            _scan_table(table, placeholder_code, value)

    doc = Document(tmp_path)
    print("Document loaded successfully.")
    write_log("INFO", "Document loaded successfully.")

    for placeholder, value in data.items():
        placeholder_code = f"${{{placeholder}}}"
        value = str(value)
        print(f"Searching to replace placeholder '{placeholder_code}' with value '{value}'")
        write_log("INFO", f"Searching to replace placeholder '{placeholder_code}' with value '{value}'")

        # Body
        replace_placeholders_in_container(doc, placeholder_code, value)

        # Headers and footers for each section
        for section in doc.sections:
            replace_placeholders_in_container(section.header, placeholder_code, value)
            replace_placeholders_in_container(section.footer, placeholder_code, value)

    doc.save(tmp_path)


def _replace_keep_formatting(paragraph, placeholder_code, value):
    """
    Replace placeholder in paragraph while attempting to keep formatting.
    
    This function handles the case where Word splits placeholders across multiple runs.
    For example, "${Year}" might be split as: "$" + "{Ye" + "ar}"
    """
    # Check if this placeholder exists in the paragraph
    if placeholder_code not in paragraph.text:
        return
    
    print(f"Found placeholder '{placeholder_code}' in paragraph text: '{paragraph.text}'")
    
    runs = paragraph.runs
    if not runs:
        return
    
    # First, try simple replacement if placeholder is entirely within one run
    for run in runs:
        if placeholder_code in run.text:
            print(f"Simple replacement in run: '{run.text}'")
            run.text = run.text.replace(placeholder_code, value)
            return
    
    # If we get here, the placeholder is split across multiple runs
    # We need to find and replace it carefully
    
    # Build the full text and track character positions to runs
    char_positions = []  # List of (run_index, char_index_in_run)
    for run_idx, run in enumerate(runs):
        for char_idx in range(len(run.text)):
            char_positions.append((run_idx, char_idx))
    
    full_text = paragraph.text
    
    # Find where the placeholder starts in the full text
    placeholder_start = full_text.find(placeholder_code)
    if placeholder_start == -1:
        return
    
    placeholder_end = placeholder_start + len(placeholder_code)
    
    # Safety check
    if placeholder_end > len(char_positions):
        print(f"Warning: Placeholder extends beyond tracked positions")
        return
    
    # Get the run info for start and end of placeholder
    start_run_idx, start_char_idx = char_positions[placeholder_start]
    end_run_idx, end_char_idx = char_positions[placeholder_end - 1]
    
    print(f"Placeholder spans runs {start_run_idx} to {end_run_idx}")
    
    # Now we need to:
    # 1. In the first run: keep text before placeholder, add the value
    # 2. In middle runs: clear them entirely
    # 3. In the last run: keep text after placeholder
    
    if start_run_idx == end_run_idx:
        # Placeholder is in a single run (but we already checked this above)
        run = runs[start_run_idx]
        run.text = run.text[:start_char_idx] + value + run.text[end_char_idx + 1:]
    else:
        # Placeholder spans multiple runs
        
        # Handle the first run - keep text before placeholder start, add value
        first_run = runs[start_run_idx]
        text_before = first_run.text[:start_char_idx]
        first_run.text = text_before + value
        print(f"First run ({start_run_idx}): '{text_before}' + value = '{first_run.text}'")
        
        # Handle middle runs - clear them completely
        for mid_idx in range(start_run_idx + 1, end_run_idx):
            print(f"Clearing middle run ({mid_idx}): '{runs[mid_idx].text}'")
            runs[mid_idx].text = ""
        
        # Handle the last run - keep text after placeholder end
        # Also remove leading space if the text_after starts with a space
        # This fixes issues like "2026-01- 27" becoming "2026-01-27"
        last_run = runs[end_run_idx]
        text_after = last_run.text[end_char_idx + 1:]
        
        # Check if we should remove leading space from text_after
        # Only do this if text_before ends with a separator (like "-") and text_after starts with space
        if text_after.startswith(" ") and text_before and text_before[-1] in "-/.:":
            text_after = text_after.lstrip(" ")
            print(f"Removed leading space from text_after")
        
        last_run.text = text_after
        print(f"Last run ({end_run_idx}): keeping after = '{text_after}'")


def _scan_table(table, placeholder_code, value):
    for row in table.rows:
        for cell in row.cells:
            # Instead of replacing the whole cell text we will do it per run to preserve formatting
            for paragraph in cell.paragraphs:
                if placeholder_code in paragraph.text:
                    _replace_keep_formatting(paragraph, placeholder_code, value)
                    print(f"Table Cell: Replacing placeholder '{placeholder_code}' with value '{value}'")
