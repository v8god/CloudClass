/**
 * CloudClass Database Connection & Query Helper
 * Reference: Architecture.md §6 & §9, Rules.md §4.2, §4.12, §6.4
 * 
 * Rules:
 * - Parameterized queries only. No string-concatenated SQL.
 * - Never leak SQL errors or stack traces to clients.
 * - Connection reuse across Lambda invocations.
 */

import pg from 'pg';
import { AppError } from './authorize.js';

const { Pool } = pg;

let pool: pg.Pool | null = null;

export interface QueryResult<T> {
  rows: T[];
  rowCount: number;
}

export interface DatabaseClient {
  query<T = unknown>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
}

export function getDatabasePool(): pg.Pool {
  if (!pool) {
    if (process.env.DATABASE_URL) {
      pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      });
    } else {
      pool = new Pool({
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432', 10),
        database: process.env.DB_NAME || 'cloudclass',
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || 'postgres',
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
        max: 5, // Keep small pool for serverless execution per Architecture.md §9
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
      });
    }

    pool.on('error', (err) => {
      console.error('Unexpected error on idle database client', err);
    });
  }
  return pool;
}

/**
 * Default production PostgreSQL client.
 */
export const postgresClient: DatabaseClient = {
  async query<T = unknown>(
    text: string,
    params: unknown[] = []
  ): Promise<QueryResult<T>> {
    const clientPool = getDatabasePool();
    try {
      const result = await clientPool.query(text, params);
      return {
        rows: result.rows as T[],
        rowCount: result.rowCount || 0,
      };
    } catch (err: unknown) {
      console.error('Database query error:', {
        queryText: text,
        error: err instanceof Error ? err.message : String(err),
      });
      // Never leak database errors to client
      throw new AppError(
        'DATABASE_ERROR',
        'An unexpected database error occurred. Please try again.',
        500
      );
    }
  },
};

/**
 * Execute a parameterized query with safe error handling using default client.
 */
export async function executeQuery<T = unknown>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  return postgresClient.query<T>(text, params);
}

export function getDatabaseClient(): DatabaseClient {
  return postgresClient;
}

