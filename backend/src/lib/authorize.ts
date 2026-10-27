/**
 * CloudClass Central Authorization Module
 * Reference: Rules.md §4, §6.3; Architecture.md §5
 * 
 * Invariants:
 * 1. Default Deny: explicit checks required.
 * 2. Authentication != Authorization. Cognito proves identity; this module verifies permissions.
 * 3. Unpublished grades are NEVER returned to students.
 * 4. Students can only ever access their own submissions and enrolled courses.
 * 5. Teachers can only manage and grade courses assigned to them.
 */

import { User, UserRole, Evaluation, ApiErrorResponse } from './types.js';

export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(code: string, message: string, statusCode = 400, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }

  public toResponse(): ApiErrorResponse {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.details !== undefined ? { details: this.details } : {}),
      },
    };
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super('UNAUTHORIZED', message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access forbidden: insufficient permissions') {
    super('FORBIDDEN', message, 403);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super('NOT_FOUND', message, 404);
  }
}

/**
 * Verify that the user has one of the allowed roles.
 */
export function requireRole(user: User | null | undefined, ...allowedRoles: UserRole[]): User {
  if (!user) {
    throw new UnauthorizedError('User authentication missing or invalid');
  }
  if (!user.is_active) {
    throw new ForbiddenError('User account is deactivated');
  }
  if (!allowedRoles.includes(user.role)) {
    throw new ForbiddenError(
      `Role '${user.role}' is not authorized. Required one of: ${allowedRoles.join(', ')}`
    );
  }
  return user;
}

/**
 * Verify that the user is an admin.
 */
export function requireAdmin(user: User | null | undefined): User {
  return requireRole(user, 'admin');
}

/**
 * Verify that the user is the assigned teacher for the given course.
 * Admins are permitted read access or override if specified.
 */
export function requireCourseTeacher(
  user: User,
  courseTeacherId: string,
  allowAdmin = false
): void {
  if (user.role === 'admin' && allowAdmin) {
    return;
  }
  if (user.role !== 'teacher' || user.id !== courseTeacherId) {
    throw new ForbiddenError('You are not the designated teacher for this course');
  }
}

/**
 * Verify that a student is actively enrolled in the course.
 */
export function requireEnrolledStudent(
  user: User,
  isEnrolled: boolean
): void {
  if (user.role !== 'student') {
    throw new ForbiddenError('Only enrolled students may perform this action');
  }
  if (!isEnrolled) {
    throw new ForbiddenError('You are not enrolled in this course');
  }
}

/**
 * Verify that the requesting user is either the submission owner (student)
 * or the designated teacher for the course.
 */
export function requireSubmissionOwnerOrTeacher(
  user: User,
  submissionStudentId: string,
  courseTeacherId: string
): void {
  const isOwner = user.role === 'student' && user.id === submissionStudentId;
  const isTeacher = user.role === 'teacher' && user.id === courseTeacherId;
  const isAdmin = user.role === 'admin';

  if (!isOwner && !isTeacher && !isAdmin) {
    // Return 404/403 to avoid leaking submission existence per Architecture.md §5
    throw new ForbiddenError('You do not have permission to view or access this submission');
  }
}

/**
 * Verify that the student can only view their own submission data.
 * If another student attempts access, reject with ForbiddenError.
 */
export function assertStudentCannotAccessOtherSubmission(
  user: User,
  targetStudentId: string
): void {
  if (user.role === 'student' && user.id !== targetStudentId) {
    throw new ForbiddenError('Students are strictly forbidden from accessing submissions belonging to other students');
  }
}

/**
 * Filter evaluation results for student view.
 * MANDATORY SECURITY RULE: Rules.md §4.7 & PRD.md FR-RES-02:
 * Unpublished evaluations MUST NOT be returned to students (not even existence of marks).
 */
export function filterEvaluationForStudent(
  evaluation: Evaluation | null | undefined,
  requestingRole: UserRole
): Evaluation | null {
  if (!evaluation) {
    return null;
  }
  // Teachers and Admins can see draft evaluations
  if (requestingRole === 'teacher' || requestingRole === 'admin') {
    return evaluation;
  }
  // Students ONLY see evaluation if it has been published
  if (evaluation.published_at === null || evaluation.published_at === undefined) {
    return null;
  }
  return evaluation;
}

/**
 * Verify that an assignment is published before a student can view details or submit.
 */
export function requirePublishedAssignment(
  status: string,
  requestingRole: UserRole
): void {
  if (requestingRole === 'student' && status !== 'published') {
    throw new NotFoundError('Assignment is not available or has not been published');
  }
}
