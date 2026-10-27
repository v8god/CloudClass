/**
 * CloudClass Request & Business Rules Validation Module
 * Reference: PRD.md §6 & §8, Rules.md §4.6 & §6.12
 */

import { AppError } from './authorize.js';
import { Assignment, LatePolicy } from './types.js';

export const DEFAULT_ALLOWED_FILE_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'image/png',
  'image/jpeg',
  'application/zip',
  '.pdf',
  '.docx',
  '.txt',
  '.png',
  '.jpg',
  '.jpeg',
  '.zip',
];

export const DEFAULT_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validate file type and extension against assignment requirements.
 */
export function validateFileType(
  filename: string,
  contentType: string,
  allowedTypes: string[] = DEFAULT_ALLOWED_FILE_TYPES
): FileValidationResult {
  const extension = '.' + filename.split('.').pop()?.toLowerCase();
  const normalizedContentType = contentType.toLowerCase().trim();

  const isExtensionAllowed = allowedTypes.some(
    (allowed) => allowed.toLowerCase() === extension
  );
  const isMimeAllowed = allowedTypes.some(
    (allowed) => allowed.toLowerCase() === normalizedContentType
  );

  if (!isExtensionAllowed && !isMimeAllowed) {
    return {
      valid: false,
      error: `File type '${extension}' (${contentType}) is not permitted. Allowed types: ${allowedTypes.join(', ')}`,
    };
  }

  return { valid: true };
}

/**
 * Validate file size against maximum permitted bytes.
 */
export function validateFileSize(
  sizeBytes: number,
  maxSizeBytes: number = DEFAULT_MAX_FILE_SIZE_BYTES
): FileValidationResult {
  if (sizeBytes <= 0) {
    return {
      valid: false,
      error: 'File is empty. Submissions must contain a valid file payload.',
    };
  }

  if (sizeBytes > maxSizeBytes) {
    const maxMb = (maxSizeBytes / (1024 * 1024)).toFixed(1);
    const actualMb = (sizeBytes / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `File size (${actualMb} MB) exceeds the maximum allowed limit of ${maxMb} MB.`,
    };
  }

  return { valid: true };
}

export interface DeadlineCheckResult {
  isLate: boolean;
  canSubmit: boolean;
  reason?: string;
}

/**
 * Check deadline and enforce assignment late submission policy.
 * PRD.md §6.4 & FR-ASG-04:
 * - 'block': Reject upload after deadline
 * - 'accept_flag': Accept upload and flag as late
 */
export function checkDeadlinePolicy(
  deadlineAt: string,
  policy: LatePolicy,
  now: Date = new Date()
): DeadlineCheckResult {
  const deadline = new Date(deadlineAt);
  const isLate = now.getTime() > deadline.getTime();

  if (!isLate) {
    return { isLate: false, canSubmit: true };
  }

  if (policy === 'block') {
    return {
      isLate: true,
      canSubmit: false,
      reason: `The submission deadline (${deadline.toISOString()}) has passed, and late submissions are blocked for this assignment.`,
    };
  }

  return {
    isLate: true,
    canSubmit: true,
    reason: 'Submission is late and will be recorded as late.',
  };
}

/**
 * Validate submission upload request against assignment rules.
 */
export function validateUploadEligibility(
  assignment: Assignment,
  filename: string,
  contentType: string,
  sizeBytes: number,
  now: Date = new Date()
): { isLate: boolean } {
  // 1. Assignment status check
  if (assignment.status !== 'published') {
    throw new AppError(
      'ASSIGNMENT_NOT_OPEN',
      'This assignment is not currently open for submissions',
      400
    );
  }

  // 2. Deadline policy check
  const deadlineCheck = checkDeadlinePolicy(assignment.deadline_at, assignment.late_policy, now);
  if (!deadlineCheck.canSubmit) {
    throw new AppError('SUBMISSION_DEADLINE_PASSED', deadlineCheck.reason!, 400);
  }

  // 3. File type check
  const typeCheck = validateFileType(filename, contentType, assignment.allowed_types);
  if (!typeCheck.valid) {
    throw new AppError('INVALID_FILE_TYPE', typeCheck.error!, 400);
  }

  // 4. File size check
  const sizeCheck = validateFileSize(sizeBytes, assignment.max_size_bytes);
  if (!sizeCheck.valid) {
    throw new AppError('FILE_TOO_LARGE', sizeCheck.error!, 400);
  }

  return { isLate: deadlineCheck.isLate };
}

/**
 * Validate grading marks.
 * PRD.md §8: Marks must be numeric, between 0 and assignment.max_marks.
 */
export function validateMarks(marks: number, maxMarks: number): void {
  if (typeof marks !== 'number' || isNaN(marks)) {
    throw new AppError('INVALID_MARKS', 'Marks must be a valid number', 400);
  }
  if (marks < 0) {
    throw new AppError('INVALID_MARKS', 'Marks cannot be negative', 400);
  }
  if (marks > maxMarks) {
    throw new AppError(
      'MARKS_EXCEED_MAX',
      `Marks (${marks}) cannot exceed the maximum assignment marks (${maxMarks})`,
      400
    );
  }
}
