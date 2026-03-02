/**
 * Logger Utility
 * Provides structured logging with different log levels
 * In prod, reduces noise and can be extended to send critical errors to a monitoring service
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LoggerConfig {
  level: LogLevel;
  enableConsole: boolean;
}

interface QueuedLog {
  level: LogLevel;
  message: string;
  context?: Record<string, any>;
  error?: Error;
  timestamp: string;
}

class Logger {
  private readonly config: LoggerConfig;
  private readonly levels: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
  };
  private logQueue: QueuedLog[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly BATCH_SIZE = 10;
  private readonly FLUSH_INTERVAL = 5000; // 5 seconds
  private isSending = false;

  constructor() {
    const isDev = import.meta.env.DEV;
    this.config = {
      level: isDev ? 'debug' : 'error', // Only show errors in production console
      enableConsole: true,
    };
  }

  private shouldLog(level: LogLevel): boolean {
    return this.levels[level] >= this.levels[this.config.level];
  }

  private formatMessage(level: LogLevel, message: string, ...args: any[]): void {
    if (!this.config.enableConsole || !this.shouldLog(level)) {
      return;
    }

    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}] [${level.toUpperCase()}]`;

    // Log to console
    this.logToConsole(level, prefix, message, args);

    // Send to back-end in production for warn/error levels
    if (!import.meta.env.DEV && (level === 'warn' || level === 'error')) {
      const { error, context } = this.parseLogArgs(args);
      this.queueLog(level, message, context, error);
    }
  }

  private logToConsole(level: LogLevel, prefix: string, message: string, args: any[]): void {
    switch (level) {
      case 'debug':
        console.debug(prefix, message, ...args);
        break;
      case 'info':
        console.info(prefix, message, ...args);
        break;
      case 'warn':
        console.warn(prefix, message, ...args);
        break;
      case 'error':
        console.error(prefix, message, ...args);
        break;
    }
  }

  private parseLogArgs(args: any[]): { error?: Error; context?: Record<string, any> } {
    const error = args[0] instanceof Error ? args[0] : undefined;
    const context = args[0] && typeof args[0] === 'object' && !(args[0] instanceof Error) ? args[0] : undefined;
    return { error, context };
  }

  /**
   * Queue a log to be sent to back-end monitoring stack
   */
  private queueLog(level: LogLevel, message: string, context?: Record<string, any>, error?: Error): void {
    this.logQueue.push({
      level,
      message,
      context,
      error,
      timestamp: new Date().toISOString()
    });

    // Flush immediately for errors, or when batch size reached
    if (level === 'error' || this.logQueue.length >= this.BATCH_SIZE) {
      this.flushLogs();
      return;
    }
    
    // Schedule a flush if not already scheduled
    this.flushTimer ??= setTimeout(() => this.flushLogs(), this.FLUSH_INTERVAL);
  }

  /**
   * Send queued logs to back-end
   */
  private async flushLogs(): Promise<void> {
    if (this.isSending || this.logQueue.length === 0) {
      return;
    }

    // Clear the flush timer
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }

    this.isSending = true;
    const logsToSend = [...this.logQueue];
    this.logQueue = [];

    try {
      const payload = {
        logs: logsToSend.map(log => ({
          level: log.level,
          message: log.message,
          context: log.context,
          ...(log.error && {
            error: {
              message: log.error.message,
              name: log.error.name,
              stack: log.error.stack
            }
          }),
          metadata: {
            url: globalThis.location.href,
            userAgent: globalThis.navigator.userAgent,
            timestamp: log.timestamp
          }
        }))
      };

      await fetch('/api/client-logs/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
    } catch (err) {
      // Silently fail - don't create infinite loop by logging this error
      // In dev, you might want to see this:
      if (import.meta.env.DEV) {
        console.warn('Failed to send logs to back-end:', err);
      }
    } finally {
      this.isSending = false;
    }
  }

  debug(message: string, ...args: any[]): void {
    this.formatMessage('debug', message, ...args);
  }

  info(message: string, ...args: any[]): void {
    this.formatMessage('info', message, ...args);
  }

  warn(message: string, ...args: any[]): void {
    this.formatMessage('warn', message, ...args);
  }

  error(message: string, ...args: any[]): void {
    this.formatMessage('error', message, ...args);
  }

  setLevel(level: LogLevel): void {
    this.config.level = level;
  }

  disable(): void {
    this.config.enableConsole = false;
  }

  enable(): void {
    this.config.enableConsole = true;
  }
}

const logger = new Logger();

export default logger;
