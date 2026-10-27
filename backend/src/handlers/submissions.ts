/**
 * CloudClass Lambda Handler: Submissions Management
 * Reference: PRD.md §6.4, Architecture.md §4.4 & §8, Rules.md §4.3–§4.7
 */

import { DatabaseClient } from '../lib/db.js';
import { StorageService, generateSubmissionS3Key } from '../lib/s3.js';
import {
  User,
  Assignment,
  Course,
  Submission,
  SubmissionVersion,
  Evaluation,
  SubmissionReceipt,
  ApiResponse,
  PresignedUploadResponse,
  PresignedDownloadResponse,
} from '../lib/types.js';
import {
  requireRole,
  requireCourseTeacher,
  requireEnrolledStudent,
  requireSubmissionOwnerOrTeacher,
  assertStudentCannotAccessOtherSubmission,
  filterEvaluationForStudent,
  AppError,
  NotFoundError,
} from '../lib/authorize.js';
import { validateUploadEligibility } from '../lib/validation.js';
import crypto from 'node:crypto';

export interface RequestUploadPayload {
  filename: string;
  contentType: string;
  sizeBytes: number;
}

/**
 * 1. Request direct S3 presigned PUT URL (PRD.md FR-SUB-01)
 */
export async function handleRequestUpload(
  requestingUser: User,
  assignmentId: string,
  payload: RequestUploadPayload,
  db: DatabaseClient,
  storage: StorageService
): Promise<ApiResponse<PresignedUploadResponse>> {
  requireRole(requestingUser, 'student');

  // Load assignment
  const asgResult = await db.query<Assignment>(
    `SELECT id, course_id, title, deadline_at, late_policy, allowed_types, max_size_bytes, status
     FROM assignments WHERE id = $1 LIMIT 1;`,
    [assignmentId]
  );

  if (asgResult.rows.length === 0 || !asgResult.rows[0]) {
    throw new NotFoundError('Assignment not found');
  }

  const assignment = asgResult.rows[0];

  // Verify enrollment in course
  const enrollmentResult = await db.query(
    `SELECT 1 FROM enrollments WHERE course_id = $1 AND student_id = $2 LIMIT 1;`,
    [assignment.course_id, requestingUser.id]
  );
  requireEnrolledStudent(requestingUser, enrollmentResult.rows.length > 0);

  // Validate business rules (file type, size, deadline policy)
  validateUploadEligibility(
    assignment,
    payload.filename,
    payload.contentType,
    payload.sizeBytes,
    new Date()
  );

  // Check if a prior submission exists to determine version
  const existingSubResult = await db.query<Submission>(
    `SELECT id, latest_version FROM submissions WHERE assignment_id = $1 AND student_id = $2 LIMIT 1;`,
    [assignment.id, requestingUser.id]
  );

  const existingSub = existingSubResult.rows[0];
  const submissionId = existingSub ? existingSub.id : crypto.randomUUID();
  const nextVersion = existingSub ? existingSub.latest_version + 1 : 1;

  // Generate backend-controlled S3 key (Rules.md §4.5)
  const s3Key = generateSubmissionS3Key({
    courseId: assignment.course_id,
    assignmentId: assignment.id,
    studentId: requestingUser.id,
    submissionId,
    version: nextVersion,
  });

  // Generate presigned PUT URL (expires in <= 5 min)
  const presigned = await storage.createPresignedPutUrl(s3Key, payload.contentType);

  return {
    data: {
      upload_url: presigned.uploadUrl,
      s3_key: s3Key,
      expires_in_seconds: presigned.expiresIn,
      draft_submission_id: submissionId,
    },
  };
}

export interface FinalizeSubmissionPayload {
  draftSubmissionId: string;
  assignmentId: string;
  s3Key: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
}

/**
 * 2. Finalize submission after direct S3 upload (PRD.md FR-SUB-03 & FR-SUB-04)
 */
