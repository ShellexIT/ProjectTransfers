import http from 'k6/http';
import {check} from 'k6';

const BASE_URL = __ENV.BASE_URL_BACKEND  || 'http://sda-back-end:3000/api/auth';

export function login(jar) {
    const params = jar ? {jar} : {};
    const res = http.post( 
        `${BASE_URL}/login`,
        JSON.stringify({ email: 'test@local', password: 'localpass' }),
        {   
            headers: {
                'Content-Type': 'application/json',
                'x-load-testing': true,
            },
            ...params
        }
    )
        return check (res, 
        {
            'Login is 200 OK': r => r.status === 200,
            'Login has set a cookie': r => r.cookies !== undefined && Object.keys(r.cookies).length > 0,
        }
    )
}

export function logout(){
    const res = http.post(
        `${BASE_URL}/logout`
    );

    check (res,{
        'logout is 200 OK': r => r.status === 200,
    });
}