import { login, logout } from '../lib/http.js';
import { check, sleep } from 'k6';
import http from 'k6/http';


const BASE_URL = 'http://sda-back-end:3000/api';

export function run() {

    if (!login()) { sleep(1); return; }
 
  const meRes = http.get(`${BASE_URL}/auth/me`);
  check(meRes, { '/me is  200 OK': r => r.status === 200 });
 
  const profileRes = http.get(`${BASE_URL}/profile`);
  check(profileRes, { 'profile GET is 200 OK': r => r.status === 200 });
 
  const updateRes = http.put(
    `${BASE_URL}/profile`,
    JSON.stringify({ jobTitle: 'Load Tester', department: 'QA' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(updateRes, { 'profile PUT is 200 OK': r => r.status === 200 });
 
  logout();
  sleep(1);
}
