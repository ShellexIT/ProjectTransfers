import { createProxyMiddleware } from "http-proxy-middleware";
import logger from "../config/logger.config";
import { Request, Response, NextFunction } from "express";
import { container } from "../container";

const DOCUMENT_CREATION_SERVICE_URL = "http://sda-document-creation:6000";

const config = {
    target: DOCUMENT_CREATION_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/document-creation': '', // Remove /document-creation prefix when forwarding
    },
    onProxyReq: (proxyReq: any, req: any, _res: any) => {
        logger.http(`Forwarding request to Document Creation Service: ${req.method} ${req.originalUrl}`);
    },
    onError: (err: any, _req: any, res: any) => {
        logger.error(`Error proxying to Document Creation Service: ${err.message}`);
        res.status(500).send("Error connecting to Document Creation Service");
    },
};

const proxyMiddleware = createProxyMiddleware(config);

/**
 * Pre-proxy middleware: enforce MAX_DOCUMENTS_PER_USER before forwarding
 * to the document-creation service. Admin users are exempt.
 */
export async function checkDocumentLimit(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
        const userId = (req as any).userId;
        const userRole = (req as any).userRole;

        if (!userId || userRole === 'admin' || userRole === 'superadmin') {
            return next();
        }

        const maxDocsSetting = await container.systemSettingsService.getSetting('MAX_DOCUMENTS_PER_USER');
        const maxDocs = Number(maxDocsSetting);

        if (maxDocs > 0) {
            const currentCount = await container.documentRepository.countUserDocuments(userId);
            if (currentCount >= maxDocs) {
                logger.warn(`[Document Limit] User ${userId} has ${currentCount}/${maxDocs} docs. Blocking creation.`);
                res.status(507).json({
                    success: false,
                    errorCode: 'DOCUMENT_LIMIT_REACHED',
                    currentCount,
                    maxDocs,
                    message: `You have reached your document limit. You currently have ${currentCount} document${currentCount === 1 ? '' : 's'} and your account allows a maximum of ${maxDocs}. Please delete some documents to create new ones.`
                });
                return;
            }
        }

        next();
    } catch (err: any) {
        logger.error(`[Document Limit] Error checking document limit: ${err.message}`);
        next(); // fail-open: don't block creation if the check itself errors
    }
}

export const documentCreationProxy = proxyMiddleware;