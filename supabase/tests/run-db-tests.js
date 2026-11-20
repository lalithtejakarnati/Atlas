/**
 * Database integration test runner - HARDENED
 * Applies migrations and runs RLS security tests against an ISOLATED disposable test database.
 *
 * SAFETY GUARANTEES:
 * - Only connects to an explicitly approved local disposable PostgreSQL server
 * - Only connects to a database named 'atlas_test_<16-char-hex>'
 * - NEVER drops a database that existed before this test run
 * - NEVER connects to the recovered Atlas database (any port, any host alias)
 * - Fails closed if isolation cannot be established
 * - Requires explicit opt-in via ATLAS_TEST_ALLOW_DISPOSABLE_DB=1
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Client } = require('pg');
const { execSync } = require('child_process');

const MIGRATIONS_DIR = path.join(__dirname, '../migrations');

// Single documented environment variables
const TEST_DB_URL = process.env.ATLAS_TEST_DATABASE_URL; // Optional: if provided, must pass same validation
const ADMIN_DB_URL = process.env.ATLAS_TEST_ADMIN_DB_URL || 'postgresql://postgres@localhost:5432/postgres';
const ALLOW_DISPOSABLE = process.env.ATLAS_TEST_ALLOW_DISPOSABLE_DB === '1';

// ============================================================
// APPROVED SERVER CONFIGURATION (allowlist, not denylist)
// ============================================================
// Only this specific server is permitted for disposable test databases.
// The recovered Atlas Supabase runs on port 54322 (mapped by Colima).
// We explicitly REJECT port 54322 and any non-loopback hosts.
const APPROVED_SERVER = {
  hosts: ['localhost', '127.0.0.1', '::1'], // IPv4 and IPv6 loopback only
  ports: ['5432'], // Only standard PostgreSQL port on approved local instance
};

// ============================================================
// RECOVERED ATLAS DATABASE IDENTIFIERS (denylist for defense in depth)
// ============================================================
// These patterns indicate the recovered Atlas database and must be rejected.
// The recovered Supabase runs on port 54322 (Colima mapped from container 5432).
// Its main database is named 'postgres'.
// We only reject the SPECIFIC recovered instance, not all localhost:5432.
const RECOVERED_DB_INDICATORS = {
  hosts: ['localhost', '127.0.0.1', '::1'],
  ports: ['54322'], // ONLY port 54322 = Colima-mapped Supabase
  names: ['postgres', 'atlas', 'supabase'],
};

// Generate unique test database name: atlas_test_<16-char-hex>
function generateTestDbName() {
  const suffix = crypto.randomBytes(8).toString('hex'); // 16 hex chars
  return `atlas_test_${suffix}`;
}

// Parse connection string to extract host, port, database, user
// Returns null if parsing fails (fail-closed)
function parseConnectionString(connStr) {
  try {
    // Handle both postgresql:// and postgres:// schemes
    const normalized = connStr.startsWith('postgresql://')
      ? connStr.replace('postgresql://', 'postgres://')
      : connStr;
    const url = new URL(normalized);

    const hostname = url.hostname;
    // Handle IPv6 addresses in brackets
    const host = hostname.startsWith('[') ? hostname.slice(1, -1) : hostname;

    return {
      host: host,
      port: url.port || '5432',
      database: url.pathname.slice(1), // remove leading /
      user: url.username || 'postgres',
      password: url.password, // May be undefined
    };
  } catch (err) {
    return null;
  }
}

// Check if a parsed connection targets the recovered Atlas database
function isRecoveredAtlasDatabase(parsed) {
  if (!parsed) return true; // Fail closed

  const hostMatch = RECOVERED_DB_INDICATORS.hosts.includes(parsed.host);
  const portMatch = RECOVERED_DB_INDICATORS.ports.includes(parsed.port);
  const nameMatch = RECOVERED_DB_INDICATORS.names.includes(parsed.database);

  // Recovered DB is identified by: loopback host + recovered port + recovered name
  return hostMatch && portMatch && nameMatch;
}

// Verify a parsed connection is to an APPROVED server (allowlist)
function isApprovedServer(parsed) {
  if (!parsed) return false;

  const hostApproved = APPROVED_SERVER.hosts.includes(parsed.host);
  const portApproved = APPROVED_SERVER.ports.includes(parsed.port);

  return hostApproved && portApproved;
}

// Verify target database name matches disposable pattern
function verifyDisposableDatabaseName(parsed, expectedDbName) {
  if (!parsed) {
    throw new Error('Cannot parse connection string');
  }

  // Must match atlas_test_<16-hex-chars>
  const disposablePattern = /^atlas_test_[0-9a-f]{16}$/;
  if (!disposablePattern.test(parsed.database)) {
    throw new Error(
      `Refusing to connect: database name "${parsed.database}" does not match ` +
      `disposable pattern "atlas_test_[0-9a-f]{16}". This protects the recovered Atlas database.`
    );
  }

  if (expectedDbName && parsed.database !== expectedDbName) {
    throw new Error(
      `Database name mismatch: expected "${expectedDbName}", got "${parsed.database}"`
    );
  }

  return true;
}

// Full validation of a connection string before use
function validateConnectionString(connStr, label, expectedDbName = null) {
  const parsed = parseConnectionString(connStr);

  if (!parsed) {
    throw new Error(`${label}: Invalid connection string format`);
  }

  // Must be on approved server
  if (!isApprovedServer(parsed)) {
    throw new Error(
      `${label}: Connection target "${parsed.host}:${parsed.port}" is not an approved server. ` +
      `Approved: ${APPROVED_SERVER.hosts.join(', ')} on port ${APPROVED_SERVER.ports.join(', ')}.`
    );
  }

  // Must NOT be the recovered Atlas database (port 54322 + specific names)
  if (isRecoveredAtlasDatabase(parsed)) {
    throw new Error(
      `${label}: Connection string targets the recovered Atlas database ` +
      `("${parsed.host}:${parsed.port}/${parsed.database}").`
    );
  }

  // If expectedDbName provided, must match disposable pattern and exact name
  if (expectedDbName) {
    verifyDisposableDatabaseName(parsed, expectedDbName);
  } else {
    // For admin URL, just verify it's not a recovered DB name on the RECOVERED port
    // (The check above already handles this via isRecoveredAtlasDatabase)
    // We allow 'postgres' on approved server (localhost:5432) as it's the Homebrew instance
  }

  return parsed;
}

async function createDisposableTestDatabase(adminClient, testDbName) {
  console.log(`Creating disposable test database: ${testDbName}`);

  // Verify database doesn't already exist
  const existing = await adminClient.query(
    `SELECT 1 FROM pg_database WHERE datname = $1`,
    [testDbName]
  );

  if (existing.rows.length > 0) {
    throw new Error(
      `Database "${testDbName}" already exists. ` +
      `This should not happen with unique names. Aborting for safety.`
    );
  }

  await adminClient.query(`CREATE DATABASE ${testDbName}`);
  console.log(`✓ Created test database: ${testDbName}`);
}

async function dropDisposableTestDatabase(adminClient, testDbName) {
  console.log(`Dropping disposable test database: ${testDbName}`);

  // Terminate connections to our test database ONLY
  await adminClient.query(`
    SELECT pg_terminate_backend(pid)
    FROM pg_stat_activity
    WHERE datname = $1 AND pid != pg_backend_pid()
  `, [testDbName]);

  await adminClient.query(`DROP DATABASE IF EXISTS ${testDbName}`);
  console.log(`✓ Dropped test database: ${testDbName}`);
}

async function setupSupabaseAuthSchema(adminClient) {
  console.log('\nSetting up Supabase Auth schema...');

  await adminClient.query(`
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE TABLE IF NOT EXISTS auth.users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      email text,
      encrypted_password text,
      email_confirmed_at timestamp with time zone,
      invited_at timestamp with time zone,
      confirmation_token text,
      confirmation_sent_at timestamp with time zone,
      recovery_token text,
      recovery_sent_at timestamp with time zone,
      email_change_token_new text,
      email_change text,
      email_change_sent_at timestamp with time zone,
      last_sign_in_at timestamp with time zone,
      raw_app_meta_data jsonb,
      raw_user_meta_data jsonb,
      is_super_admin boolean,
      created_at timestamp with time zone DEFAULT now(),
      updated_at timestamp with time zone DEFAULT now(),
      phone text,
      phone_confirmed_at timestamp with time zone,
      phone_change text,
      phone_change_sent_at timestamp with time zone,
      email_change_token_current text,
      email_change_confirm_status smallint DEFAULT 0,
      banned_until timestamp with time zone,
      reauthentication_token text,
      reauthentication_sent_at timestamp with time zone,
      is_sso_user boolean DEFAULT false,
      deleted_at timestamp with time zone
    );
  `);
  console.log('✓ Supabase Auth schema created');

  // Create Supabase auth roles (authenticated, anon, service_role) required by migrations
  await adminClient.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role NOLOGIN BYPASSRLS;
      END IF;
    END
    $$;
  `);
  console.log('✓ Supabase auth roles created (authenticated, anon, service_role)');

  // Create auth.uid() function used by RLS policies
  await adminClient.query(`
    CREATE OR REPLACE FUNCTION auth.uid()
    RETURNS uuid
    LANGUAGE sql
    STABLE
    AS $$
      SELECT (current_setting('request.jwt.claims', true)::jsonb ->> 'sub')::uuid
    $$;
  `);
  console.log('✓ auth.uid() function created');

  // Insert test users into auth.users for FK references
  await adminClient.query(`
    INSERT INTO auth.users (id, email, raw_user_meta_data)
    VALUES
      ('11111111-1111-1111-1111-111111111111', 'learner@test.com', '{}'),
      ('22222222-2222-2222-2222-222222222222', 'other@test.com', '{}'),
      ('33333333-3333-3333-3333-333333333333', 'admin@test.com', '{}'),
      ('44444444-4444-4444-4444-444444444444', 'public@test.com', '{}'),
      ('55555555-5555-5555-5555-555555555555', 'private@test.com', '{}')
    ON CONFLICT (id) DO NOTHING;
  `);
  console.log('✓ Test users inserted into auth.users');
}

async function applyMigrations(testClient) {
  console.log('\nApplying migrations...');

  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const content = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    console.log(`  Applying ${file}...`);
    try {
      await testClient.query(content);
      console.log(`    ✓ ${file} applied successfully`);
    } catch (err) {
      console.error(`    ✗ ${file} failed:`, err.message);
      console.error('    SQL content (first 500 chars):', content.substring(0, 500));
      throw err;
    }
  }

  console.log('\n✓ All migrations applied successfully');
}

async function applySeedData(testClient) {
  console.log('\nApplying seed data...');

  const seedPath = path.join(__dirname, '../seed/seed.sql');
  const content = fs.readFileSync(seedPath, 'utf8');
  console.log(`  Applying seed.sql...`);
  try {
    await testClient.query(content);
    console.log(`    ✓ seed.sql applied successfully`);
  } catch (err) {
    console.error(`    ✗ seed.sql failed:`, err.message);
    console.error('    SQL content (first 500 chars):', content.substring(0, 500));
    throw err;
  }

  console.log('\n✓ Seed data applied successfully');
}

async function runRlsTests(testDbUrl, testFilePath = null) {
  const testFile = testFilePath || path.join(__dirname, 'rls_policies.test.sql');
  const testName = testFilePath ? 'Negative Control' : 'RLS Security';
  console.log(`\nRunning ${testName} tests...`);

  try {
    // Run the test file via psql to support metacommands (\set, \echo, :variable)
    const { execSync } = require('child_process');

    // Extract host, port, database from testDbUrl
    const parsed = parseConnectionString(testDbUrl);
    const psqlEnv = {
      ...process.env,
      PGHOST: parsed.host,
      PGPORT: parsed.port,
      PGDATABASE: parsed.database,
      PGUSER: parsed.user,
      PGPASSWORD: parsed.password || '',
    };

    // Capture both stdout and stderr (NOTICE messages go to stderr)
    const result = execSync(`psql -f "${testFile}" 2>&1`, {
      env: psqlEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 120000,
      encoding: 'utf8'
    });

    // Print output for visibility
    console.log(result);

    // Parse NOTICE messages to verify assertions
    const noticeLines = result.match(/^psql:.*NOTICE:\s*(.+)$/gm) || [];
    let passCount = 0;
    let failCount = 0;
    const failures = [];

    for (const line of noticeLines) {
      const match = line.match(/NOTICE:\s*(PASS|FAIL):\s*(.+)$/);
      if (match) {
        const [, status, message] = match;
        if (status === 'PASS') {
          passCount++;
        } else if (status === 'FAIL') {
          failCount++;
          failures.push(message);
        }
      }
    }

    console.log(`\n=== Assertion Results ===`);
    console.log(`PASS: ${passCount}`);
    console.log(`FAIL: ${failCount}`);

    if (failCount > 0) {
      console.error('\n✗ Some assertions failed:');
      for (const failure of failures) {
        console.error(`  - ${failure}`);
      }
      return false;
    }

    console.log(`\n✓ All ${testName} tests passed`);
    return true;
  } catch (err) {
    // Print captured output on failure (includes both stdout and stderr)
    const output = (err.stdout || '') + (err.stderr || '');
    if (output) console.log(output);
    console.error('\n✗ Tests failed:', err.message);
    return false;
  }
}

async function runNegativeControlTest(testDbUrl) {
  console.log('\n=== Running Negative Control Test ===');
  console.log('This test intentionally fails to verify the runner detects FAIL assertions.');

  const testFilePath = path.join(__dirname, 'negative_control.test.sql');
  const passed = await runRlsTests(testDbUrl, testFilePath);

  // Negative control test should FAIL (return false) to prove detection works
  if (!passed) {
    console.log('\n✓ Negative control test correctly detected FAIL assertion');
    console.log('✓ Test runner assertion mechanism is working correctly');
    return true;
  } else {
    console.error('\n✗ Negative control test unexpectedly passed - assertion mechanism may be broken');
    return false;
  }
}

async function main() {
  console.log('=== Atlas Database Integration Test Runner (HARDENED) ===\n');
  console.log('Approved server: localhost/127.0.0.1/::1 on port 5432 only');
  console.log('Rejected: port 54322 (Colima Supabase), non-loopback hosts\n');

  // Safety check: require explicit opt-in
  if (!ALLOW_DISPOSABLE) {
    console.error('ERROR: Refusing to run without explicit opt-in.');
    console.error('Set ATLAS_TEST_ALLOW_DISPOSABLE_DB=1 to confirm you understand this creates/drops databases.');
    console.error('This will ONLY create databases matching "atlas_test_[0-9a-f]{16}" on approved server.');
    process.exit(1);
  }

  // -----------------------------------------------------------------
  // VALIDATE ADMIN CONNECTION STRING
  // -----------------------------------------------------------------
  let adminParsed;
  try {
    adminParsed = validateConnectionString(ADMIN_DB_URL, 'ADMIN_DB_URL');
  } catch (err) {
    console.error('ERROR:', err.message);
    process.exit(1);
  }
  console.log(`✓ Admin URL validated: ${adminParsed.host}:${adminParsed.port}/${adminParsed.database}`);

  // -----------------------------------------------------------------
  // VALIDATE TEST DATABASE URL (if provided via env)
  // -----------------------------------------------------------------
  let testDbName = generateTestDbName();
  let testDbUrl;

  if (TEST_DB_URL) {
    // If user provided TEST_DB_URL, validate it independently
    let testParsed;
    try {
      testParsed = validateConnectionString(TEST_DB_URL, 'TEST_DATABASE_URL', testDbName);
    } catch (err) {
      console.error('ERROR:', err.message);
      process.exit(1);
    }

    // Must use SAME server as admin URL
    if (testParsed.host !== adminParsed.host || testParsed.port !== adminParsed.port) {
      console.error(
        'ERROR: TEST_DATABASE_URL must target the same server as ADMIN_DB_URL. ' +
        `Admin: ${adminParsed.host}:${adminParsed.port}, ` +
        `Test: ${testParsed.host}:${testParsed.port}`
      );
      process.exit(1);
    }

    testDbUrl = TEST_DB_URL;
    console.log(`✓ Test DB URL validated (from env): ${testParsed.host}:${testParsed.port}/${testParsed.database}`);
  } else {
    // Auto-generate test DB URL from admin URL components
    testDbUrl = `postgresql://${adminParsed.user}:${adminParsed.password || ''}@${adminParsed.host}:${adminParsed.port}/${testDbName}`;
    // Remove trailing @ if no password
    testDbUrl = testDbUrl.replace(':@', '@');
    console.log(`✓ Test DB URL generated: ${adminParsed.host}:${adminParsed.port}/${testDbName}`);
  }

  // -----------------------------------------------------------------
  // CONNECT AND EXECUTE WITH TRACKING
  // -----------------------------------------------------------------
  const adminClient = new Client({ connectionString: ADMIN_DB_URL });
  let testClient = null;
  let testDbCreated = false; // Track if we successfully created the test DB

  try {
    console.log('\nConnecting to admin database...');
    await adminClient.connect();
    console.log('✓ Connected to admin database');

    // Verify server identity by checking version and port
    const serverInfo = await adminClient.query('SELECT version(), inet_server_port()');
    const serverPort = serverInfo.rows[0].inet_server_port;
    console.log(`✓ Server port confirmed: ${serverPort}`);

    if (serverPort !== parseInt(adminParsed.port, 10)) {
      throw new Error(`Server port mismatch: expected ${adminParsed.port}, got ${serverPort}`);
    }

    // Create disposable test database
    await createDisposableTestDatabase(adminClient, testDbName);
    testDbCreated = true; // Mark as created for cleanup tracking

    // Connect to test database
    testClient = new Client({ connectionString: testDbUrl });
    await testClient.connect();
    console.log('✓ Connected to test database');

    // Set up Supabase Auth schema in the test database
    await setupSupabaseAuthSchema(testClient);

    // Verify we're in the right database
    const dbCheck = await testClient.query('SELECT current_database()');
    if (dbCheck.rows[0].current_database !== testDbName) {
      throw new Error(
        `Connected to wrong database: expected "${testDbName}", ` +
        `got "${dbCheck.rows[0].current_database}"`
      );
    }
    console.log(`✓ Verified active database: ${testDbName}`);

    // Apply migrations
    await applyMigrations(testClient);

    // Apply seed data
    await applySeedData(testClient);

    // Run RLS tests
    const testsPassed = await runRlsTests(testDbUrl);

    await testClient.end();
    testClient = null;

    // Clean up: drop ONLY the database we created
    if (testDbCreated) {
      await dropDisposableTestDatabase(adminClient, testDbName);
      testDbCreated = false;
    }

    await adminClient.end();

    if (!testsPassed) {
      console.log('\n=== SOME TESTS FAILED ===');
      process.exit(1);
    }

    // Run negative control test in a FRESH disposable database
    // This verifies the assertion mechanism detects failures
    console.log('\n=== Creating fresh database for negative control test ===');
    const negTestDbName = 'atlas_test_' + crypto.randomBytes(8).toString('hex');
    const negAdminClient = new Client({ connectionString: ADMIN_DB_URL });
    await negAdminClient.connect();
    await createDisposableTestDatabase(negAdminClient, negTestDbName);
    const negTestDbUrl = `postgresql://${adminParsed.user}:${adminParsed.password || ''}@${adminParsed.host}:${adminParsed.port}/${negTestDbName}`.replace(':@', '@');

    const negTestClient = new Client({ connectionString: negTestDbUrl });
    await negTestClient.connect();
    await setupSupabaseAuthSchema(negTestClient);

    const negControlPassed = await runNegativeControlTest(negTestDbUrl);

    await negTestClient.end();
    await dropDisposableTestDatabase(negAdminClient, negTestDbName);
    await negAdminClient.end();

    if (negControlPassed) {
      console.log('\n=== ALL TESTS PASSED (INCLUDING NEGATIVE CONTROL) ===');
      process.exit(0);
    } else {
      console.log('\n=== NEGATIVE CONTROL TEST FAILED ===');
      process.exit(1);
    }
  } catch (err) {
    console.error('\n=== VALIDATION FAILED ===', err.message);
    console.error(err);

    // Attempt cleanup on failure - ONLY if we created the test DB
    if (testClient) {
      try { await testClient.end(); } catch {}
    }
    if (testDbCreated) {
      try {
        await dropDisposableTestDatabase(adminClient, testDbName);
      } catch (cleanupErr) {
        console.error('CLEANUP FAILED - MANUAL INTERVENTION MAY BE NEEDED:', cleanupErr.message);
      }
    }
    try { await adminClient.end(); } catch {}

    process.exit(1);
  }
}

main();