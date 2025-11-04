from pydoc import doc
from fastapi import UploadFile
from fastapi import HTTPException
import re


from docx import Document  # Using python-docx as an alternative to Spire.Doc

#This is needed to handle temp files
import os
# Changing to use async writting to the file
import aiofiles.tempfile

from log.monitoring import write_log

# In here we will populate the fields in the document
# using the Spire.Doc library and the data dictionary,
# then return the modified document

async def populate_fields(document_content: UploadFile, data: dict):
    """
    This function will take the document content and the data dictionary, then replace all the placeholders in the document with the corresponding values from the data dictionary.
    """
    def _replace_keep_formatting(paragraph, placeholder_code, value):
        # Ignore the runs for now, replace in the whole paragraph text
        for match in re.findall(r'\$\{([^}]+)\}', paragraph.text):
            if f"${{{match.strip()}}}" == placeholder_code:
                # Now in here we will replace the placeholder while keeping the formatting
                inline = paragraph.runs
                # Loop through each run
                for i in range(len(inline)):
                    # Small workaround to replace text in runs, I will just replace the "${" as that always keeps as run itself
                    # The run keeps being like: ${, placeholder, }
                    print(f"Run text before replacement: '{inline[i].text}'")
                    if(inline[i].text == "${"):
                        inline[i].text = ""
                    elif(inline[i].text == "}" or inline[i].text == "} "): # Handle case with space after }
                        inline[i].text = ""
                    elif(inline[i].text == placeholder_code.strip("${}")):
                        inline[i].text = value

                    # Also if the run contains the whole placeholder
                    elif(placeholder_code in inline[i].text):
                        inline[i].text = inline[i].text.replace(placeholder_code, value)

    def _scan_table(table, placeholder_code, value):
        for row in table.rows:
            for cell in row.cells:
                # Instead of replacing the whole cell text we will do it per run to preserve formatting
                for paragraph in cell.paragraphs:
                    for match in re.findall(r'\$\{([^}]+)\}', paragraph.text):
                        if f"${{{match.strip()}}}" == placeholder_code:
                            _replace_keep_formatting(paragraph, placeholder_code, value)
                            print(f"Table Cell: Replacing placeholder '{placeholder_code}' with value '{value}'")

    contents = await document_content.read()

    write_log("INFO", f"Started to populate fields in document '{document_content.filename}' with data '{data}'.")

    try:
        # Create a temporary file to hold the uploaded content
        # with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
        async with aiofiles.tempfile.NamedTemporaryFile(mode="wb", delete=False) as f:
            await f.write(contents) # Write the uploaded content to the temp file (async)
            tmp_path = f.name  # Assign the temp file path after writing

        # Ensure the file is closed before loading with Document
        doc = Document(tmp_path)

        print("Document loaded successfully.")
        write_log("INFO", f"Document loaded successfully.")

        # Print the document text for debugging
        # print("Document text:", doc.paragraphs) 
        # write_log("INFO", f"Document text: {doc.paragraphs}")

        # # Iterate through all the key-value pairs in the data dictionary
        for placeholder, value in data.items():
            # Replace placeholders in the document
            placeholder_code = f"${{{placeholder}}}"
            # make sure value is a string (Otherwise replace sends an error)
            value = str(value)
            print(f"Searching to replace placeholder '{placeholder_code}' with value '{value}'")
            write_log("INFO", f"Searching to replace placeholder '{placeholder_code}' with value '{value}'")

            # This is for the body text
            for paragraph in doc.paragraphs:
                _replace_keep_formatting(paragraph, placeholder_code, value)
            
            # Scan tables in the body
            for table in doc.tables:
                _scan_table(table, placeholder_code, value)

            # This is for headers and footers
            for section in doc.sections:
                header = section.header
                for paragraph in header.paragraphs:
                    _replace_keep_formatting(paragraph, placeholder_code, value)

                footer = section.footer
                for paragraph in footer.paragraphs:
                    _replace_keep_formatting(paragraph, placeholder_code, value)
                
                # Scan tables in header
                for table in header.tables:
                    _scan_table(table, placeholder_code, value)

                # Scan tables in footer
                for table in footer.tables:
                    _scan_table(table, placeholder_code, value)


        # Save the modified doc to the same temp file
        doc.save(tmp_path)
        print("Document fields populated and saved successfully.")
        write_log("INFO", f"Document fields populated and saved successfully.")

        # Return the tmp file path
        return {tmp_path}

    except Exception as e:
        os.remove(tmp_path)
        write_log("ERROR", f"Failed to load document: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to load document: {str(e)}")




