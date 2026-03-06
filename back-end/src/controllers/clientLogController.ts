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
   * Process a single log entry by building context and logging to Winston
   */
  private processLog(payload: ClientLogPayload, userId?: number): void {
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

    const message = `[CLIENT] ${payload.message}`;

    switch (payload.level) {
      case 'debug':
        logger.debug(message, logContext);
        break;
      case 'info':
        logger.info(message, logContext);
        break;
      case 'warn':
        logger.warn(message, logContext);
        break;
      case 'error':
        logger.error(message, logContext);
        break;
      default:
        logger.info(message, logContext);
    }
  }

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

      // Process and log the client message
      this.processLog(payload, userId);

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
        this.processLog(payload, userId);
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
