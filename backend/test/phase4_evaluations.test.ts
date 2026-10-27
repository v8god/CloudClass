/**
 * CloudClass Phase 4 Evaluations & Results Test Suite
 * Reference: phases.md §7, PRD.md §6.5 & §6.6, Rules.md §4.7
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { MockDatabaseClient } from '../src/lib/mockDb.js';
import {
  handleSaveDraftEvaluation,
  handlePublishGrades,
  handleGetSubmissionEvaluation,
  handleGetStudentResults,
} from '../src/handlers/evaluations.js';
import { AppError, ForbiddenError } from '../src/lib/authorize.js';
import { User } from '../src/lib/types.js';

describe('Phase 4: Evaluation and Grading Workflows', () => {
  let db: MockDatabaseClient;

  // Test actors
  const teacherUser: User = {
    id: 'u-teacher-1',
    cognito_sub: 'sub-t1',
    email: 'teacher@cloudclass.edu',
    full_name: 'Dr. Jane Smith',
    role: 'teacher',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const otherTeacherUser: User = {
    id: 'u-teacher-2',
    cognito_sub: 'sub-t2',
    email: 'other.teacher@cloudclass.edu',
    full_name: 'Prof. Alan Turing',
    role: 'teacher',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const studentUser: User = {
    id: 'u-student-1',
    cognito_sub: 'sub-s1',
    email: 'student1@cloudclass.edu',
    full_name: 'Vasundhara Dixit',
    role: 'student',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const otherStudentUser: User = {
    id: 'u-student-2',
    cognito_sub: 'sub-s2',
    email: 'student2@cloudclass.edu',
    full_name: 'Pratham Goyal',
    role: 'student',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const testCourseId = 'course-eval-101';
  const testAssignmentId = 'asg-eval-1';
  const testSubmissionId = 'sub-eval-1';

  beforeEach(() => {
    db = new MockDatabaseClient();

    // Register users
    db.users.set(teacherUser.id, teacherUser);
    db.users.set(otherTeacherUser.id, otherTeacherUser);
    db.users.set(studentUser.id, studentUser);
    db.users.set(otherStudentUser.id, otherStudentUser);

    // Register course (teacherUser is designated teacher)
    db.courses.set(testCourseId, {
      id: testCourseId,
      code: 'CS401',
      title: 'Cloud Computing Practitioner',
      teacher_id: teacherUser.id,
      created_at: new Date().toISOString(),
    });

    // Enroll students
    db.enrollments.push({
      course_id: testCourseId,
      student_id: studentUser.id,
      created_at: new Date().toISOString(),
    });
    db.enrollments.push({
      course_id: testCourseId,
      student_id: otherStudentUser.id,
      created_at: new Date().toISOString(),
    });

    // Create published assignment (max marks = 100)
    db.assignments.set(testAssignmentId, {
      id: testAssignmentId,
      course_id: testCourseId,
      title: 'AWS Serverless Architecture Project',
      description: 'Implement serverless architecture with SAM',
      deadline_at: new Date(Date.now() + 86400000).toISOString(),
      max_marks: 100,
      late_policy: 'accept_flag',
      allowed_types: ['.pdf', '.zip'],
      max_size_bytes: 10 * 1024 * 1024,
      status: 'published',
      published_at: new Date().toISOString(),
      created_by: teacherUser.id,
      created_at: new Date().toISOString(),
    });

    // Create student submission
    db.submissions.set(testSubmissionId, {
      id: testSubmissionId,
      assignment_id: testAssignmentId,
      student_id: studentUser.id,
      latest_version: 1,
      is_late: false,
      created_at: new Date().toISOString(),
    });
  });

  describe('Draft Evaluation and Validation', () => {
    it('allows designated teacher to save draft marks and feedback', async () => {
      const response = await handleSaveDraftEvaluation(
        teacherUser,
        testSubmissionId,
        {
          marks: 92.5,
          feedback: 'Excellent AWS architecture and clear SAM definitions.',
          publishNow: false,
        },
        db
      );

      expect(response.data).toBeDefined();
      expect(response.data.marks).toBe(92.5);
      expect(response.data.feedback).toBe('Excellent AWS architecture and clear SAM definitions.');
      expect(response.data.published_at).toBeNull(); // Draft!

      // Audit log check
      const logs = db.auditLogs.filter((l) => l.action === 'GRADE_DRAFT_SAVED');
      expect(logs.length).toBeGreaterThan(0);
      expect(logs[0].actor_id).toBe(teacherUser.id);
    });

    it('rejects marks exceeding assignment maximum marks', async () => {
      await expect(
        handleSaveDraftEvaluation(
          teacherUser,
          testSubmissionId,
          { marks: 105, feedback: 'Bonus points' },
          db
        )
      ).rejects.toThrowError(AppError);

      try {
        await handleSaveDraftEvaluation(
          teacherUser,
          testSubmissionId,
          { marks: 105, feedback: 'Bonus points' },
          db
        );
      } catch (err: any) {
        expect(err.code).toBe('MARKS_EXCEED_MAX');
        expect(err.statusCode).toBe(400);
      }
    });

    it('rejects negative marks', async () => {
      await expect(
        handleSaveDraftEvaluation(
          teacherUser,
          testSubmissionId,
          { marks: -5, feedback: 'Penalty' },
          db
        )
      ).rejects.toThrowError(AppError);

      try {
        await handleSaveDraftEvaluation(
          teacherUser,
          testSubmissionId,
          { marks: -5, feedback: 'Penalty' },
          db
        );
      } catch (err: any) {
        expect(err.code).toBe('INVALID_MARKS');
        expect(err.statusCode).toBe(400);
      }
    });

    it('forbids teacher from another course from grading submission', async () => {
      await expect(
        handleSaveDraftEvaluation(
          otherTeacherUser,
          testSubmissionId,
          { marks: 80, feedback: 'Graded by unauthorized teacher' },
          db
        )
      ).rejects.toThrowError(ForbiddenError);
    });

    it('forbids student from grading submissions', async () => {
      await expect(
        handleSaveDraftEvaluation(
          studentUser,
          testSubmissionId,
          { marks: 100, feedback: 'Self grade' },
          db
        )
      ).rejects.toThrowError(ForbiddenError);
    });
  });

  describe('Grade Privacy & Student Results Invariant (Rules §4.7 & FR-RES-02)', () => {
    beforeEach(async () => {
      // Save a draft evaluation
      await handleSaveDraftEvaluation(
        teacherUser,
        testSubmissionId,
        {
          marks: 88,
          feedback: 'Solid work, please review VPC configuration.',
          publishNow: false,
        },
        db
      );
    });

    it('hides unpublished draft evaluation when queried directly by student', async () => {
      const studentView = await handleGetSubmissionEvaluation(studentUser, testSubmissionId, db);
      // Unpublished evaluation MUST return null to student
      expect(studentView.data).toBeNull();
    });

    it('allows teacher to inspect the draft evaluation', async () => {
      const teacherView = await handleGetSubmissionEvaluation(teacherUser, testSubmissionId, db);
      expect(teacherView.data).not.toBeNull();
      expect(teacherView.data?.marks).toBe(88);
      expect(teacherView.data?.published_at).toBeNull();
    });

    it('omits unpublished evaluation marks and feedback in handleGetStudentResults', async () => {
      const resultsResponse = await handleGetStudentResults(studentUser, db);
      expect(resultsResponse.data.length).toBe(1);

      const result = resultsResponse.data[0];
      expect(result.assignment_id).toBe(testAssignmentId);
      expect(result.submission_id).toBe(testSubmissionId);
      // Strictly null for unpublished evaluations!
      expect(result.marks).toBeNull();
      expect(result.feedback).toBeNull();
      expect(result.published_at).toBeNull();
    });

    it('forbids a student from querying evaluations of other students submissions', async () => {
      await expect(
        handleGetSubmissionEvaluation(otherStudentUser, testSubmissionId, db)
      ).rejects.toThrowError(ForbiddenError);
    });
  });

  describe('Publishing Grades & Visibility', () => {
    beforeEach(async () => {
      // Create draft evaluation
      await handleSaveDraftEvaluation(
        teacherUser,
        testSubmissionId,
        {
          marks: 95,
          feedback: 'Outstanding submission. All tests pass.',
          publishNow: false,
        },
        db
      );
    });

    it('publishes grades and makes them visible to the student', async () => {
      // 1. Teacher publishes grades
      const publishRes = await handlePublishGrades(teacherUser, testAssignmentId, undefined, db);
      expect(publishRes.data.publishedCount).toBe(1);
      expect(publishRes.data.evaluations[0].published_at).not.toBeNull();

      // 2. Student queries submission evaluation -> now visible
      const studentEval = await handleGetSubmissionEvaluation(studentUser, testSubmissionId, db);
      expect(studentEval.data).not.toBeNull();
      expect(studentEval.data?.marks).toBe(95);
      expect(studentEval.data?.feedback).toBe('Outstanding submission. All tests pass.');
      expect(studentEval.data?.published_at).not.toBeNull();

      // 3. Student queries results overview -> marks and feedback populated
      const resultsResponse = await handleGetStudentResults(studentUser, db);
      const result = resultsResponse.data.find((r) => r.submission_id === testSubmissionId);
      expect(result).toBeDefined();
      expect(result?.marks).toBe(95);
      expect(result?.feedback).toBe('Outstanding submission. All tests pass.');
      expect(result?.published_at).not.toBeNull();

      // 4. Audit log recorded
      const publishLogs = db.auditLogs.filter((l) => l.action === 'GRADES_BULK_PUBLISHED');
      expect(publishLogs.length).toBe(1);
      expect(publishLogs[0].target_id).toBe(testAssignmentId);
    });

    it('allows immediate publishing during evaluation saving (publishNow: true)', async () => {
      const immediateRes = await handleSaveDraftEvaluation(
        teacherUser,
        testSubmissionId,
        {
          marks: 98,
          feedback: 'Directly published evaluation.',
          publishNow: true,
        },
        db
      );

      expect(immediateRes.data.published_at).not.toBeNull();

      // Student can see it immediately
      const studentEval = await handleGetSubmissionEvaluation(studentUser, testSubmissionId, db);
      expect(studentEval.data?.marks).toBe(98);
      expect(studentEval.data?.published_at).not.toBeNull();
    });
  });
});
