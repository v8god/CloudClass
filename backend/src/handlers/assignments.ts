/**
 * CloudClass Lambda Handler: Assignment Management
 * Reference: PRD.md §6.3, Architecture.md §7, Rules.md §4.1
 */

import { DatabaseClient } from '../lib/db.js';
import { User, Assignment, Course, ApiResponse, LatePolicy } from '../lib/types.js';
import {
  requireRole,
  requireCourseTeacher,
  requireEnrolledStudent,
  requirePublishedAssignment,
  AppError,
  NotFoundError,
} from '../lib/authorize.js';
import {
  DEFAULT_ALLOWED_FILE_TYPES,
  DEFAULT_MAX_FILE_SIZE_BYTES,
} from '../lib/validation.js';
import crypto from 'node:crypto';

export interface CreateAssignmentPayload {
  courseId: string;
  title: string;
  description?: string;
  deadlineAt: string; // ISO
  maxMarks: number;
  latePolicy?: LatePolicy;
  allowedTypes?: string[];
  maxSizeBytes?: number;
  publishImmediately?: boolean;
}

export async function handleCreateAssignment(
  requestingUser: User,
  payload: CreateAssignmentPayload,
  db: DatabaseClient
): Promise<ApiResponse<Assignment>> {
  requireRole(requestingUser, 'teacher');

  if (!payload.title || !payload.courseId || !payload.deadlineAt || !payload.maxMarks) {
    throw new AppError('VALIDATION_ERROR', 'Missing required assignment fields', 400);
  }

  // Load course and verify teacher owns it
  const courseResult = await db.query<Course>(`SELECT id, teacher_id FROM courses WHERE id = $1 LIMIT 1;`, [
    payload.courseId,
  ]);

  if (courseResult.rows.length === 0 || !courseResult.rows[0]) {
    throw new NotFoundError('Course not found');
  }

  const course = courseResult.rows[0];
  requireCourseTeacher(requestingUser, course.teacher_id);

  if (payload.maxMarks <= 0) {
    throw new AppError('INVALID_MARKS', 'Maximum marks must be greater than zero', 400);
  }

  const id = crypto.randomUUID();
  const status = payload.publishImmediately ? 'published' : 'draft';
  const publishedAt = payload.publishImmediately ? new Date().toISOString() : null;
  const allowedTypes = payload.allowedTypes || DEFAULT_ALLOWED_FILE_TYPES;
  const maxSizeBytes = payload.maxSizeBytes || DEFAULT_MAX_FILE_SIZE_BYTES;
  const latePolicy = payload.latePolicy || 'accept_flag';

  const insertQuery = `
    INSERT INTO assignments (
      id, course_id, title, description, deadline_at, max_marks,
      late_policy, allowed_types, max_size_bytes, status, published_at, created_by
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    RETURNING id, course_id, title, description, deadline_at, max_marks,
              late_policy, allowed_types, max_size_bytes, status, published_at, created_by, created_at;
  `;

  const result = await db.query<Assignment>(insertQuery, [
    id,
    payload.courseId,
    payload.title,
    payload.description || null,
    payload.deadlineAt,
    payload.maxMarks,
    latePolicy,
    allowedTypes,
    maxSizeBytes,
    status,
    publishedAt,
    requestingUser.id,
  ]);

  const newAssignment = result.rows[0]!;

  // Audit log
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)`,
    [
      requestingUser.id,
      status === 'published' ? 'ASSIGNMENT_PUBLISHED' : 'ASSIGNMENT_DRAFTED',
      'assignment',
      newAssignment.id,
      { courseId: newAssignment.course_id, title: newAssignment.title },
    ]
  );

  return { data: newAssignment };
}

export async function handlePublishAssignment(
  requestingUser: User,
  assignmentId: string,
  db: DatabaseClient
): Promise<ApiResponse<Assignment>> {
  requireRole(requestingUser, 'teacher');

  const asgResult = await db.query<Assignment>(
    `SELECT id, course_id, status FROM assignments WHERE id = $1 LIMIT 1;`,
    [assignmentId]
  );

  if (asgResult.rows.length === 0 || !asgResult.rows[0]) {
    throw new NotFoundError('Assignment not found');
  }

  const assignment = asgResult.rows[0];

  // Verify teacher teaches the course
  const courseResult = await db.query<Course>(`SELECT teacher_id FROM courses WHERE id = $1 LIMIT 1;`, [
    assignment.course_id,
  ]);
  const course = courseResult.rows[0];
  if (!course) throw new NotFoundError('Associated course not found');

  requireCourseTeacher(requestingUser, course.teacher_id);

  const updateQuery = `
    UPDATE assignments
    SET status = 'published', published_at = now()
    WHERE id = $1
    RETURNING id, course_id, title, description, deadline_at, max_marks,
              late_policy, allowed_types, max_size_bytes, status, published_at, created_by, created_at;
  `;

  const updatedResult = await db.query<Assignment>(updateQuery, [assignmentId]);
  const publishedAsg = updatedResult.rows[0]!;

  // Audit log
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)`,
    [
      requestingUser.id,
      'ASSIGNMENT_PUBLISHED',
      'assignment',
      publishedAsg.id,
      { title: publishedAsg.title },
    ]
  );

  return { data: publishedAsg };
}

