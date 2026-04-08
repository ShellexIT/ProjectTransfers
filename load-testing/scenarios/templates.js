import http, { CookieJar } from 'k6/http';
import { check, sleep } from 'k6';
import { login } from '../lib/http.js';

const BASE_URL = (__ENV.BACK_END_URL || 'http://sda-back-end:3000/api') + '/templates';

const jar = new CookieJar();
let loggedIn = false;

export function run() {
    if (!loggedIn) {
        loggedIn = login(jar);
    }
    if (!loggedIn) { sleep(1); return; }

    const params = {
        jar,
        headers: { 'Content-Type': 'application/json' },
    };

    const createRes = http.post(
        BASE_URL,
        JSON.stringify({
            name: `Load Test Template ${__VU}-${__ITER}`,
            description: 'Created by k6 load test',
            category: 'load-test',
            contentJson: { blocks: [] },
            placeholders: [
                { key: 'Client_Name',   label: 'Client Name',   type: 'text' },
                { key: 'Project_Title', label: 'Project Title', type: 'text' },
            ],
            isPublished: false,
        }),
        params
    );

    const created = check(createRes, {
        'POST /templates is 201': r => r.status === 201,
        'POST /templates returns template': r => {
            try { return JSON.parse(r.body).template?.id !== undefined; }
            catch { return false; }
        },
    });

    // console.log(createRes.body)
    sleep(Math.random() * 3 + 1);

    if (!created) { sleep(1); return; }

    const templateId = JSON.parse(createRes.body).template.id;

    // GET /templates
    const listRes = http.get(`${BASE_URL}/${templateId}`, { jar });
    check(listRes, { 'GET /templates/:id is 200': r => r.status === 200 });
    sleep(Math.random() * 3 + 1);


    //  GET /templates/:id
    const getRes = http.get(`${BASE_URL}/${templateId}`, { jar });
    check(getRes, { 'GET /templates/:id is 200': r => r.status === 200 });

    sleep(Math.random() * 3 + 1);


    //  PUT /templates/:id
    const updateRes = http.put(
        `${BASE_URL}/${templateId}`,
        JSON.stringify({
            name: `Load Test Template Updated ${__VU}-${__ITER}`,
            description: 'Updated by k6 load test',
            category: 'load-test',
            contentJson: { blocks: [] },
            placeholders: [
                { key: 'Client_Name',   label: 'Client Name',   type: 'text' },
                { key: 'Project_Title', label: 'Project Title', type: 'text' },
                { key: 'Year',          label: 'Year',          type: 'text' },
            ],
            isPublished: false,
        }),
        params
    );
    check(updateRes, { 'PUT /templates/:id is 200': r => r.status === 200 });

    sleep(Math.random() * 3 + 1);

    const dupRes = http.post(
        `${BASE_URL}/${templateId}/duplicate`,
        JSON.stringify({ name: `Load Test Template Duplicate ${__VU}-${__ITER}-${Date.now()}` }),
        params
    );

    const duplicated = check(dupRes, {
        'POST /templates/:id/duplicate → 201': r => r.status === 201,
    });
 
    if (duplicated) {
        try {
            const dupId = JSON.parse(dupRes.body).template?.id;
            if (dupId) {
                const delDupRes = http.del(`${BASE_URL}/${dupId}`, null, { jar });
                check(delDupRes, { 'DELETE /templates/:dupId → 200': r => r.status === 200 });
            }
        } catch { /* ignore rrors */ }
    }

    // /templates/:id
    const deleteRes = http.del(`${BASE_URL}/${templateId}`, null, { jar });
    check(deleteRes, { 'DELETE /templates/:id is 200': r => r.status === 200 });

    sleep(Math.random()*3+1);
}