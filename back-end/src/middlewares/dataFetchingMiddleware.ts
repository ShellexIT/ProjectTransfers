import {createProxyMiddleware} from "http-proxy-middleware";

const DATA_FETCHING_SERVICE_URL = "http://sda-data-fetching:5000";

// Proxy middleware to forward requests to the data-fetching service
const config = {
    target: DATA_FETCHING_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/data-fetching': '', // Remove /data-fetching prefix when forwarding
    },
};

export const dataFetchingProxy = createProxyMiddleware(config);

// Proxy for upload endpoint: forwards `/upload` -> `/upload-doc` on data-fetching
const uploadConfig: any = {
    target: DATA_FETCHING_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/upload': '/upload-doc'
    },
    onProxyReq: (proxyReq: any, _req: any) => {
        proxyReq.setHeader('x-internal-service', 'sda-back-end');
    },
    onError: (err: any, _req: any, res: any) => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Proxy error', error: err?.message }));
    }
};

export const dataFetchingUploadProxy = createProxyMiddleware(uploadConfig as any);