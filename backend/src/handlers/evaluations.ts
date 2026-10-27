/**
 * CloudClass Evaluation & Grading Route Handlers
 * Reference: Architecture.md §7, PRD.md §6.5 & §6.6, Rules.md §4.7
 * 
 * Invariants:
 * 1. Only designated course teachers can grade and publish evaluations (FR-EVL-01, FR-EVL-03, FR-EVL-04).
 * 2. Marks must be numeric, >= 0 and <= assignment.max_marks (validateMarks).
 * 3. Draft evaluations are saved with published_at = NULL.
 * 4. MANDATORY SECURITY INVARIANT: Unpublished evaluations MUST NEVER be returned to students (FR-RES-02, Rules §4.7).
 * 5. All grading and publishing actions write tamper-evident audit logs (FR-AUD-01).
 */

import { DatabaseClient } from '../lib/db.js';
import {
  User,
  Evaluation,
  ApiResponse,
  StudentResultItem,
  SaveEvaluationPayload,
} from '../lib/types.js';
import {
  requireRole,
  requireCourseTeacher,
  filterEvaluationForStudent,
  NotFoundError,
  ForbiddenError,
} from '../lib/authorize.js';
import { validateMarks } from '../lib/validation.js';

interface SubmissionWithContext {
  id: string;
  assignment_id: string;
  student_id: string;
  latest_version: number;
  is_late: boolean;
  created_at: string;
  course_id: string;
  max_marks: number;
  teacher_id: string;
}

/**
 * 1. Save or update draft marks and feedback (PRD.md FR-EVL-03)
 * Optionally publish immediately if publishNow is true.
 */
export async function handleSaveDraftEvaluation(
  requestingUser: User,
  submissionId: string,
  payload: SaveEvaluationPayload,
  db: DatabaseClient
): Promise<ApiResponse<Evaluation>> {
  requireRole(requestingUser, 'teacher');

  // Load submission and verify course assignment context
  const subResult = await db.query<SubmissionWithContext>(
    `SELECT s.id, s.assignment_id, s.student_id, s.latest_version, s.is_late, s.created_at,
            a.course_id, a.max_marks, c.teacher_id
     FROM submissions s
     JOIN assignments a ON a.id = s.assignment_id
     JOIN courses c ON c.id = a.course_id
     WHERE s.id = $1
     LIMIT 1;`,
    [submissionId]
  );

  if (subResult.rows.length === 0 || !subResult.rows[0]) {
    throw new NotFoundError('Submission not found');
  }

  const sub = subResult.rows[0];

  // Verify that the teacher owns this course
  requireCourseTeacher(requestingUser, sub.teacher_id);

  // Validate marks range (0 <= marks <= max_marks)
  validateMarks(payload.marks, sub.max_marks);

  const now = new Date().toISOString();
  const publishedAt = payload.publishNow ? now : null;

  // Upsert evaluation record
  const evalQuery = `
    INSERT INTO evaluations (submission_id, marks, feedback, graded_by, published_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6)
    ON CONFLICT (submission_id)
    DO UPDATE SET
      marks = EXCLUDED.marks,
      feedback = EXCLUDED.feedback,
      graded_by = EXCLUDED.graded_by,
      published_at = COALESCE(EXCLUDED.published_at, evaluations.published_at),
      updated_at = EXCLUDED.updated_at
    RETURNING id, submission_id, marks, feedback, graded_by, published_at, updated_at;
  `;

  const evalResult = await db.query<Evaluation>(evalQuery, [
    submissionId,
    payload.marks,
    payload.feedback || null,
    requestingUser.id,
    publishedAt,
    now,
  ]);

  const savedEval = evalResult.rows[0];
  if (!savedEval) {
    throw new Error('Failed to record evaluation in database');
  }

  // Record audit log
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)`,
    [
      requestingUser.id,
      payload.publishNow ? 'GRADE_PUBLISHED' : 'GRADE_DRAFT_SAVED',
      'evaluation',
      savedEval.id,
      {
        submission_id: submissionId,
        assignment_id: sub.assignment_id,
        marks: payload.marks,
        is_published: !!publishedAt,
      },
    ]
  );

  return { data: savedEval };
}

export interface PublishGradesPayload {
  submissionIds?: string[];
}

export interface PublishGradesResult {
  publishedCount: number;
  evaluations: Evaluation[];
}

/**
 * 2. Publish grades for an assignment (PRD.md FR-EVL-04)
 * Supports publishing all draft evaluations for the assignment, or a specified subset.
 */
export async function handlePublishGrades(
  requestingUser: User,
  assignmentId: string,
  payload: PublishGradesPayload | undefined,
  db: DatabaseClient
): Promise<ApiResponse<PublishGradesResult>> {
  requireRole(requestingUser, 'teacher');

  // Verify assignment and course ownership
  const asgResult = await db.query<{ id: string; course_id: string; teacher_id: string }>(
    `SELECT a.id, a.course_id, c.teacher_id
     FROM assignments a
     JOIN courses c ON c.id = a.course_id
     WHERE a.id = $1
     LIMIT 1;`,
    [assignmentId]
  );

  if (asgResult.rows.length === 0 || !asgResult.rows[0]) {
    throw new NotFoundError('Assignment not found');
  }

  const asg = asgResult.rows[0];
  requireCourseTeacher(requestingUser, asg.teacher_id);

  const now = new Date().toISOString();
  let updatedRows: Evaluation[] = [];

  if (payload?.submissionIds && payload.submissionIds.length > 0) {
    const updateQuery = `
      UPDATE evaluations
      SET published_at = $1, updated_at = $1
      WHERE submission_id = ANY($2)
      AND published_at IS NULL
      RETURNING id, submission_id, marks, feedback, graded_by, published_at, updated_at;
    `;
    const updateResult = await db.query<Evaluation>(updateQuery, [now, payload.submissionIds]);
    updatedRows = updateResult.rows;
  } else {
    const updateQuery = `
      UPDATE evaluations
      SET published_at = $1, updated_at = $1
      WHERE submission_id IN (
        SELECT id FROM submissions WHERE assignment_id = $2
      )
      AND published_at IS NULL
      RETURNING id, submission_id, marks, feedback, graded_by, published_at, updated_at;
    `;
    const updateResult = await db.query<Evaluation>(updateQuery, [now, assignmentId]);
    updatedRows = updateResult.rows;
  }

  // Record audit log
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)`,
    [
      requestingUser.id,
      'GRADES_BULK_PUBLISHED',
      'assignment',
      assignmentId,
      {
        published_count: updatedRows.length,
        submission_ids: updatedRows.map((e) => e.submission_id),
      },
    ]
  );

  return {
    data: {
      publishedCount: updatedRows.length,
      evaluations: updatedRows,
    },
  };
}