export async function handleFinalizeSubmission(
  requestingUser: User,
  payload: FinalizeSubmissionPayload,
  db: DatabaseClient,
  storage: StorageService
): Promise<ApiResponse<SubmissionReceipt>> {
  requireRole(requestingUser, 'student');

  // Verify object existence in private S3 storage (HEAD verification)
  const head = await storage.verifyObjectExists(payload.s3Key);
  if (!head.exists) {
    throw new AppError(
      'OBJECT_NOT_FOUND',
      'The uploaded file was not found in storage. Ensure browser direct upload completed successfully.',
      400
    );
  }

  // Load assignment for deadline check
  const asgResult = await db.query<Assignment>(
    `SELECT id, course_id, deadline_at, late_policy, max_marks FROM assignments WHERE id = $1 LIMIT 1;`,
    [payload.assignmentId]
  );
  if (asgResult.rows.length === 0 || !asgResult.rows[0]) {
    throw new NotFoundError('Assignment not found');
  }
  const assignment = asgResult.rows[0];

  const now = new Date();
  const deadline = new Date(assignment.deadline_at);
  const isLate = now.getTime() > deadline.getTime();

  if (isLate && assignment.late_policy === 'block') {
    throw new AppError(
      'LATE_SUBMISSION_BLOCKED',
      'The deadline has passed and late submissions are blocked for this assignment.',
      400
    );
  }

  // Check if prior submission exists
  const existingSubResult = await db.query<Submission>(
    `SELECT id, latest_version FROM submissions WHERE assignment_id = $1 AND student_id = $2 LIMIT 1;`,
    [payload.assignmentId, requestingUser.id]
  );

  const existingSub = existingSubResult.rows[0];
  const nextVersion = existingSub ? existingSub.latest_version + 1 : 1;
  const submissionId = existingSub ? existingSub.id : payload.draftSubmissionId;

  // Insert or update submission row
  const subQuery = `
    INSERT INTO submissions (id, assignment_id, student_id, latest_version, is_late, created_at)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, assignment_id, student_id, latest_version, is_late, created_at;
  `;
  await db.query(subQuery, [
    submissionId,
    payload.assignmentId,
    requestingUser.id,
    nextVersion,
    isLate,
    now.toISOString(),
  ]);

  // Insert immutable submission version record
  const versionId = crypto.randomUUID();
  const versionQuery = `
    INSERT INTO submission_versions (id, submission_id, version, s3_key, original_filename, content_type, size_bytes, submitted_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING id, submission_id, version, s3_key, original_filename, content_type, size_bytes, submitted_at;
  `;
  await db.query(versionQuery, [
    versionId,
    submissionId,
    nextVersion,
    payload.s3Key,
    payload.filename,
    payload.contentType,
    payload.sizeBytes,
    now.toISOString(),
  ]);

  // Record audit log
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)`,
    [
      requestingUser.id,
      'SUBMISSION_FINALIZED',
      'submission',
      submissionId,
      {
        assignmentId: payload.assignmentId,
        version: nextVersion,
        filename: payload.filename,
        isLate,
      },
    ]
  );

  const receipt: SubmissionReceipt = {
    receipt_id: crypto.randomUUID(),
    submission_id: submissionId,
    assignment_id: payload.assignmentId,
    version: nextVersion,
    original_filename: payload.filename,
    size_bytes: payload.sizeBytes,
    submitted_at: now.toISOString(),
    is_late: isLate,
    status: isLate ? 'late' : 'submitted',
    s3_key: payload.s3Key,
  };

  return { data: receipt };
}

export interface MySubmissionResponse {
  submission: Submission | null;
  versions: SubmissionVersion[];
  evaluation: Evaluation | null;
}

/**
 * 3. Retrieve student's own submission and version history (PRD.md FR-SUB-06)
 */
export async function handleGetMySubmission(
  requestingUser: User,
  assignmentId: string,
  db: DatabaseClient
): Promise<ApiResponse<MySubmissionResponse>> {
  requireRole(requestingUser, 'student');

  const subResult = await db.query<Submission>(
    `SELECT id, assignment_id, student_id, latest_version, is_late, created_at
     FROM submissions WHERE assignment_id = $1 AND student_id = $2 LIMIT 1;`,
    [assignmentId, requestingUser.id]
  );

  if (subResult.rows.length === 0 || !subResult.rows[0]) {
    return {
      data: {
        submission: null,
        versions: [],
        evaluation: null,
      },
    };
  }

  const submission = subResult.rows[0];

  // Load versions
  const versionsResult = await db.query<SubmissionVersion>(
    `SELECT id, submission_id, version, s3_key, original_filename, content_type, size_bytes, submitted_at
     FROM submission_versions WHERE submission_id = $1 ORDER BY version DESC;`,
    [submission.id]
  );

  // Load evaluation, strictly filtering draft evaluations for students per Rules.md §4.7
  const evalResult = await db.query<Evaluation>(
    `SELECT id, submission_id, marks, feedback, graded_by, published_at, updated_at
     FROM evaluations WHERE submission_id = $1 LIMIT 1;`,
    [submission.id]
  );

  const rawEvaluation = evalResult.rows[0] || null;
  const filteredEvaluation = filterEvaluationForStudent(rawEvaluation, 'student');

  return {
    data: {
      submission,
      versions: versionsResult.rows,
      evaluation: filteredEvaluation,
    },
  };
}

/**
 * 4. Download submitted file via presigned GET (PRD.md FR-SUB-07, FR-EVL-02)
 */
export async function handleDownloadSubmission(
  requestingUser: User,
  submissionId: string,
  version: number | undefined,
  db: DatabaseClient,
  storage: StorageService
): Promise<ApiResponse<PresignedDownloadResponse>> {
  // Load submission and course
  const subResult = await db.query<Submission & { course_id: string; teacher_id: string }>(
    `SELECT s.id, s.assignment_id, s.student_id, s.latest_version, a.course_id, c.teacher_id
     FROM submissions s
     JOIN assignments a ON a.id = s.assignment_id
     JOIN courses c ON c.id = a.course_id
     WHERE s.id = $1 LIMIT 1;`,
    [submissionId]
  );

  if (subResult.rows.length === 0 || !subResult.rows[0]) {
    throw new NotFoundError('Submission not found');
  }

  const submission = subResult.rows[0];

  // Authorize: Only the submitting student or the course teacher (or admin)
  requireSubmissionOwnerOrTeacher(requestingUser, submission.student_id, submission.teacher_id);

  if (requestingUser.role === 'student') {
    assertStudentCannotAccessOtherSubmission(requestingUser, submission.student_id);
  }

  // Load target version
  const targetVersion = version || submission.latest_version;
  const versionResult = await db.query<SubmissionVersion>(
    `SELECT s3_key, original_filename FROM submission_versions WHERE submission_id = $1 AND version = $2 LIMIT 1;`,
    [submissionId, targetVersion]
  );

  if (versionResult.rows.length === 0 || !versionResult.rows[0]) {
    throw new NotFoundError(`Submission version ${targetVersion} not found`);
  }

  const ver = versionResult.rows[0];

  // Generate short-lived presigned GET URL
  const presigned = await storage.createPresignedGetUrl(ver.s3_key, ver.original_filename);

  // If teacher downloads, write audit record per PRD.md FR-AUD-01
  if (requestingUser.role === 'teacher') {
    await db.query(
      `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)`,
      [
        requestingUser.id,
        'SUBMISSION_DOWNLOADED',
        'submission',
        submissionId,
        { version: targetVersion, filename: ver.original_filename },
      ]
    );
  }

  return {
    data: {
      download_url: presigned.downloadUrl,
      expires_in_seconds: presigned.expiresIn,
      filename: ver.original_filename,
    },
  };
}

/**
 * 5. List submissions for assignment (Teacher/Admin view) (PRD.md FR-EVL-01)
 */
export async function handleListSubmissions(
  requestingUser: User,
  assignmentId: string,
  db: DatabaseClient
): Promise<ApiResponse<Submission[]>> {
  // Load assignment and course
  const asgResult = await db.query<Assignment>(
    `SELECT id, course_id FROM assignments WHERE id = $1 LIMIT 1;`,
    [assignmentId]
  );
  if (asgResult.rows.length === 0 || !asgResult.rows[0]) {
    throw new NotFoundError('Assignment not found');
  }

  const courseResult = await db.query<Course>(`SELECT teacher_id FROM courses WHERE id = $1 LIMIT 1;`, [
    asgResult.rows[0].course_id,
  ]);
  const course = courseResult.rows[0];
  if (!course) throw new NotFoundError('Course not found');

  // Verify teacher of course or admin
  requireCourseTeacher(requestingUser, course.teacher_id, true);

  const query = `
    SELECT s.id, s.assignment_id, s.student_id, s.latest_version, s.is_late, s.created_at,
           u.full_name as student_name, u.email as student_email
    FROM submissions s
    JOIN users u ON u.id = s.student_id
    WHERE s.assignment_id = $1
    ORDER BY s.created_at ASC;
  `;
  const result = await db.query<Submission>(query, [assignmentId]);

  return { data: result.rows };
}
