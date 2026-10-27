/**
 * CloudClass Lambda Handler: Course Queries
 * Reference: PRD.md FR-CRS-03, Architecture.md §7
 * 
 * Rule: Users see only courses they belong to (FR-CRS-03)
 */

import { DatabaseClient } from '../lib/db.js';
import { User, Course, ApiResponse } from '../lib/types.js';
import { requireRole } from '../lib/authorize.js';

export async function handleGetCourses(
  requestingUser: User,
  db: DatabaseClient
): Promise<ApiResponse<Course[]>> {
  requireRole(requestingUser, 'student', 'teacher', 'admin');

  if (requestingUser.role === 'admin') {
    // Admin sees all courses
    const query = `
      SELECT c.id, c.code, c.title, c.teacher_id, c.created_at, u.full_name as teacher_name
      FROM courses c
      JOIN users u ON u.id = c.teacher_id
      ORDER BY c.code ASC;
    `;
    const result = await db.query<Course>(query);
    return { data: result.rows };
  }

  if (requestingUser.role === 'teacher') {
    // Teacher sees courses they manage
    const query = `
      SELECT c.id, c.code, c.title, c.teacher_id, c.created_at
      FROM courses c
      WHERE c.teacher_id = $1
      ORDER BY c.code ASC;
    `;
    const result = await db.query<Course>(query, [requestingUser.id]);
    return { data: result.rows };
  }

  // Student sees only courses they are enrolled in
  const query = `
    SELECT c.id, c.code, c.title, c.teacher_id, c.created_at
    FROM courses c
    JOIN enrollments e ON e.course_id = c.id
    WHERE e.student_id = $1
    ORDER BY c.code ASC;
  `;
  const result = await db.query<Course>(query, [requestingUser.id]);
  return { data: result.rows };
}