/**
 * 3. Retrieve evaluation for a specific submission (Teacher/Admin or Student view)
 */
export async function handleGetSubmissionEvaluation(
  requestingUser: User,
  submissionId: string,
  db: DatabaseClient
): Promise<ApiResponse<Evaluation | null>> {
  // Load submission context
  const subResult = await db.query<SubmissionWithContext>(
    `SELECT s.id, s.assignment_id, s.student_id, s.latest_version, s.is_late, s.created_at,
            a.course_id, a.max_marks, c.teacher_id
     FROM submissions s
     JOIN assignments a ON a.id = s.assignment_id
     JOIN courses c ON c.id = a.course_id
     WHERE s.id = $1
     LIMIT 1;`,
    [submissionId]
  );

  if (subResult.rows.length === 0 || !subResult.rows[0]) {
    throw new NotFoundError('Submission not found');
  }

  const sub = subResult.rows[0];

  // Access validation:
  // - Student: can only view if they are the submission owner
  // - Teacher: can only view if they are the course teacher
  // - Admin: can view
  if (requestingUser.role === 'student' && requestingUser.id !== sub.student_id) {
    throw new ForbiddenError('Students cannot access evaluations for other students');
  }

  if (requestingUser.role === 'teacher' && requestingUser.id !== sub.teacher_id) {
    throw new ForbiddenError('Teachers cannot access evaluations for other courses');
  }

  const evalResult = await db.query<Evaluation>(
    `SELECT id, submission_id, marks, feedback, graded_by, published_at, updated_at
     FROM evaluations
     WHERE submission_id = $1
     LIMIT 1;`,
    [submissionId]
  );

  const rawEvaluation = evalResult.rows[0] || null;

  // CRITICAL SECURITY INVARIANT: Filter draft evaluations for students
  const filtered = filterEvaluationForStudent(rawEvaluation, requestingUser.role);
  return { data: filtered };
}

/**
 * 4. Retrieve student results for all enrolled courses (PRD.md FR-RES-01, FR-RES-02)
 * Strictly joins ONLY published evaluations (published_at IS NOT NULL).
 */
export async function handleGetStudentResults(
  requestingUser: User,
  db: DatabaseClient,
  courseIdFilter?: string
): Promise<ApiResponse<StudentResultItem[]>> {
  requireRole(requestingUser, 'student');

  const query = `
    SELECT
      a.id as assignment_id,
      a.title as assignment_title,
      a.max_marks,
      a.deadline_at,
      c.id as course_id,
      c.code as course_code,
      c.title as course_title,
      s.id as submission_id,
      s.latest_version,
      s.is_late,
      s.created_at as submitted_at,
      e.marks,
      e.feedback,
      e.published_at,
      u.full_name as grader_name
    FROM assignments a
    JOIN courses c ON a.course_id = c.id
    JOIN enrollments en ON c.id = en.course_id AND en.student_id = $1
    LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = $1
    LEFT JOIN evaluations e ON e.submission_id = s.id AND e.published_at IS NOT NULL
    LEFT JOIN users u ON e.graded_by = u.id
    WHERE a.status = 'published'
    ${courseIdFilter ? 'AND c.id = $2' : ''}
    ORDER BY a.deadline_at DESC;
  `;

  const params = courseIdFilter ? [requestingUser.id, courseIdFilter] : [requestingUser.id];
  const result = await db.query<StudentResultItem>(query, params);

  // Additional defense-in-depth sanitization:
  // Guarantee that if published_at is null, marks and feedback are strictly null
  const sanitized = result.rows.map((row) => {
    if (!row.published_at) {
      return {
        ...row,
        marks: null,
        feedback: null,
        published_at: null,
        grader_name: null,
      };
    }
    return row;
  });

  return { data: sanitized };
}
