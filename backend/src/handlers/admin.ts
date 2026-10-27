/**
 * CloudClass Lambda Handler: Admin Endpoints
 * Reference: PRD.md §6.2 & §6.7, Rules.md §4.1 & §4.14
 */

import { DatabaseClient } from '../lib/db.js';
import { User, Course, Enrollment, AuditLog, ApiResponse, UserRole } from '../lib/types.js';
import { requireAdmin, AppError, NotFoundError } from '../lib/authorize.js';
import crypto from 'node:crypto';

export interface CreateUserPayload {
  cognitoSub: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export async function handleCreateUser(
  requestingUser: User,
  payload: CreateUserPayload,
  db: DatabaseClient
): Promise<ApiResponse<User>> {
  requireAdmin(requestingUser);

  if (!payload.email || !payload.fullName || !payload.role) {
    throw new AppError('VALIDATION_ERROR', 'Missing required user fields', 400);
  }

  const id = crypto.randomUUID();
  const insertQuery = `
    INSERT INTO users (id, cognito_sub, email, full_name, role, is_active)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, cognito_sub, email, full_name, role, is_active, created_at;
  `;

  const result = await db.query<User>(insertQuery, [
    id,
    payload.cognitoSub,
    payload.email,
    payload.fullName,
    payload.role,
    true,
  ]);

  const newUser = result.rows[0]!;

  // Record audit log per Rules.md §4.14
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)`,
    [
      requestingUser.id,
      'USER_CREATED',
      'user',
      newUser.id,
      { email: newUser.email, role: newUser.role },
    ]
  );

  return { data: newUser };
}

export interface CreateCoursePayload {
  code: string;
  title: string;
  teacherId: string;
}

export async function handleCreateCourse(
  requestingUser: User,
  payload: CreateCoursePayload,
  db: DatabaseClient
): Promise<ApiResponse<Course>> {
  requireAdmin(requestingUser);

  if (!payload.code || !payload.title || !payload.teacherId) {
    throw new AppError('VALIDATION_ERROR', 'Missing required course fields', 400);
  }

  // Verify that assigned teacher exists and has teacher role
  const teacherResult = await db.query<User>(
    `SELECT id, role, is_active FROM users WHERE id = $1 LIMIT 1;`,
    [payload.teacherId]
  );

  if (teacherResult.rows.length === 0 || !teacherResult.rows[0]) {
    throw new NotFoundError('Designated teacher not found');
  }

  const teacher = teacherResult.rows[0];
  if (teacher.role !== 'teacher') {
    throw new AppError('INVALID_TEACHER', 'The assigned instructor must possess the teacher role', 400);
  }

  const id = crypto.randomUUID();
  const insertQuery = `
    INSERT INTO courses (id, code, title, teacher_id)
    VALUES ($1, $2, $3, $4)
    RETURNING id, code, title, teacher_id, created_at;
  `;

  const result = await db.query<Course>(insertQuery, [id, payload.code, payload.title, payload.teacherId]);
  const newCourse = result.rows[0]!;

  // Audit log
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)`,
    [
      requestingUser.id,
      'COURSE_CREATED',
      'course',
      newCourse.id,
      { code: newCourse.code, teacherId: newCourse.teacher_id },
    ]
  );

  return { data: newCourse };
}

export interface EnrollStudentPayload {
  courseId: string;
  studentId: string;
}

export async function handleEnrollStudent(
  requestingUser: User,
  payload: EnrollStudentPayload,
  db: DatabaseClient
): Promise<ApiResponse<Enrollment>> {
  requireAdmin(requestingUser);

  // Verify student exists and has student role
  const studentResult = await db.query<User>(
    `SELECT id, role, is_active FROM users WHERE id = $1 LIMIT 1;`,
    [payload.studentId]
  );

  if (studentResult.rows.length === 0 || !studentResult.rows[0]) {
    throw new NotFoundError('Student not found');
  }

  if (studentResult.rows[0].role !== 'student') {
    throw new AppError('INVALID_STUDENT', 'User being enrolled must possess the student role', 400);
  }

  // Verify course exists
  const courseResult = await db.query<Course>(
    `SELECT id FROM courses WHERE id = $1 LIMIT 1;`,
    [payload.courseId]
  );

  if (courseResult.rows.length === 0) {
    throw new NotFoundError('Course not found');
  }

  const insertQuery = `
    INSERT INTO enrollments (course_id, student_id)
    VALUES ($1, $2)
    RETURNING course_id, student_id, created_at;
  `;

  const result = await db.query<Enrollment>(insertQuery, [payload.courseId, payload.studentId]);
  const enrollment = result.rows[0]!;

  // Audit log
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)`,
    [
      requestingUser.id,
      'ENROLLMENT_CREATED',
      'enrollment',
      `${payload.courseId}:${payload.studentId}`,
      { courseId: payload.courseId, studentId: payload.studentId },
    ]
  );

  return { data: enrollment };
}

export async function handleGetAuditLogs(
  requestingUser: User,
  db: DatabaseClient
): Promise<ApiResponse<AuditLog[]>> {
  requireAdmin(requestingUser);

  const query = `
    SELECT id, actor_id, action, target_type, target_id, details, created_at
    FROM audit_logs
    ORDER BY created_at DESC
    LIMIT 100;
  `;
  const result = await db.query<AuditLog>(query);

  return { data: result.rows };
}
