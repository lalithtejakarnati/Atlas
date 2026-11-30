/**
 * Phase 17: Metrics Collection
 * Application metrics for monitoring and observability
 */

export type MetricType = 'counter' | 'gauge' | 'histogram' | 'summary';

export interface Metric {
  name: string;
  type: MetricType;
  value: number;
  labels: Record<string, string>;
  timestamp: number;
}

export interface MetricDefinition {
  name: string;
  type: MetricType;
  help: string;
  labelNames: string[];
  buckets?: number[]; // For histogram
}

// In-memory metrics store
const metricsStore = new Map<string, Metric[]>();
const metricDefinitions = new Map<string, MetricDefinition>();

// Metrics collection interval
const FLUSH_INTERVAL = 60000; // 1 minute
let flushTimer: NodeJS.Timeout | null = null;

export function startMetricsCollection(): void {
  if (flushTimer) return;

  flushTimer = setInterval(() => {
    // In production, send metrics to Prometheus, Datadog, etc.
    flushMetrics();
  }, FLUSH_INTERVAL);

  flushTimer.unref();
}

export function stopMetricsCollection(): void {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
}

function flushMetrics(): void {
  // In production, send to metrics backend
  // For now, just log summary
  if (process.env.NODE_ENV !== 'production') {
    let totalMetrics = 0;
    for (const metrics of metricsStore.values()) {
      totalMetrics += metrics.length;
    }
    if (totalMetrics > 0) {
      console.debug(`[Metrics] Flushed ${totalMetrics} metrics`);
    }
  }
  // Clear old metrics (keep last 5 minutes)
  const cutoff = Date.now() - 5 * 60 * 1000;
  for (const [name, metrics] of metricsStore.entries()) {
    const filtered = metrics.filter(m => m.timestamp > cutoff);
    if (filtered.length === 0) {
      metricsStore.delete(name);
    } else {
      metricsStore.set(name, filtered);
    }
  }
}

function recordMetric(metric: Metric): void {
  const existing = metricsStore.get(metric.name) || [];
  existing.push(metric);
  // Keep only last 1000 data points per metric
  if (existing.length > 1000) {
    existing.splice(0, existing.length - 1000);
  }
  metricsStore.set(metric.name, existing);
}

export function createCounter(name: string, help: string, labelNames: string[] = []): Counter {
  const definition: MetricDefinition = { name, type: 'counter', help, labelNames };
  metricDefinitions.set(name, definition);

  return new Counter(name, labelNames);
}

export function createGauge(name: string, help: string, labelNames: string[] = []): Gauge {
  const definition: MetricDefinition = { name, type: 'gauge', help, labelNames };
  metricDefinitions.set(name, definition);

  return new Gauge(name, labelNames);
}

export function createHistogram(
  name: string,
  help: string,
  labelNames: string[] = [],
  buckets: number[] = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]
): Histogram {
  const definition: MetricDefinition = { name, type: 'histogram', help, labelNames, buckets };
  metricDefinitions.set(name, definition);

  return new Histogram(name, labelNames, buckets);
}

export function createSummary(name: string, help: string, labelNames: string[] = []): Summary {
  const definition: MetricDefinition = { name, type: 'summary', help, labelNames };
  metricDefinitions.set(name, definition);

  return new Summary(name, labelNames);
}

class BaseMetric {
  protected name: string;
  protected labelNames: string[];

  constructor(name: string, labelNames: string[]) {
    this.name = name;
    this.labelNames = labelNames;
  }

  protected getLabelKey(labels: Record<string, string>): string {
    return this.labelNames.map(key => `${key}="${labels[key] || ''}"`).join(',');
  }

  protected validateLabels(labels: Record<string, string>): void {
    for (const key of this.labelNames) {
      if (!(key in labels)) {
        throw new Error(`Missing required label: ${key}`);
      }
    }
  }
}

