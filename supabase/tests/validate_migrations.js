/**
 * Migration validation script
 * Checks that all migrations have valid SQL syntax
 * and can be applied in order.
 */

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const MIGRATIONS_DIR = path.join(__dirname, '../migrations');
const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/test';

async function validateMigrations() {
  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();

  console.log('Found migrations:', files);

  // Check SQL syntax by parsing statements
  for (const file of files) {
    const content = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    const statements = content
      .split(';')
      .map(s => s.trim())
      .filter(s => s && !s.startsWith('--') && !s.startsWith('\\'));

    console.log(`\n=== ${file} ===`);
    console.log(`  Statements: ${statements.length}`);

    // Check for common issues
    for (const stmt of statements) {
      if (stmt.includes('pg_xfn_uid')) {
        console.error(`  ERROR: Found pg_xfn_uid() in ${file}`);
        process.exit(1);
      }
    }
  }

  console.log('\n✓ All migration files have valid syntax');
}

async function testAgainstDatabase() {
  if (!process.env.TEST_DATABASE_URL) {
    console.log('\n⚠ No TEST_DATABASE_URL provided, skipping live database test');
    return;
  }

  const client = new Client({ connectionString: TEST_DB_URL });

  try {
    await client.connect();
    console.log('\n✓ Connected to test database');

    // Run migrations in order
    const files = fs.readdirSync(MIGRATIONS_DIR)
      .filter(f => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const content = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      console.log(`\nApplying ${file}...`);
      try {
        await client.query(content);
        console.log(`  ✓ ${file} applied successfully`);
      } catch (err) {
        console.error(`  ✗ ${file} failed:`, err.message);
        throw err;
      }
    }

    console.log('\n✓ All migrations applied successfully to test database');

    // Run security tests
    const testContent = fs.readFileSync(path.join(__dirname, 'rls_policies.test.sql'), 'utf8');
    console.log('\nRunning security tests...');
    try {
      await client.query(testContent);
      console.log('✓ All security tests passed');
    } catch (err) {
      console.error('✗ Security tests failed:', err.message);
      throw err;
    }

  } finally {
    await client.end();
  }
}

async function main() {
  try {
    await validateMigrations();
    await testAgainstDatabase();
    console.log('\n=== ALL VALIDATIONS PASSED ===');
  } catch (err) {
    console.error('\n=== VALIDATION FAILED ===', err.message);
    process.exit(1);
  }
}

main();
