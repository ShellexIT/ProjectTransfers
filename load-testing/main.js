import {run as runHealthCheck} from './scenarios/health-check.js';
import {run as runAuthAndProfile} from './scenarios/auth-profile.js';
import {run as runDataFetching} from './scenarios/data-fetching.js';


const ALL_SCENARIOS = {
    healthCheck:{
        executor: 'constant-vus',
        exec: 'healthCheck',
        vus: 2,
        duration: '30s',
    },
    authProfile: {
        executor: 'constant-vus',
        exec: 'authProfile',
        vus: 3,
        duration: '30s',
    },
    dataFetching: {
        executor: 'constant-vus',
        exec: 'dataFetching',
        vus: 14,
        duration: '30s',
    }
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
        'http_req_failed': ['rate<0.01'], // less than 1% of requests should fail

        'http_req_duration{scenario:healthCheck}': ['p(95)<200'], // health check should be very fast
        'http_req_duration{scenario:authProfile}': ['p(95)<500'], // auth/profile can be a bit slower
        'http_req_duration{scenario:dataFetching}': ['p(95)<2000'], // bcz heavier operations, 2 seconds is reasonable delay
    },
};


export function healthCheck() { runHealthCheck(); }
export function authProfile() { runAuthAndProfile(); }
export function dataFetching() {runDataFetching();}