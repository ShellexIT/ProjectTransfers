import { run as runHealthCheck } from './scenarios/health-check.js';
import { run as runAuthAndProfile } from './scenarios/auth-profile.js';
import { run as runDataFetching } from './scenarios/data-fetching.js';
import { run as runDocumentCreation } from './scenarios/document-creation.js';
import { run as runDrafts} from './scenarios/drafting.js';
import {run as runTemplateBuild} from './scenarios/templates.js';
import {run as runArchive} from './scenarios/archiving.js';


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
    drafts: {
        executor: 'constant-vus',
        exec: 'drafts',
        vus: 20,
        duration: '30s',
    },
    templateBuild: {
        executor: 'constant-vus',
        exec: 'templateBuild',
        vus: 20,
        duration: '30s',
    },

    archive: {
        executor: 'constant-vus',
        exec: 'archive',
        vus: 20,
        duration: '30s',
    },

    

    // Load testS (rampu up -> hold --> ramp down)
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

    drafts_load:{
        executor: 'ramping-vus',
        exec: 'drafts',
        stages: [
            {duration: '1m', target: 35},
            {duration: '2m', target: 35},
            {duration: '1m', target: 0},

        ]
    },

    templateBuild_load:{
        executor: 'ramping-vus',
        exec: 'templateBuild',
        stages: [
            {duration: '1m', target: 35},
            {duration: '2m', target: 35},
            {duration: '1m', target: 0},

        ]
    },
    archive_load:{
        executor: 'ramping-vus',
        exec: 'archive',
        stages: [
            {duration: '1m', target: 35},
            {duration: '2m', target: 35},
            {duration: '1m', target: 0},

        ]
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
        
        'http_req_duration{scenario:drafts}': ['p(95)<2000'],
        'http_req_duration{scenario:archive}': ['p(95)<1000'],
        'http_req_duration{scenario:dataFetching}': ['p(95)<3500'], // bcz heavier operations, 3 seconds is reasonable delay
        'http_req_duration{scenario:documentCreation}': ['p(95)<1000'],
        'http_req_duration{scenario:templateBuild}': ['p(95)<1000'],
        


        'http_req_duration{scenario:dataFetching_load}': ['p(95)<2000'],
        'http_req_duration{scenario:archive_load}': ['p(95)<2000'],
        'http_req_duration{scenario:drafts_load}': ['p(95)<2000'],
        'http_req_duration{scenario:documentCreation_load}': ['p(95)<2000'],
        'http_req_duration{scenario:templates_load}': ['p(95)<2000'],
    },
};


export function healthCheck() { runHealthCheck(); }
export function authProfile() { runAuthAndProfile(); }
export function dataFetching() { runDataFetching(); }
export function documentCreation() { runDocumentCreation(); }
export function drafts() {runDrafts();}
export function templateBuild() {runTemplateBuild();}
export function archive() {runArchive();}