export async function handleGetCourseAssignments(
  requestingUser: User,
  courseId: string,
  db: DatabaseClient
): Promise<ApiResponse<Assignment[]>> {
  if (requestingUser.role === 'student') {
    // Check enrollment
    const enrollmentResult = await db.query(
      `SELECT 1 FROM enrollments WHERE course_id = $1 AND student_id = $2 LIMIT 1;`,
      [courseId, requestingUser.id]
    );
    requireEnrolledStudent(requestingUser, enrollmentResult.rows.length > 0);

    // Students ONLY see published assignments (FR-ASG-02)
    const query = `
      SELECT id, course_id, title, description, deadline_at, max_marks,
             late_policy, allowed_types, max_size_bytes, status, published_at, created_by, created_at
      FROM assignments
      WHERE course_id = $1 AND status = 'published'
      ORDER BY deadline_at ASC;
    `;
    const result = await db.query<Assignment>(query, [courseId]);
    return { data: result.rows };
  }

  if (requestingUser.role === 'teacher') {
    const courseResult = await db.query<Course>(`SELECT teacher_id FROM courses WHERE id = $1 LIMIT 1;`, [
      courseId,
    ]);
    const course = courseResult.rows[0];
    if (!course) throw new NotFoundError('Course not found');
    requireCourseTeacher(requestingUser, course.teacher_id);

    // Teachers see all assignments (draft + published)
    const query = `
      SELECT id, course_id, title, description, deadline_at, max_marks,
             late_policy, allowed_types, max_size_bytes, status, published_at, created_by, created_at
      FROM assignments
      WHERE course_id = $1
      ORDER BY deadline_at ASC;
    `;
    const result = await db.query<Assignment>(query, [courseId]);
    return { data: result.rows };
  }

  // Admin
  const query = `
    SELECT id, course_id, title, description, deadline_at, max_marks,
           late_policy, allowed_types, max_size_bytes, status, published_at, created_by, created_at
    FROM assignments
    WHERE course_id = $1
    ORDER BY deadline_at ASC;
  `;
  const result = await db.query<Assignment>(query, [courseId]);
  return { data: result.rows };
}

export async function handleGetAssignment(
  requestingUser: User,
  assignmentId: string,
  db: DatabaseClient
): Promise<ApiResponse<Assignment>> {
  const query = `
    SELECT id, course_id, title, description, deadline_at, max_marks,
           late_policy, allowed_types, max_size_bytes, status, published_at, created_by, created_at
    FROM assignments
    WHERE id = $1
    LIMIT 1;
  `;
  const result = await db.query<Assignment>(query, [assignmentId]);

  if (result.rows.length === 0 || !result.rows[0]) {
    throw new NotFoundError('Assignment not found');
  }

  const assignment = result.rows[0];

  if (requestingUser.role === 'student') {
    // Check enrollment
    const enrollmentResult = await db.query(
      `SELECT 1 FROM enrollments WHERE course_id = $1 AND student_id = $2 LIMIT 1;`,
      [assignment.course_id, requestingUser.id]
    );
    requireEnrolledStudent(requestingUser, enrollmentResult.rows.length > 0);

    // Enforce publication check
    requirePublishedAssignment(assignment.status, 'student');
  } else if (requestingUser.role === 'teacher') {
    const courseResult = await db.query<Course>(`SELECT teacher_id FROM courses WHERE id = $1 LIMIT 1;`, [
      assignment.course_id,
    ]);
    const course = courseResult.rows[0];
    if (course) {
      requireCourseTeacher(requestingUser, course.teacher_id);
    }
  }

  return { data: assignment };
}
