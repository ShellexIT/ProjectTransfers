from pydoc import doc
from fastapi import UploadFile
from fastapi import HTTPException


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
        print("Document text:", doc.paragraphs) 
        write_log("INFO", f"Document text: {doc.paragraphs}")

        # # Iterate through all the key-value pairs in the data dictionary
        for placeholder, value in data.items():
            # Replace placeholders in the document
            placeholder_code = f"${{{placeholder}}}"
            # make sure value is a string (Otherwise replace sends an error)
            value = str(value)
            print(f"Replacing placeholder '{placeholder_code}' with value '{value}'")
            write_log("INFO", f"Replacing placeholder '{placeholder_code}' with value '{value}'")

            # This is for the body text
            for paragraph in doc.paragraphs:
                if placeholder_code in paragraph.text:
                    paragraph.text = paragraph.text.replace(placeholder_code, value)

            # This is for headers and footers
            for section in doc.sections:
                header = section.header
                for paragraph in header.paragraphs:
                    if placeholder_code in paragraph.text:
                        paragraph.text = paragraph.text.replace(placeholder_code, value)

                footer = section.footer
                for paragraph in footer.paragraphs:
                    if placeholder_code in paragraph.text:
                        paragraph.text = paragraph.text.replace(placeholder_code, value)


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




