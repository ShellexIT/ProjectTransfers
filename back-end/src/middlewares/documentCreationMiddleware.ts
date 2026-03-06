import {createProxyMiddleware} from "http-proxy-middleware";
import logger from "../config/logger.config";

const DOCUMENT_CREATION_SERVICE_URL = "http://sda-document-creation:6000";

const config = {
    target: DOCUMENT_CREATION_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/document-creation': '', // Remove /document-creation prefix when forwarding
    },
    onProxyReq: (proxyReq:any, req:any, res:any) => {
        logger.http(`Forwarding request to Document Creation Service: ${req.method} ${req.originalUrl}`);
    
    },
    onError: (err:any, req:any, res:any) => {
        logger.error(`Error proxying to Document Creation Service: ${err.message}`);
        res.status(500).send("Error connecting to Document Creation Service");
    },
};
export const documentCreationProxy = createProxyMiddleware(config);