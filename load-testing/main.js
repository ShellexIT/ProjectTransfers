import {run as runHealthCheck} from './scenarios/health-check.js';
import {run as runAuthAndProfile} from './scenarios/auth-profile.js';


const ALL_SCENARIOS = {
    healthCheck:{
        executor: 'constant-vus',
        exec: 'healthCheck',
        vus: 2,
        duration: '10s',
    },
    authProfile: {
        executor: 'constant-vus',
        exec: 'authProfile',
        vus: 3,
        duration: '10s',
    },
};

const selectedScenario = __ENV.K6_SCENARIO;

if (selectedScenario && !ALL_SCENARIOS[selectedScenario]) {
    throw new Error(`Unknown scenario "${selectedScenario}". Valid scenarios are: ${Object.keys(ALL_SCENARIOS).join(', ')}`);  
}


export const options = {
    scenarios: selectedScenario ? {
        [selectedScenario]: ALL_SCENARIOS[selectedScenario],
    } : ALL_SCENARIOS,

    thresholds: {
        'http_req_duration': ['p(95)<500'], // 95% of requests should be below 500ms
        'http_req_failed': ['rate<0.01'], // less than 1% of requests should fail

        'http_req_duration{scenario:healthCheck}': ['p(95)<200'], // health check should be faster
        'http_req_duration{scenario:authProfile}': ['p(95)<500'], 
    },
};


export function healthCheck() { runHealthCheck(); }
export function authProfile() { runAuthAndProfile(); }