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