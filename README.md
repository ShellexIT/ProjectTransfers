# ShellexDocumentAutomation
**Release 1 can be found <u>[here](https://drive.google.com/file/d/1PttC5kMrS3qibt_fZd7nc7WepKZssYLn/view?usp=sharing)</u>**

**Release 2 can be found <u>[here](https://drive.google.com/file/d/1M3qOGxfnvMIMEfUy72Sa34A_kwSQuMlk/view?usp=sharing)</u>**

**Release 3 can be found <u>[here](https://drive.google.com/file/d/1DxgdXnLcP7ISNihnIjWCOS3AMOTKd2-H/view?usp=drive_link\ )</u>**

**The deployment is available at**  https://shellex.sda-cloud.tech
* Note 1: For security purposes, all files containing information from our stakeholder have been removed from the deployment in order for us to make this link publicly available. The only template presesent is `Test.docx` that will allow you to test all the necessary functions of the website.
* Note 2: A test account can be used. **Email:** `test.user@shellex-test.ca`, **pwd:** `Tester@12345!R`  
## Project Information 

Our SOEN 490 project provides a solution for various automation operations revolving around documents. 
With our tool, a client will be able to do many things, like creating, importing and exporting Word Document Templates,
or automatically filling templates with information. 

We use Micro-Services in order to run our system, combined with Docker's easy to use containerization. 

Our system will have services for our front-end, back-end, data-fetching, and other important parts of our application. 
Too see more about our system's infrastructure, visit the [wiki](https://github.com/ADGLx/ShellexDocumentAutomation/wiki). 

Our main setup contains our microservices, with all of their necessary Dockerfiles. 

   
## Dev Guide 

### Docker installation 

First , Docker would need to be installed. 
If you're on Windows, follow the documentation for [Windows](https://docs.docker.com/desktop/setup/install/windows-install/) . 
For Linux, use the Docker Engine manual here: [Docker Engine](https://docs.docker.com/engine/install/) . 
For MacOS , use this: [MacOs](https://docs.docker.com/desktop/setup/install/mac-install/)

Once Docker is ready, pull the most recent changes from our repo. 

### Microservice Structure 

When developping a micro-service for example, follow the naming convention described [here](https://github.com/ADGLx/ShellexDocumentAutomation/wiki/Name-Convention#file-system-name-convention) .

Our `docker-compose.yml` file contains all the custom services we will use. In this file, we following the format of 

```
services: 
    sda-<service-name>: 
        build: 
        container-name: 
        ports:
        ...
```

### Running a service

First, check current local running instances of Docker on your end: 
Open a terminal from within the root folder of our repo (e.g. `~/Desktop/ShellexDocumentAutomation/`). 
Do `docker ps -a` (you may have to add sudo if on Linux ). Output should look like; 

Example; 
```
CONTAINER ID   IMAGE                                             COMMAND                  CREATED          STATUS                      PORTS     NAMES
6a7.......   shellexdocumentautomation-sda-document-creation   "uvicorn main:app --…"   50 minutes ago   Exited (0) 46 minutes ago             sda-document-creation
```

To start a specific container/micro-service, do `docker compose up sda-<service-name>`. 

Example, `docker compose up sda-document-creation` 
```
egg@eggPC:~/Desktop/ShellexDocumentAutomation$ sudo docker compose up sda-data-fetching
[+] Building 4.0s (11/11)                                                                                                   0.0s 
[+] Running 2/
 ✔ shellexdocumentautomation-sda-data-fetching  Built                                                                                                                                0.0s 
 ✔ Container sda-data-fetching                  Created                                                                                                                              0.0s 
Attaching to sda-data-fetching
sda-data-fetching  | INFO:     Will watch for changes in these directories: ['/app']
sda-data-fetching  | INFO:     Uvicorn running on http://0.0.0.0:5000 (Press CTRL+C to quit)
...

```

Close a process with `CTRL+C` in your terminal. 

To see how `compose` works, check the official [Docker Documentation](https://docs.docker.com/compose/)

### Testing and Integrating 

Please refer to the Wiki page on [Testing Plan and Continuous Integration](https://github.com/ADGLx/ShellexDocumentAutomation/wiki/Testing-Plan-and-Continuous-Integration). 


### Coding Stack 

For our Databases, we will use MongoDB (document-based) and PostgreSQL (RDBMS) interchangebly.

In terms of languages, we will use Python for backend coding, especially with [FastAPI](https://fastapi.tiangolo.com/). 

For our frontend, React will be used. 

### External Inputs 

Some example Word Documents used by our clients have been added to the `sharedFiles` directory. 
In this directory, different Word files cotnaining Headers, Footers, or other templates will be used for our system testing. 

These come in different formats, so please refer to the wiki regarding how we will structure data inputs.

Example, `DEV-001_Devis_bâtiment` contains multiple sections of a full merged document, see `1-Généralités` , `2-Mécanique` , ... etc. 

## Diversity and Equity Statement
Our system is built with the principle of equitable access and experience for all users. We are committed to building a platform that meets accessibility standards. To do so, accessibility standards set by the Web Content Accessibility Guidelines (WCAG) will be followed throughout the design and development process.