export class Counter extends BaseMetric {
  inc(labels: Record<string, string> = {}, value: number = 1): void {
    this.validateLabels(labels);
    recordMetric({
      name: this.name,
      type: 'counter',
      value,
      labels,
      timestamp: Date.now(),
    });
  }

  dec(labels: Record<string, string> = {}, value: number = 1): void {
    this.inc(labels, -value);
  }
}

export class Gauge extends BaseMetric {
  set(labels: Record<string, string>, value: number): void {
    this.validateLabels(labels);
    recordMetric({
      name: this.name,
      type: 'gauge',
      value,
      labels,
      timestamp: Date.now(),
    });
  }

  inc(labels: Record<string, string> = {}, value: number = 1): void {
    // For gauge, we need to read current value first
    // This is a simplified implementation
    this.set(labels, value);
  }

  dec(labels: Record<string, string> = {}, value: number = 1): void {
    this.inc(labels, -value);
  }
}

export class Histogram extends BaseMetric {
  private buckets: number[];

  constructor(name: string, labelNames: string[], buckets: number[]) {
    super(name, labelNames);
    this.buckets = buckets;
  }

  observe(labels: Record<string, string>, value: number): void {
    this.validateLabels(labels);
    recordMetric({
      name: this.name,
      type: 'histogram',
      value,
      labels,
      timestamp: Date.now(),
    });

    // Also record bucket counts
    for (const bucket of this.buckets) {
      if (value <= bucket) {
        recordMetric({
          name: `${this.name}_bucket`,
          type: 'counter',
          value: 1,
          labels: { ...labels, le: bucket.toString() },
          timestamp: Date.now(),
        });
      }
    }
    // +Inf bucket
    recordMetric({
      name: `${this.name}_bucket`,
      type: 'counter',
      value: 1,
      labels: { ...labels, le: '+Inf' },
      timestamp: Date.now(),
    });
  }
}

export class Summary extends BaseMetric {
  observe(labels: Record<string, string>, value: number): void {
    this.validateLabels(labels);
    recordMetric({
      name: this.name,
      type: 'summary',
      value,
      labels,
      timestamp: Date.now(),
    });
  }
}

// Get all metrics in Prometheus format
export function getMetrics(): string {
  const lines: string[] = [];

  // Add metric definitions as comments
  for (const [name, def] of metricDefinitions.entries()) {
    lines.push(`# HELP ${name} ${def.help}`);
    lines.push(`# TYPE ${name} ${def.type}`);
  }

  // Add metric values
  for (const [name, metrics] of metricsStore.entries()) {
    for (const metric of metrics) {
      const labelStr = Object.entries(metric.labels)
        .map(([k, v]) => `${k}="${v}"`)
        .join(',');
      const labels = labelStr ? `{${labelStr}}` : '';
      lines.push(`${name}${labels} ${metric.value} ${metric.timestamp}`);
    }
  }

  return lines.join('\n') + '\n';
}

// Get metrics as JSON
export function getMetricsJson(): Metric[] {
  const allMetrics: Metric[] = [];
  for (const metrics of metricsStore.values()) {
    allMetrics.push(...metrics);
  }
  return allMetrics;
}

