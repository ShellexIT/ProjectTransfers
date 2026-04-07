import { run as runHealthCheck } from './scenarios/health-check.js';
import { run as runAuthAndProfile } from './scenarios/auth-profile.js';
import { run as runDataFetching } from './scenarios/data-fetching.js';
import { run as runDocumentCreation } from './scenarios/document-creation.js'



const ALL_SCENARIOS = {

    // Default checks 
    healthCheck: {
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
        vus: 20,
        duration: '30s',
    },
    documentCreation: {
        executor: 'constant-vus',
        exec: 'documentCreation',
        vus: 20,
        duration: '30s',
    },

    // Load test (rampu up -> hold --> ramp down)
    dataFetching_load: {
        executor: 'ramping-vus',
        exec: 'dataFetching',
        stages: [
            { duration: '1m', target: 50 },
            { duration: '2m', target: 50 },
            { duration: '1m', target: 0 }
        ]
    },

    documentCreation_load: {
        executor: 'ramping-vus',
        exec: 'documentCreation',
        stages: [
            { duration: '1m', target: 35 },
            { duration: '2m', target: 35 },
            { duration: '1m', target: 0 }
        ]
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
        'http_req_failed': ['rate<0.01'], // less than 1% of requests should fail

        'http_req_duration{scenario:healthCheck}': ['p(95)<200'], // health check should be very fast
        'http_req_duration{scenario:authProfile}': ['p(95)<500'], // auth/profile can be a bit slower
        'http_req_duration{scenario:dataFetching}': ['p(95)<3500'], // bcz heavier operations, 3 seconds is reasonable delay
        'http_req_duration{scenario:documentCreation}': ['p(95)<2000'],
        'http_req_duration{scenario:dataFetching_load}': ['p(95)<2000'],
        'http_req_duration{scenario:documentCreation_load}': ['p(95)<2000'],
    },
};


export function healthCheck() { runHealthCheck(); }
export function authProfile() { runAuthAndProfile(); }
export function dataFetching() { runDataFetching(); }
export function documentCreation() { runDocumentCreation(); }