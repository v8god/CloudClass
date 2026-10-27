/**
 * CloudClass Lambda Handler: GET /me
 * Reference: PRD.md §6.1, Architecture.md §5 & §7
 */

import { DatabaseClient } from '../lib/db.js';
import { User, ApiResponse } from '../lib/types.js';
import { UnauthorizedError } from '../lib/authorize.js';

export interface GetMeParams {
  cognitoSub: string;
}

export async function handleGetMe(
  params: GetMeParams,
  db: DatabaseClient
): Promise<ApiResponse<User>> {
  if (!params.cognitoSub) {
    throw new UnauthorizedError('Cognito identity token missing');
  }

  // Load user role and profile from the database (Architecture.md §5)
  const query = `
    SELECT id, cognito_sub, email, full_name, role, is_active, created_at
    FROM users
    WHERE cognito_sub = $1
    LIMIT 1;
  `;
  const result = await db.query<User>(query, [params.cognitoSub]);

  if (result.rows.length === 0 || !result.rows[0]) {
    throw new UnauthorizedError('User account not registered in CloudClass portal');
  }

  const user = result.rows[0];
  if (!user.is_active) {
    throw new UnauthorizedError('User account has been deactivated by administrator');
  }

  return {
    data: user,
  };
}
