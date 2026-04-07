// basic test set up to make sure k6 can reach our app

import http from 'k6/http';
import { check, sleep} from 'k6';

export const options = {
    vus: 3, // 3 virtual users 
    duration : '10s',
};


export function run () {
    const res = http.get('http://sda-back-end:3000/health');

    check(res, {
        'status is 200': r => r.status === 200,
    });

    sleep(1);
}