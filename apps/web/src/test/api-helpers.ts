/**
 * Test helpers for API route testing
 * Provides Supabase mocking utilities with proper chainable query builder
 */

import { vi } from 'vitest';

// Create a base handler that all chain methods will use
function createChainHandler(finalResolve: { data: any; error: any } = { data: null, error: null }) {
  const chain: any = {
    select: vi.fn(),
    eq: vi.fn(),
    neq: vi.fn(),
    gt: vi.fn(),
    gte: vi.fn(),
    lt: vi.fn(),
    lte: vi.fn(),
    in: vi.fn(),
    not: vi.fn(),
    is: vi.fn(),
    like: vi.fn(),
    ilike: vi.fn(),
    or: vi.fn(),
    contains: vi.fn(),
    cs: vi.fn(),
    cd: vi.fn(),
    overlaps: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
    limit: vi.fn(),
    single: vi.fn(),
    maybeSingle: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
    from: vi.fn(),
    // Make it thenable so it can be awaited
    then: vi.fn((onFulfilled) => Promise.resolve(finalResolve).then(onFulfilled)),
  };

  // All chain methods return the chain itself for further chaining
  const chainMethods = [
    'select', 'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'not', 'is', 'like', 'ilike', 'or',
    'contains', 'cs', 'cd', 'overlaps',
    'order', 'range', 'limit', 'insert', 'update', 'upsert', 'delete', 'from'
  ];

  chainMethods.forEach(method => {
    chain[method].mockImplementation(() => chain);
  });

  // Terminal methods return a promise
  chain.single.mockResolvedValue(finalResolve);
  chain.maybeSingle.mockResolvedValue(finalResolve);

  return chain;
}

// Create a chainable query builder mock that properly handles Supabase-style chaining
export function createQueryBuilder(resolveValue: { data: any; error: any } = { data: null, error: null }) {
  return createChainHandler(resolveValue);
}

// Create a query builder that can have different resolve values for different terminal calls
export function createMultiQueryBuilder() {
  const chains: Map<string, ReturnType<typeof createChainHandler>> = new Map();

  const getChain = (key: string = 'default') => {
    if (!chains.has(key)) {
      chains.set(key, createChainHandler());
    }
    return chains.get(key)!;
  };

  // Main proxy that routes to the appropriate chain
  // The proxy returns itself for all chain methods to allow mock tracking
  const proxy: any = {
    select: vi.fn(function(...args) { getChain().select(...args); return this; }),
    eq: vi.fn(function(...args) { getChain().eq(...args); return this; }),
    neq: vi.fn(function(...args) { getChain().neq(...args); return this; }),
    gt: vi.fn(function(...args) { getChain().gt(...args); return this; }),
    gte: vi.fn(function(...args) { getChain().gte(...args); return this; }),
    lt: vi.fn(function(...args) { getChain().lt(...args); return this; }),
    lte: vi.fn(function(...args) { getChain().lte(...args); return this; }),
    in: vi.fn(function(...args) { getChain().in(...args); return this; }),
    not: vi.fn(function(...args) { getChain().not(...args); return this; }),
    is: vi.fn(function(...args) { getChain().is(...args); return this; }),
    like: vi.fn(function(...args) { getChain().like(...args); return this; }),
    ilike: vi.fn(function(...args) { getChain().ilike(...args); return this; }),
    or: vi.fn(function(...args) { getChain().or(...args); return this; }),
    contains: vi.fn(function(...args) { getChain().contains(...args); return this; }),
    cs: vi.fn(function(...args) { getChain().cs(...args); return this; }),
    cd: vi.fn(function(...args) { getChain().cd(...args); return this; }),
    overlaps: vi.fn(function(...args) { getChain().overlaps(...args); return this; }),
    order: vi.fn(function(...args) { getChain().order(...args); return this; }),
    range: vi.fn(function(...args) { getChain().range(...args); return this; }),
    limit: vi.fn(function(...args) { getChain().limit(...args); return this; }),
    single: vi.fn(function(...args) { return getChain().single(...args); }),
    maybeSingle: vi.fn(function(...args) { return getChain().maybeSingle(...args); }),
    insert: vi.fn(function(...args) { getChain().insert(...args); return this; }),
    update: vi.fn(function(...args) { getChain().update(...args); return this; }),
    upsert: vi.fn(function(...args) { getChain().upsert(...args); return this; }),
    delete: vi.fn(function(...args) { getChain().delete(...args); return this; }),
    from: vi.fn(function(...args) { getChain().from(...args); return this; }),
    then: vi.fn(function(onFulfilled) { return getChain().then(onFulfilled); }),
  };

  // Allow setting resolve value for a specific chain key
  proxy.setResolveValue = (key: string, value: { data: any; error: any }) => {
    const chain = getChain(key);
    chain.single.mockResolvedValue(value);
    chain.maybeSingle.mockResolvedValue(value);
    chain.then.mockImplementation((onFulfilled) => Promise.resolve(value).then(onFulfilled));
  };

  // Allow setting resolve value for the default chain
  proxy.mockResolvedValue = (value: { data: any; error: any }) => {
    proxy.setResolveValue('default', value);
  };

  return proxy;
}

