import http, {CookieJar} from 'k6/http';
import {login, logout} from '../lib/http.js';
import {sleep, check} from 'k6';
const BASE_URL = (__ENV.BACK_END_URL || 'http://sda-back-end:3000/api') + '/drafts';

const jar = new CookieJar();
let loggedIn = false;

export function run(){
    
    if(!loggedIn){
        loggedIn = login(jar);
    }

    if(!loggedIn){
        sleep(1);
        return;
    }

    const params = {jar,
        headers: { 'Content-Type': 'application/json' },
    };

    // 1. POST drafts to create a new draft

    const createRes = http.post(
        BASE_URL,
        JSON.stringify({
            formData : {
                templateName: `Load-test-template-1.docx`,
                selectedDocumentFormData: { fileName: 'Load-test-doc.docx' },
            }
        },),
        params
    )

    const created = check(createRes, {
        'POST /drafts is 201': r => r.status === 201,
        'POST /drafts returns draft': r => {
            try { return JSON.parse(r.body).data?.id !== undefined; }
            catch { return false; }
        },
    });

    if (!created) { sleep(1); return; }

    const draftId = JSON.parse(createRes.body).data.id;

    // 2. GET /drafts 
    const listRes = http.get(BASE_URL, { jar });
    check(listRes, { 'GET /drafts is 200 OK': r => r.status === 200 });
    sleep(Math.random() * 3 + 1);

    //  3. GET /drafts/:id 
    const getRes = http.get(`${BASE_URL}/${draftId}`, { jar });
    check(getRes, { 'GET /drafts/:id is  20 OK': r => r.status === 200 });
    sleep(Math.random() * 3 + 1);

    // 4. PUT /drafts/:id 
    const updateRes = http.put(
        `${BASE_URL}/${draftId}`,
        JSON.stringify({
            formData: {
                templateName: `load-test-draft-updated-${__VU}-${__ITER}`,
                selectedDocumentFormData: { fileName: 'load-test-template.docx' },
            }
        }),
        params
    );
    check(updateRes, { 'PUT /drafts/:id is 200 OK': r => r.status === 200 });

    sleep(Math.random() * 3 + 1);

    // DELETE /drafts/:id 
    const deleteRes = http.del(`${BASE_URL}/${draftId}`, null, { jar });
    check(deleteRes, { 'DELETE /drafts/:id is  200 OK': r => r.status === 200 });

    sleep(Math.random() * 3 + 1);
}