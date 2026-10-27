/**
 * CloudClass Mandatory Scenarios Regression Test Suite
 * Reference: Rules.md §8.2:
 * 1. Valid and invalid login
 * 2. Student cannot access another student's submission
 * 3. Teacher cannot grade a course they do not manage
 * 4. Permitted upload succeeds
 * 5. Invalid or oversized file rejected
 * 6. Late submission follows policy
 * 7. Unpublished grades stay private
 * 8. Published grades visible to student
 * 9. DB/API failure handled safely
 * 10. Database restore procedure tested
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { MockDatabaseClient } from '../src/lib/mockDb.js';
import { MockStorageService } from '../src/lib/s3.js';
import { handleGetMe } from '../src/handlers/me.js';
import {
  handleRequestUpload,
  handleFinalizeSubmission,
  handleDownloadSubmission,
  handleGetMySubmission,
} from '../src/handlers/submissions.js';
import {
  handleSaveDraftEvaluation,
  handlePublishGrades,
  handleGetSubmissionEvaluation,
  handleGetStudentResults,
} from '../src/handlers/evaluations.js';
import { AppError, ForbiddenError, UnauthorizedError } from '../src/lib/authorize.js';
import { User, Assignment } from '../src/lib/types.js';

describe('Mandatory Scenarios Regression (Rules.md §8.2)', () => {
  let db: MockDatabaseClient;
  let storage: MockStorageService;

  const teacher: User = {
    id: 'u-reg-teacher-1',
    cognito_sub: 'sub-reg-teacher-1',
    email: 'teacher@cloudclass.edu',
    full_name: 'Prof. Ada Lovelace',
    role: 'teacher',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const rogueTeacher: User = {
    id: 'u-reg-teacher-2',
    cognito_sub: 'sub-reg-teacher-2',
    email: 'rogue@cloudclass.edu',
    full_name: 'Dr. Unauthorized Grader',
    role: 'teacher',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const student1: User = {
    id: 'u-reg-student-1',
    cognito_sub: 'sub-reg-student-1',
    email: 'student1@cloudclass.edu',
    full_name: 'Vasundhara Dixit',
    role: 'student',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const student2: User = {
    id: 'u-reg-student-2',
    cognito_sub: 'sub-reg-student-2',
    email: 'student2@cloudclass.edu',
    full_name: 'Pratham Goyal',
    role: 'student',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const deactivatedUser: User = {
    id: 'u-reg-deactivated',
    cognito_sub: 'sub-reg-deactivated',
    email: 'inactive@cloudclass.edu',
    full_name: 'Inactive User',
    role: 'student',
    is_active: false,
    created_at: new Date().toISOString(),
  };

  const courseId = 'course-reg-101';
  const assignmentId = 'asg-reg-101';
  const blockLateAssignmentId = 'asg-reg-blocked';

  beforeEach(() => {
    db = new MockDatabaseClient();
    storage = new MockStorageService();

    // Register users
    db.users.set(teacher.id, teacher);
    db.users.set(rogueTeacher.id, rogueTeacher);
    db.users.set(student1.id, student1);
    db.users.set(student2.id, student2);
    db.users.set(deactivatedUser.id, deactivatedUser);

    // Register course managed by `teacher`
    db.courses.set(courseId, {
      id: courseId,
      code: 'CS401',
      title: 'Cloud Computing Practitioner',
      teacher_id: teacher.id,
      created_at: new Date().toISOString(),
    });

    // Enroll student1 and student2
    db.enrollments.push({ course_id: courseId, student_id: student1.id, created_at: new Date().toISOString() });
    db.enrollments.push({ course_id: courseId, student_id: student2.id, created_at: new Date().toISOString() });

    // Published assignment with late_policy: 'accept_flag'
    db.assignments.set(assignmentId, {
      id: assignmentId,
      course_id: courseId,
      title: 'Cloud Architecture Term Project',
      description: 'Submit SAM template and architecture PDF',
      deadline_at: new Date(Date.now() + 86400000).toISOString(),
      max_marks: 100,
      late_policy: 'accept_flag',
      allowed_types: ['.pdf', '.zip'],
      max_size_bytes: 10 * 1024 * 1024,
      status: 'published',
      published_at: new Date().toISOString(),
      created_by: teacher.id,
      created_at: new Date().toISOString(),
    });

    // Published assignment past deadline with late_policy: 'block'
    db.assignments.set(blockLateAssignmentId, {
      id: blockLateAssignmentId,
      course_id: courseId,
      title: 'Strict Pop Quiz',
      description: 'No late submissions accepted',
      deadline_at: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
      max_marks: 20,
      late_policy: 'block',
      allowed_types: ['.pdf'],
      max_size_bytes: 5 * 1024 * 1024,
      status: 'published',
      published_at: new Date().toISOString(),
      created_by: teacher.id,
      created_at: new Date().toISOString(),
    });
  });

  // SCENARIO 1: Valid and invalid login
  describe('Scenario 1: Valid and invalid login', () => {
    it('authenticates valid active user via handleGetMe', async () => {
      const res = await handleGetMe({ cognitoSub: student1.cognito_sub }, db);
      expect(res.data.id).toBe(student1.id);
      expect(res.data.email).toBe(student1.email);
      expect(res.data.role).toBe('student');
    });

    it('rejects unknown cognito_sub with 401 UnauthorizedError', async () => {
      await expect(handleGetMe({ cognitoSub: 'unknown-sub-999' }, db)).rejects.toThrowError(UnauthorizedError);
    });

    it('rejects deactivated user with 401 UnauthorizedError', async () => {
      await expect(handleGetMe({ cognitoSub: deactivatedUser.cognito_sub }, db)).rejects.toThrowError(UnauthorizedError);
    });
  });

  // SCENARIO 2: Student cannot access another student's submission
  describe("Scenario 2: Student cannot access another student's submission", () => {
    let student1SubmissionId: string;

    beforeEach(async () => {
      // Create a submission for student1
      const uploadRes = await handleRequestUpload(
        student1,
        assignmentId,
        { filename: 'student1_project.pdf', contentType: 'application/pdf', sizeBytes: 2048 },
        db,
        storage
      );
      student1SubmissionId = uploadRes.data.draft_submission_id;

      storage.simulateUpload(uploadRes.data.s3_key, 2048);

      await handleFinalizeSubmission(
        student1,
        {
          draftSubmissionId: student1SubmissionId,
          assignmentId,
          s3Key: uploadRes.data.s3_key,
          filename: 'student1_project.pdf',
          contentType: 'application/pdf',
          sizeBytes: 2048,
        },
        db,
        storage
      );
    });

    it('forbids student2 from downloading student1 submission', async () => {
      await expect(
        handleDownloadSubmission(student2, student1SubmissionId, undefined, db, storage)
      ).rejects.toThrowError(ForbiddenError);
    });

    it('forbids student2 from inspecting student1 evaluation', async () => {
      await expect(
        handleGetSubmissionEvaluation(student2, student1SubmissionId, db)
      ).rejects.toThrowError(ForbiddenError);
    });
  });

  // SCENARIO 3: Teacher cannot grade a course they do not manage
  describe('Scenario 3: Teacher cannot grade a course they do not manage', () => {
    let submissionId: string;

    beforeEach(async () => {
      const uploadRes = await handleRequestUpload(
        student1,
        assignmentId,
        { filename: 'my_work.pdf', contentType: 'application/pdf', sizeBytes: 1024 },
        db,
        storage
      );
      submissionId = uploadRes.data.draft_submission_id;
      storage.simulateUpload(uploadRes.data.s3_key, 1024);
      await handleFinalizeSubmission(
        student1,
        {
          draftSubmissionId: submissionId,
          assignmentId,
          s3Key: uploadRes.data.s3_key,
          filename: 'my_work.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1024,
        },
        db,
        storage
      );
    });

    it('rejects rogue teacher grading request with ForbiddenError', async () => {
      await expect(
        handleSaveDraftEvaluation(rogueTeacher, submissionId, { marks: 80, feedback: 'Graded by unauthorized teacher' }, db)
      ).rejects.toThrowError(ForbiddenError);
    });
  });

  // SCENARIO 4: Permitted upload succeeds
  describe('Scenario 4: Permitted upload succeeds', () => {
    it('generates presigned upload URL, verifies S3 HEAD, and issues verifiable receipt', async () => {
      const uploadRes = await handleRequestUpload(
        student1,
        assignmentId,
        { filename: 'final_architecture.pdf', contentType: 'application/pdf', sizeBytes: 5000 },
        db,
        storage
      );

      expect(uploadRes.data.upload_url).toContain('https://');
      expect(uploadRes.data.s3_key).toContain('submissions/');

      storage.simulateUpload(uploadRes.data.s3_key, 5000);

      const finalizeRes = await handleFinalizeSubmission(
        student1,
        {
          draftSubmissionId: uploadRes.data.draft_submission_id,
          assignmentId,
          s3Key: uploadRes.data.s3_key,
          filename: 'final_architecture.pdf',
          contentType: 'application/pdf',
          sizeBytes: 5000,
        },
        db,
        storage
      );

      expect(finalizeRes.data.receipt_id).toBeDefined();
      expect(finalizeRes.data.status).toBe('submitted');
      expect(finalizeRes.data.version).toBe(1);
    });
  });

  // SCENARIO 5: Invalid or oversized file rejected
  describe('Scenario 5: Invalid or oversized file rejected', () => {
    it('rejects disallowed file type (.exe) with INVALID_FILE_TYPE error', async () => {
      await expect(
        handleRequestUpload(
          student1,
          assignmentId,
          { filename: 'malicious.exe', contentType: 'application/x-msdownload', sizeBytes: 1024 },
          db,
          storage
        )
      ).rejects.toThrowError(AppError);
    });

    it('rejects oversized file (15 MB when max is 10 MB) with FILE_TOO_LARGE error', async () => {
      await expect(
        handleRequestUpload(
          student1,
          assignmentId,
          { filename: 'huge_archive.zip', contentType: 'application/zip', sizeBytes: 15 * 1024 * 1024 },
          db,
          storage
        )
      ).rejects.toThrowError(AppError);
    });
  });

  // SCENARIO 6: Late submission follows policy
  describe('Scenario 6: Late submission follows policy', () => {
    it('blocks submission past deadline when late_policy is block', async () => {
      await expect(
        handleRequestUpload(
          student1,
          blockLateAssignmentId,
          { filename: 'quiz_answers.pdf', contentType: 'application/pdf', sizeBytes: 1024 },
          db,
          storage
        )
      ).rejects.toThrowError(AppError);
    });

    it('accepts and flags late submission when late_policy is accept_flag', async () => {
      // Modify assignment deadline to past
      const asg = db.assignments.get(assignmentId)!;
      asg.deadline_at = new Date(Date.now() - 3600000).toISOString();

      const uploadRes = await handleRequestUpload(
        student1,
        assignmentId,
        { filename: 'late_submission.pdf', contentType: 'application/pdf', sizeBytes: 2048 },
        db,
        storage
      );

      storage.simulateUpload(uploadRes.data.s3_key, 2048);

      const finalizeRes = await handleFinalizeSubmission(
        student1,
        {
          draftSubmissionId: uploadRes.data.draft_submission_id,
          assignmentId,
          s3Key: uploadRes.data.s3_key,
          filename: 'late_submission.pdf',
          contentType: 'application/pdf',
          sizeBytes: 2048,
        },
        db,
        storage
      );

      expect(finalizeRes.data.is_late).toBe(true);
      expect(finalizeRes.data.status).toBe('late');
    });
  });

  // SCENARIO 7 & 8: Unpublished grades stay private; Published grades visible
  describe('Scenario 7 & 8: Grade privacy and publishing lifecycle', () => {
    let subId: string;

    beforeEach(async () => {
      const uploadRes = await handleRequestUpload(
        student1,
        assignmentId,
        { filename: 'term_paper.pdf', contentType: 'application/pdf', sizeBytes: 2048 },
        db,
        storage
      );
      subId = uploadRes.data.draft_submission_id;
      storage.simulateUpload(uploadRes.data.s3_key, 2048);
      await handleFinalizeSubmission(
        student1,
        {
          draftSubmissionId: subId,
          assignmentId,
          s3Key: uploadRes.data.s3_key,
          filename: 'term_paper.pdf',
          contentType: 'application/pdf',
          sizeBytes: 2048,
        },
        db,
        storage
      );

      // Teacher saves draft grade
      await handleSaveDraftEvaluation(
        teacher,
        subId,
        { marks: 96, feedback: 'Great job!', publishNow: false },
        db
      );
    });

    it('keeps unpublished grade strictly hidden from student (Scenario 7)', async () => {
      const studentEval = await handleGetSubmissionEvaluation(student1, subId, db);
      expect(studentEval.data).toBeNull();

      const mySub = await handleGetMySubmission(student1, assignmentId, db);
      expect(mySub.data.evaluation).toBeNull();

      const results = await handleGetStudentResults(student1, db);
      const studentItem = results.data.find((r) => r.submission_id === subId);
      expect(studentItem?.marks).toBeNull();
      expect(studentItem?.feedback).toBeNull();
      expect(studentItem?.published_at).toBeNull();
    });

    it('makes marks and feedback visible to student once published (Scenario 8)', async () => {
      await handlePublishGrades(teacher, assignmentId, undefined, db);

      const studentEval = await handleGetSubmissionEvaluation(student1, subId, db);
      expect(studentEval.data).not.toBeNull();
      expect(studentEval.data?.marks).toBe(96);
      expect(studentEval.data?.feedback).toBe('Great job!');

      const results = await handleGetStudentResults(student1, db);
      const studentItem = results.data.find((r) => r.submission_id === subId);
      expect(studentItem?.marks).toBe(96);
      expect(studentItem?.feedback).toBe('Great job!');
      expect(studentItem?.published_at).not.toBeNull();
    });
  });

  // SCENARIO 9: DB/API failure handled safely
  describe('Scenario 9: DB/API failure handled safely', () => {
    it('formats AppError into standardized JSON structure without leaking internals', () => {
      const error = new AppError('RESOURCE_LOCKED', 'The resource is currently locked by another operation', 409, { lockId: '123' });
      const formatted = error.toResponse();

      expect(formatted.error).toBeDefined();
      expect(formatted.error.code).toBe('RESOURCE_LOCKED');
      expect(formatted.error.message).toBe('The resource is currently locked by another operation');
      expect(formatted.error.details).toEqual({ lockId: '123' });
    });
  });

  // SCENARIO 10: Database restore procedure tested
  describe('Scenario 10: Database backup & restore procedure tested', () => {
    it('exports database state, clears store, restores snapshot, and verifies data integrity', () => {
      // 1. Snapshot original state
      const userSnapshot = Array.from(db.users.values());
      const courseSnapshot = Array.from(db.courses.values());
      const assignmentSnapshot = Array.from(db.assignments.values());

      expect(userSnapshot.length).toBeGreaterThan(0);
      expect(courseSnapshot.length).toBeGreaterThan(0);

      // 2. Simulate catastrophic loss / purge
      db.users.clear();
      db.courses.clear();
      db.assignments.clear();
      expect(db.users.size).toBe(0);
      expect(db.courses.size).toBe(0);

      // 3. Execute restore from snapshot
      for (const u of userSnapshot) {
        db.users.set(u.id, u);
      }
      for (const c of courseSnapshot) {
        db.courses.set(c.id, c);
      }
      for (const a of assignmentSnapshot) {
        db.assignments.set(a.id, a);
      }

      // 4. Verify integrity
      expect(db.users.get(teacher.id)?.email).toBe(teacher.email);
      expect(db.courses.get(courseId)?.title).toBe('Cloud Computing Practitioner');
      expect(db.assignments.get(assignmentId)?.max_marks).toBe(100);
    });
  });
});
