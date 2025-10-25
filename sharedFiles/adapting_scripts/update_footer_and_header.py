from docx import Document

# I will run this by quickly spinning up a docker container with python and docx installed
# docker run -it --rm \
#   -v /home/adgl/personal_git/ShellexDocumentAutomation/sharedFiles:/app \
#   -w /app \
#   python:3.12 \
#   bash -c "pip install python-docx && exec bash"

# This is just a helper script that will update the footer and header of the document templates that were provided to us
def update(file_path: str, data: dict):
    doc = Document(file_path)
    amt_of_replacements = 0
    for placeholder, value in data.items():
        # Replace placeholders in the document
        placeholder_code = placeholder

        value = str(value)

        # This is for headers and footers
        for section in doc.sections:
            header = section.header
            for paragraph in header.paragraphs:
                if placeholder_code in paragraph.text:
                    paragraph.text = paragraph.text.replace(placeholder_code, value)
                    amt_of_replacements += 1
                    # print(f"Header: Replacing placeholder '{placeholder_code}' with value '{value}'")
            
            # Also check tables in header
            for table in header.tables:
                for row in table.rows:
                    for cell in row.cells:
                        if placeholder_code in cell.text:
                            # Instead of replacing the whole cell text we will do it per run to preserve formatting
                            for paragraph in cell.paragraphs:
                                for run in paragraph.runs:
                                    # print(f"Checking run text: {run.text}")
                                    if placeholder_code in run.text:
                                        run.text = run.text.replace(placeholder_code, value)
                                        amt_of_replacements += 1
                                        # print(f"Header: Replacing placeholder '{placeholder_code}' with value '{value}'")
                            

            footer = section.footer
            for paragraph in footer.paragraphs:
                if placeholder_code in paragraph.text:
                    paragraph.text = paragraph.text.replace(placeholder_code, value)
                    amt_of_replacements += 1
                    # print(f"Footer: Replacing placeholder '{placeholder_code}' with value '{value}'")
            # Also check tables in footer
            for table in footer.tables:
                for row in table.rows:
                    for cell in row.cells:
                        if placeholder_code in cell.text:
                            # Instead of replacing the whole cell text we will do it per run to preserve formatting
                            for paragraph in cell.paragraphs:
                                for run in paragraph.runs:
                                    if placeholder_code in run.text:
                                        run.text = run.text.replace(placeholder_code, value)
                                        amt_of_replacements += 1
                                        # print(f"Footer: Replacing placeholder '{placeholder_code}' with value '{value}'")
    
    # Save the modified doc to the same file
    doc.save(file_path)
    # if amt_of_replacements != 7:
    print("File Name: " + file_path.split("/")[-1] + " has " + str(amt_of_replacements) + " replacements.")
    # else:
        # print("File Name: " + file_path.split("/")[-1] + " updated successfully with all replacements.")
    return file_path

def print_headers_footers_with_tables(file_path):
    doc = Document(file_path)
    for i, section in enumerate(doc.sections):
        print(f"Section {i} Header:")
        header = section.header

        # Print paragraphs in header
        for para in header.paragraphs:
            print(para.text)

        # Print tables in header
        for table in header.tables:
            for row in table.rows:
                for cell in row.cells:
                    print(cell.text, end=' | ')
                print()

        print(f"Section {i} Footer:")
        footer = section.footer

        # Print paragraphs in footer
        for para in footer.paragraphs:
            print(para.text)

        # Print tables in footer
        for table in footer.tables:
            for row in table.rows:
                for cell in row.cells:
                    print(cell.text, end=' | ')
                print()

# Make the main function callable
if __name__ == "__main__":
    # Test the update function with a sample file path
    # sample_file_path_2 = "../DEV-001_Devis_bâtiment/2-Mécanique/01-XXXXX 23 23 00 RévX - Réseaux frigorifiques - Tuyauterie.docx"
    
    # First check if the file exists
    import os


    # My dictionary of placeholder and values
    change_data = {
        "Nom du client": "${Client_Name}",
        "Titre du projet": "${Project_Title}",
        "n°XXX": "n°${Client_Project_Number}",
        "Projet n°01-XXXXX": "Projet n°${Project_Number}",
        "NOM DE SECTION": "${Section_Name}",
        "SECTION": "${Section_Name}",
        "Mois 202X – Émis pour XXX": "${Month_Full} ${Year} – Émis pour ${Creator_Name}",
    }

    # Now for the second batch of files we do
    change_data_v2 = {
        "Nom du client": "${Client_Name}",
        "Titre du projet": "${Project_Title}",
        "XX-XXXX": "${Project_Number}",
        "NOM DE SECTION": "${Section_Name}",
        "Mois 20xx – Émis pour xxx": "${Month_Full} ${Year} – Émis pour ${Creator_Name}",
    }

    # Now for the third batch of files we do
    change_data_v3 = {
        "Client name": "${Client_Name}",
        "Project title": "${Project_Title}",
        "XX-XXXX": "${Project_Number}",
        "SECTION NAME": "${Section_Name}",
        "Month 20xx – For xxx": "${Month_Full} ${Year} – For ${Creator_Name}",
    }

    folder_path = "../DEV-002A_Tender_general_English/1-General"

    for filename in os.listdir(folder_path):
        if filename.endswith(".docx"):
            file_path = os.path.join(folder_path, filename)
            update(file_path, change_data_v3)
            # Uncomment the line below to print headers and footers for verification
            # print_headers_footers_with_tables(file_path)



