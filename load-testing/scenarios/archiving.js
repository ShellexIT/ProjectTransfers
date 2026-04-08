import http, { CookieJar } from 'k6/http';
import { check, sleep } from 'k6';
import { login } from '../lib/http.js';

const BASE_URL = (__ENV.BACK_END_URL || 'http://sda-back-end:3000/api') + '/documents';

const jar = new CookieJar();
let loggedIn = false;

export function run() {
    if (!loggedIn) {
        loggedIn = login(jar);
    }
    if (!loggedIn) { sleep(1); return; }

    //1.  GET /documents/archived
    const archivedRes = http.get(`${BASE_URL}/archived`, { jar });
    check(archivedRes, {
        'GET /documents/archived → 200': r => r.status === 200,
        'GET /documents/archived → returns array': r => {
            try { return Array.isArray(JSON.parse(r.body).data); }
            catch { return false; }
        },
    });

    // 2. GET /documents/archive-stats 
    const statsRes = http.get(`${BASE_URL}/archive-stats`, { jar });
    check(statsRes, {
        'GET /documents/archive-stats → 200': r => r.status === 200,
    });

    sleep(1);
}