// Mock Supabase response helpers
export function createMockSupabaseResponse<T>(data: T | null, error: any = null) {
  return { data, error };
}

export function createMockSupabaseClient(overrides: Record<string, any> = {}) {
  // Pre-create a pool of query builders per table (max 5 calls per table)
  const POOL_SIZE = 5;
  const tableQueries: Record<string, ReturnType<typeof createMultiQueryBuilder>[]> = {};
  const tableCallCounts: Record<string, number> = {};

  const getQueryForTable = (table: string) => {
    if (!tableQueries[table]) {
      tableQueries[table] = [];
      for (let i = 0; i < POOL_SIZE; i++) {
        tableQueries[table].push(createMultiQueryBuilder());
      }
      tableCallCounts[table] = 0;
    }
    const idx = tableCallCounts[table];
    if (idx < POOL_SIZE) {
      tableCallCounts[table]++;
    }
    return tableQueries[table][Math.min(idx, POOL_SIZE - 1)];
  };

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'test-user-id', email: 'test@example.com' } },
        error: null,
      }),
    },
    from: vi.fn((table: string) => getQueryForTable(table)),
    rpc: vi.fn(),
    storage: {
      from: vi.fn(),
    },
    // Helper to get query builder for a specific table and call index (for test setup)
    __getQueryForTable: (table: string, callIndex: number = 0) => {
      if (!tableQueries[table]) {
        tableQueries[table] = [];
        for (let i = 0; i < POOL_SIZE; i++) {
          tableQueries[table].push(createMultiQueryBuilder());
        }
        tableCallCounts[table] = 0;
      }
      return tableQueries[table][callIndex];
    },
    __getAllQueriesForTable: (table: string) => tableQueries[table] || [],
    __resetTableCallCount: (table: string) => {
      tableCallCounts[table] = 0;
    },
    ...overrides,
  };
}

// Helper to set up Supabase mock for a specific test with table-specific query builders
export function setupSupabaseMock(
  mockClient: ReturnType<typeof createMockSupabaseClient>,
  tableConfigs: Record<string, {
    resolveValue?: { data: any; error: any };
    chains?: Record<string, { data: any; error: any }>;
  }> = {}
) {
  const tableQueries: Record<string, ReturnType<typeof createMultiQueryBuilder>> = {};

  mockClient.from.mockImplementation((table: string) => {
    if (!tableQueries[table]) {
      tableQueries[table] = createMultiQueryBuilder();
      const config = tableConfigs[table];
      if (config?.resolveValue) {
        tableQueries[table].mockResolvedValue(config.resolveValue);
      }
      if (config?.chains) {
        Object.entries(config.chains).forEach(([key, value]) => {
          tableQueries[table].setResolveValue(key, value);
        });
      }
    }
    return tableQueries[table];
  });

  return tableQueries;
}

// Create mock request object
export function createMockRequest(
  method: string,
  body?: any,
  searchParams?: Record<string, string>
): Request {
  const url = new URL('http://localhost/api/test');
  if (searchParams) {
    Object.entries(searchParams).forEach(([key, value]) => {
      url.searchParams.set(key, value);
    });
  }

  return new Request(url.toString(), {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
}

// Mock cookies for Next.js
export function mockCookies() {
  const store = new Map<string, string>();

  return {
    get: vi.fn((name: string) => store.get(name) ? { value: store.get(name) } : undefined),
    set: vi.fn((name: string, value: string) => store.set(name, value)),
    delete: vi.fn((name: string) => store.delete(name)),
    has: vi.fn((name: string) => store.has(name)),
    getAll: vi.fn(() => Array.from(store.entries()).map(([name, value]) => ({ name, value }))),
  };
}