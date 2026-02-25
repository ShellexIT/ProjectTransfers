import { Request, Response } from 'express';
import logger from '../config/logger.config';

interface ClientLogPayload {
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  context?: Record<string, any>;
  error?: {
    message: string;
    stack?: string;
    name?: string;
  };
  metadata: {
    url: string;
    userAgent: string;
    timestamp: string;
    userId?: number;
  };
}

export class ClientLogController {
  /**
   * Receive and log client-side logs to Winston (Loki/Grafana),
   * 
   */
  async logFromClient(req: Request, res: Response): Promise<void> {
    try {
      const payload: ClientLogPayload = req.body;

      // Validate required fields
      if (!payload.level || !payload.message || !payload.metadata) {
        res.status(400).json({
          success: false,
          message: 'Missing required fields: level, message, metadata'
        });
        return;
      }

      // Extract user ID from session if available
      const userId = req.session?.user?.id;

      // Build structured log context
      const logContext = {
        source: 'client',
        userId: userId || payload.metadata.userId || 'anonymous',
        url: payload.metadata.url,
        userAgent: payload.metadata.userAgent,
        clientTimestamp: payload.metadata.timestamp,
        context: payload.context,
        ...(payload.error && {
          error: {
            message: payload.error.message,
            name: payload.error.name,
            stack: payload.error.stack
          }
        })
      };

      // Log to Winston with appropriate level
      switch (payload.level) {
        case 'debug':
          logger.debug(`[CLIENT] ${payload.message}`, logContext);
          break;
        case 'info':
          logger.info(`[CLIENT] ${payload.message}`, logContext);
          break;
        case 'warn':
          logger.warn(`[CLIENT] ${payload.message}`, logContext);
          break;
        case 'error':
          logger.error(`[CLIENT] ${payload.message}`, logContext);
          break;
        default:
          logger.info(`[CLIENT] ${payload.message}`, logContext);
      }

      res.status(200).json({
        success: true,
        message: 'Log received'
      });
    } catch (error) {
      logger.error('Error processing client log', { error });
      res.status(500).json({
        success: false,
        message: 'Failed to process client log'
      });
    }
  }

  /**
   * Batch log multiple client logs at once
   */
  async batchLogFromClient(req: Request, res: Response): Promise<void> {
    try {
      const logs: ClientLogPayload[] = req.body.logs;

      if (!Array.isArray(logs) || logs.length === 0) {
        res.status(400).json({
          success: false,
          message: 'Invalid batch logs payload'
        });
        return;
      }

      const userId = req.session?.user?.id;

      // Process each log
      logs.forEach((payload) => {
        const logContext = {
          source: 'client',
          userId: userId || payload.metadata?.userId || 'anonymous',
          url: payload.metadata?.url,
          userAgent: payload.metadata?.userAgent,
          clientTimestamp: payload.metadata?.timestamp,
          context: payload.context,
          ...(payload.error && {
            error: {
              message: payload.error.message,
              name: payload.error.name,
              stack: payload.error.stack
            }
          })
        };

        switch (payload.level) {
          case 'debug':
            logger.debug(`[CLIENT] ${payload.message}`, logContext);
            break;
          case 'info':
            logger.info(`[CLIENT] ${payload.message}`, logContext);
            break;
          case 'warn':
            logger.warn(`[CLIENT] ${payload.message}`, logContext);
            break;
          case 'error':
            logger.error(`[CLIENT] ${payload.message}`, logContext);
            break;
          default:
            logger.info(`[CLIENT] ${payload.message}`, logContext);
        }
      });

      res.status(200).json({
        success: true,
        message: `Processed ${logs.length} logs`
      });
    } catch (error) {
      logger.error('Error processing batch client logs', { error });
      res.status(500).json({
        success: false,
        message: 'Failed to process batch logs'
      });
    }
  }
}

export const clientLogController = new ClientLogController();