// Pre-defined application metrics
export const appMetrics = {
  // HTTP metrics
  httpRequestsTotal: createCounter(
    'http_requests_total',
    'Total number of HTTP requests',
    ['method', 'path', 'status']
  ),
  httpRequestDuration: createHistogram(
    'http_request_duration_seconds',
    'HTTP request duration in seconds',
    ['method', 'path'],
    [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5]
  ),
  httpRequestSize: createHistogram(
    'http_request_size_bytes',
    'HTTP request size in bytes',
    ['method', 'path']
  ),
  httpResponseSize: createHistogram(
    'http_response_size_bytes',
    'HTTP response size in bytes',
    ['method', 'path']
  ),

  // Authentication metrics
  authAttemptsTotal: createCounter(
    'auth_attempts_total',
    'Total authentication attempts',
    ['provider', 'status']
  ),
  authTokensIssued: createCounter(
    'auth_tokens_issued_total',
    'Total tokens issued',
    ['type']
  ),
  authTokensRefreshed: createCounter(
    'auth_tokens_refreshed_total',
    'Total tokens refreshed',
    []
  ),

  // Database metrics
  dbQueriesTotal: createCounter(
    'db_queries_total',
    'Total database queries',
    ['operation', 'table', 'status']
  ),
  dbQueryDuration: createHistogram(
    'db_query_duration_seconds',
    'Database query duration in seconds',
    ['operation', 'table'],
    [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1]
  ),
  dbConnectionsActive: createGauge(
    'db_connections_active',
    'Number of active database connections',
    []
  ),
  dbConnectionsIdle: createGauge(
    'db_connections_idle',
    'Number of idle database connections',
    []
  ),

  // Cache metrics
  cacheHits: createCounter(
    'cache_hits_total',
    'Total cache hits',
    ['cache']
  ),
  cacheMisses: createCounter(
    'cache_misses_total',
    'Total cache misses',
    ['cache']
  ),
  cacheSize: createGauge(
    'cache_size_bytes',
    'Cache size in bytes',
    ['cache']
  ),

  // Business metrics
  activeUsers: createGauge(
    'active_users',
    'Number of active users',
    ['period']
  ),
  roomsCreated: createCounter(
    'rooms_created_total',
    'Total rooms created',
    ['type']
  ),
  sessionsStarted: createCounter(
    'sessions_started_total',
    'Total sessions started',
    ['type']
  ),
  messagesSent: createCounter(
    'messages_sent_total',
    'Total messages sent',
    ['room_type', 'message_type']
  ),
  aiRequestsTotal: createCounter(
    'ai_requests_total',
    'Total AI requests',
    ['provider', 'model', 'status']
  ),
  aiTokensUsed: createCounter(
    'ai_tokens_used_total',
    'Total AI tokens used',
    ['provider', 'model', 'type'] // type: input, output
  ),
  aiRequestDuration: createHistogram(
    'ai_request_duration_seconds',
    'AI request duration in seconds',
    ['provider', 'model'],
    [0.1, 0.5, 1, 2, 5, 10, 30, 60]
  ),

  // WebSocket metrics
  wsConnectionsActive: createGauge(
    'ws_connections_active',
    'Number of active WebSocket connections',
    ['room_id']
  ),
  wsMessagesSent: createCounter(
    'ws_messages_sent_total',
    'Total WebSocket messages sent',
    ['type']
  ),
  wsMessagesReceived: createCounter(
    'ws_messages_received_total',
    'Total WebSocket messages received',
    ['type']
  ),

  // Rate limiting metrics
  rateLimitHits: createCounter(
    'rate_limit_hits_total',
    'Total rate limit hits',
    ['limiter', 'identifier']
  ),
  rateLimitBlocked: createCounter(
    'rate_limit_blocked_total',
    'Total requests blocked by rate limiter',
    ['limiter', 'identifier']
  ),

  // Error metrics
  errorsTotal: createCounter(
    'errors_total',
    'Total errors',
    ['type', 'severity', 'endpoint']
  ),
};

// Middleware to collect HTTP metrics
export function collectHttpMetrics(
  request: Request,
  response: Response,
  startTime: number,
  path: string
): void {
  const duration = (Date.now() - startTime) / 1000;
  const status = response.status.toString();

  appMetrics.httpRequestsTotal.inc({ method: request.method, path, status });
  appMetrics.httpRequestDuration.observe({ method: request.method, path }, duration);

  const requestSize = request.headers.get('content-length');
  if (requestSize) {
    appMetrics.httpRequestSize.observe({ method: request.method, path }, parseInt(requestSize, 10));
  }

  const responseSize = response.headers.get('content-length');
  if (responseSize) {
    appMetrics.httpResponseSize.observe({ method: request.method, path }, parseInt(responseSize, 10));
  }
}