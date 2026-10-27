/**
 * CloudClass Backend Domain Types & API Contracts
 * Reference: Architecture.md §6 & §7, Rules.md §6
 */

export type UserRole = 'student' | 'teacher' | 'admin';

export interface User {
  id: string;
  cognito_sub: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  teacher_id: string;
  created_at: string;
  teacher_name?: string;
}

export interface Enrollment {
  course_id: string;
  student_id: string;
  created_at: string;
}

export type AssignmentStatus = 'draft' | 'published' | 'closed';
export type LatePolicy = 'block' | 'accept_flag';

export interface Assignment {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  deadline_at: string; // ISO 8601 UTC
  max_marks: number;
  late_policy: LatePolicy;
  allowed_types: string[]; // e.g., ["application/pdf", ".pdf", ".docx"]
  max_size_bytes: number;
  status: AssignmentStatus;
  published_at: string | null;
  created_by: string;
  created_at: string;
  course_code?: string;
  course_title?: string;
}

export interface Submission {
  id: string;
  assignment_id: string;
  student_id: string;
  latest_version: number;
  is_late: boolean;
  created_at: string;
  student_name?: string;
  student_email?: string;
}

export interface SubmissionVersion {
  id: string;
  submission_id: string;
  version: number;
  s3_key: string;
  original_filename: string;
  content_type: string;
  size_bytes: number;
  submitted_at: string;
}

export interface Evaluation {
  id: string;
  submission_id: string;
  marks: number;
  feedback: string | null;
  graded_by: string;
  published_at: string | null; // NULL indicates draft (hidden from student)
  updated_at: string;
  grader_name?: string;
}

export interface AuditLog {
  id: number;
  actor_id: string | null;
  action: string;
  target_type: string;
  target_id: string;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface SubmissionReceipt {
  receipt_id: string;
  submission_id: string;
  assignment_id: string;
  version: number;
  original_filename: string;
  size_bytes: number;
  submitted_at: string;
  is_late: boolean;
  status: 'submitted' | 'late';
  s3_key: string;
}

/**
 * Standard Error format per Rules.md §6.4:
 * { "error": { "code": "...", "message": "..." } }
 */
export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface ApiResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface PresignedUploadResponse {
  upload_url: string;
  s3_key: string;
  expires_in_seconds: number;
  draft_submission_id: string;
}

export interface PresignedDownloadResponse {
  download_url: string;
  expires_in_seconds: number;
  filename: string;
}

export interface StudentResultItem {
  assignment_id: string;
  assignment_title: string;
  max_marks: number;
  deadline_at: string;
  course_id: string;
  course_code: string;
  course_title: string;
  submission_id: string | null;
  latest_version: number | null;
  is_late: boolean | null;
  submitted_at: string | null;
  marks: number | null;
  feedback: string | null;
  published_at: string | null;
  grader_name: string | null;
}

export interface SaveEvaluationPayload {
  marks: number;
  feedback?: string | null;
  publishNow?: boolean;
}

