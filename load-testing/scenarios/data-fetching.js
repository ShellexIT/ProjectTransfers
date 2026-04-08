import http,{CookieJar} from 'k6/http';
import { check, sleep } from 'k6';

import { login, logout } from '../lib/http.js';

const BASE_URL = `${__ENV.BACK_END_URL}/data-fetching` || 'http://sda-back-end:3000/api/data-fetching';
const testFiles = [
    open('../fixtures/Load-testing-template-1.docx', 'b'),
    open('../fixtures/Load-testing-template-2.docx', 'b'),
    open('../fixtures/Load-testing-template-3.docx', 'b'),
    open('../fixtures/Load-testing-template-4.docx', 'b'),
    open('../fixtures/Load-testing-template-5.docx', 'b'),
]


const jar = new CookieJar()
let loggedIn = false;
// flow : login() --> get /templates --> post /upload-doc --> logout()
export function run() {

    // check if user is logged in, otherwise on each iteration its trying to log in which is not realistic to user behaviour
    if (!loggedIn) {
        loggedIn = login(jar);
    }
    if (!loggedIn) {
        sleep(1);
        return;
    }

    const params = {jar};

    // console.log(`VU ${__VU} iteration ${__ITER} loggedIn: ${loggedIn}`);

    // GET /templates 
    const templatesRes = http.get(`${BASE_URL}/templates`, params)
    // console.log(`templates status: ${templatesRes.status} body: ${templatesRes.body.substring(0, 100)}`);
    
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
    
    sleep(Math.random() * 3 + 1);

    const fileIndex = Math.floor(Math.random() * testFiles.length);
    const fileBytes = testFiles[fileIndex];
    const filename = `load-test-template-${fileIndex + 1}.docx`;

    const uploadRes = http.post(
        `${BASE_URL}/upload-doc`,
        {
            file: http.file(
                fileBytes,
                `load-test-template-${__VU}-${__ITER}.docx`,
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            )
        },
        params
    );

    check(uploadRes,
        {
            'upload-doc endpoint is 200 OK': r => {
                try {
                    return r.status === 200;
                } catch {
                    
                    return false;
                }
            }
        });

    sleep(Math.random() * 3 + 1);

    // POST /extract-placholders test with a file containing 8 placeholders 
    const placeholdersRes = http.post(
        `${BASE_URL}/extract-placeholders`,
        {
            file: http.file(
                fileBytes,
                filename,
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            )
        },
        params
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

    // console.log(placeholdersRes);
    sleep(Math.random() * 3 + 1);
}