import http, {CookieJar} from 'k6/http';
import {check, sleep} from 'k6';

import {login, logout} from '../lib/http.js'

const BASE_URL = __ENV.BACK_END_URL + '/document-creation' || 'http://sda-back-end:3000/api/document_creation';
const DOCX_FILENAME = 'Load-testing-template-1.docx';
const filebytes = open('../fixtures/Load-testing-template-1.docx', 'b');
const TEMPLATE_DATA = JSON.stringify({
    Client_Name : 'Test Client',
    Project_Title : 'Test Project Title',
    Client_Project_Number : '1249-01 Rev 1',
    Project_Number : '03',
    Section_Name : 'Test Section Name',
    Month_Full : 'January',
    Year : '2026',
    Creator_Name : 'Test Creator',
})

let loggedIn = false;
const jar = new CookieJar();

export function run(){
    // console.log(`VU ${__VU} iter ${__ITER} — document-creation running`);
  
    if (!loggedIn){
        login(jar);
    }

    if(!loggedIn){
        sleep(1);
        return;
    }

    const params = {jar};

    const createRes = http.post(
        `${BASE_URL}/document/create`,
        {
            document_name: 'Load-test-output',
            file: http.file(
                filebytes,
                DOCX_FILENAME,
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            ),
            data: TEMPLATE_DATA,
            userId :'99',
            previewOnly: 'true',
        },
        params,
    );

    check(createRes, {
    'document create → 200': r => r.status === 200,
    'document create → returns file': r =>
      r.headers['Content-Type'] !== undefined &&
      r.headers['Content-Type'].includes('wordprocessingml'),
    });

 sleep(Math.random() * 3 + 1);
}