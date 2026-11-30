/**
 * Phase 17: Structured Logging
 * Production-ready logging with structured output
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';

export interface LogContext {
  requestId?: string;
  userId?: string;
  sessionId?: string;
  roomId?: string;
  operation?: string;
  duration?: number;
  metadata?: Record<string, unknown>;
  env?: string;
  version?: string;
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context: LogContext;
  error?: {
    name: string;
    message: string;
    stack?: string;
    code?: string;
  };
}

class Logger {
  private minLevel: LogLevel;
  private isProduction: boolean;
  private logBuffer: LogEntry[] = [];
  private readonly bufferSize = 1000;

  constructor() {
    this.isProduction = process.env.NODE_ENV === 'production';
    this.minLevel = (process.env.LOG_LEVEL as LogLevel) || (this.isProduction ? 'info' : 'debug');
  }

  private shouldLog(level: LogLevel): boolean {
    const levels: Record<LogLevel, number> = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3,
      fatal: 4,
    };
    return levels[level] >= levels[this.minLevel];
  }

  private formatEntry(level: LogLevel, message: string, context: LogContext, error?: Error): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context: {
        ...context,
        // Add environment info
        env: process.env.NODE_ENV,
        version: process.env.APP_VERSION || 'unknown',
      },
    };

    if (error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: error.stack,
        code: (error as NodeJS.ErrnoException).code,
      };
    }

    return entry;
  }

  private write(entry: LogEntry): void {
    // Add to buffer
    this.logBuffer.push(entry);
    if (this.logBuffer.length > this.bufferSize) {
      this.logBuffer.shift();
    }

    // Output to console
    const logLine = this.isProduction
      ? JSON.stringify(entry)
      : this.formatForConsole(entry);

    switch (entry.level) {
      case 'debug':
        console.debug(logLine);
        break;
      case 'info':
        console.info(logLine);
        break;
      case 'warn':
        console.warn(logLine);
        break;
      case 'error':
      case 'fatal':
        console.error(logLine);
        break;
    }

    // In production, also send to external logging service
    if (this.isProduction && (entry.level === 'error' || entry.level === 'fatal')) {
      this.sendToExternalService(entry);
    }
  }

  private formatForConsole(entry: LogEntry): string {
    const contextStr = Object.keys(entry.context).length > 0
      ? ` ${JSON.stringify(entry.context)}`
      : '';
    const errorStr = entry.error ? ` Error: ${entry.error.message}` : '';
    return `[${entry.timestamp}] ${entry.level.toUpperCase()}: ${entry.message}${contextStr}${errorStr}`;
  }

  private async sendToExternalService(entry: LogEntry): Promise<void> {
    // In production, integrate with your logging service (Datadog, LogRocket, etc.)
    // For now, we'll just store in buffer
    try {
      // Example: await fetch('https://logs.example.com/ingest', {
      //   method: 'POST',
      //   body: JSON.stringify(entry),
      // });
    } catch {
      // Silently fail - don't let logging errors break the app
    }
  }

  debug(message: string, context: LogContext = {}): void {
    if (this.shouldLog('debug')) {
      this.write(this.formatEntry('debug', message, context));
    }
  }

  info(message: string, context: LogContext = {}): void {
    if (this.shouldLog('info')) {
      this.write(this.formatEntry('info', message, context));
    }
  }

  warn(message: string, context: LogContext = {}): void {
    if (this.shouldLog('warn')) {
      this.write(this.formatEntry('warn', message, context));
    }
  }

  error(message: string, context: LogContext = {}, error?: Error): void {
    if (this.shouldLog('error')) {
      this.write(this.formatEntry('error', message, context, error));
    }
  }

  fatal(message: string, context: LogContext = {}, error?: Error): void {
    if (this.shouldLog('fatal')) {
      this.write(this.formatEntry('fatal', message, context, error));
    }
  }

  // Get recent logs (useful for debugging)
  getRecentLogs(count: number = 100): LogEntry[] {
    return this.logBuffer.slice(-count);
  }

  // Create child logger with additional context
  child(context: LogContext): Logger {
    const childLogger = new Logger();
    childLogger.minLevel = this.minLevel;
    childLogger.isProduction = this.isProduction;
    // Override write to include parent context
    const originalWrite = childLogger.write.bind(childLogger);
    childLogger.write = (entry: LogEntry) => {
      originalWrite({
        ...entry,
        context: { ...context, ...entry.context },
      });
    };
    return childLogger;
  }
}

// Singleton instance
export const logger = new Logger();

// Request logging middleware helper
export function logRequest(
  request: Request,
  context: LogContext = {},
  startTime: number = Date.now()
): LogContext {
  const duration = Date.now() - startTime;
  return {
    ...context,
    requestId: context.requestId || crypto.randomUUID(),
    duration,
    metadata: {
      ...context.metadata,
      method: request.method,
      url: request.url,
      userAgent: request.headers.get('user-agent'),
      ip: request.headers.get('x-forwarded-for') || 'unknown',
    },
  };
}

// Performance timing helper
export function createTimer(): { end: (label: string, context?: LogContext) => number } {
  const start = process.hrtime.bigint();
  return {
    end: (label: string, context: LogContext = {}) => {
      const end = process.hrtime.bigint();
      const durationMs = Number(end - start) / 1_000_000;
      logger.debug(`Performance: ${label}`, { ...context, duration: durationMs });
      return durationMs;
    },
  };
}