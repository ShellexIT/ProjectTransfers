import http from 'k6/http';
import { check, sleep } from 'k6';
import { encoding } from 'k6/encoding'; // to encode .docx into base64 binary
import { login, logout } from '../lib/http.js';

const BASE_URL = 'http://sda-back-end:3000/api/data-fetching';
const DOCX_FILENAME = '../fixtures/Load-testing-template-file.docx';
const fileBytes = open(DOCX_FILENAME, 'b');

let loggedIn = false;
// flow : login() --> get /templates --> post /upload-doc --> logout()
export function run() {

    // check if user is logged in, otherwise on each iteration its trying to log in which is not realistic to user behaviour
    if (!loggedIn) {
        loggedIn = login();
    }
    if (!login()) {
        sleep(1);
        return;
    }

    // GET /templates 
    const templatesRes = http.get(`${BASE_URL}/templates`)
    check(templatesRes, {
        'GET /templates 200 OK': r => r.status === 200,
        'GET /templates returns non-empty array': r => {
            try {
                const body = JSON.parse(r.body);
                return Array.isArray(body.templates) && body.templates.length > 0
            }
            catch {
                return false;
            }
        },
    })


    const uploadRes = http.post(
        `${BASE_URL}/upload-doc`,
        {
            file: http.file(
                fileBytes,
                `load-test-template-${__VU}-${__ITER}.docx`,
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            )
        }
    );

    check(uploadRes,
        {
            'upload-doc endpoint is 200 OK': r => {
                try {
                    console.log(r.status)
                    return r.status === 200;
                } catch {
                    
                    return false;
                }
            }
        });

    //POST /extract-placholders test with a file containing 8 placeholders 
    const placeholdersRes = http.post(
        `${BASE_URL}/extract-placeholders`,
        {
            file: http.file(
                fileBytes,
                DOCX_FILENAME,
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            )
        }
    )

    check(placeholdersRes,
        {
            'POST /extract-placholders is 200 OK': r => r.status === 200,
            'POST /extract-placholder return list of placholders': r => {
                try {
                    const body = JSON.parse(r.body);
                    return Array.isArray(body.placeholders) && body.placeholders.length > 0;
                } catch { return false; }
            }
        }
    )

    sleep(1);
}