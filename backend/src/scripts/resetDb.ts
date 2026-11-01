/**
 * CloudClass Database Reset Script
 * Cleans and re-initializes the SQLite database with seed accounts and courses.
 */

import path from 'node:path';
import fs from 'node:fs';
import { getSqliteDb, closeSqliteDb } from '../lib/sqliteDb.js';

const DATA_DIR = path.resolve(process.cwd(), 'backend', 'data');
const DB_PATH = path.join(DATA_DIR, 'cloudclass.db');

export function resetDatabase(): void {
  console.log('Resetting CloudClass SQLite database...');
  closeSqliteDb();

  if (fs.existsSync(DB_PATH)) {
    fs.unlinkSync(DB_PATH);
    console.log(`Deleted database file: ${DB_PATH}`);
  }

  // Calling getSqliteDb re-creates tables and seeds default records
  getSqliteDb();
  console.log('Database successfully re-initialized and seeded with default accounts:');
  console.log('  • Admin:   admin@cloudclass.edu (Password: Passcode123!)');
  console.log('  • Teacher: pratham@cloudclass.edu (Password: Passcode123!)');
  console.log('  • Student: vasundhara@cloudclass.edu (Password: Passcode123!)');
  console.log('  • Student: aarav@cloudclass.edu (Password: Passcode123!)');
}

if (process.argv[1] && (process.argv[1].endsWith('resetDb.js') || process.argv[1].endsWith('resetDb.ts'))) {
  resetDatabase();
}

