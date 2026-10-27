/**
 * CloudClass Mandatory Authorization & Security Negative Tests
 * Reference: Rules.md §8.1–§8.2, PRD.md G3 & US-3, Architecture.md §5
 */

import { describe, it, expect } from 'vitest';
import {
  requireRole,
  requireCourseTeacher,
  requireEnrolledStudent,
  requireSubmissionOwnerOrTeacher,
  assertStudentCannotAccessOtherSubmission,
  filterEvaluationForStudent,
  ForbiddenError,
  UnauthorizedError,
  NotFoundError,
  requirePublishedAssignment,
} from '../src/lib/authorize.js';
import { User, Evaluation } from '../src/lib/types.js';

describe('Central Authorization Module (authorize.ts)', () => {
  const studentUser: User = {
    id: 'student-uuid-1',
    cognito_sub: 'sub-student-1',
    email: 'student1@cloudclass.edu',
    full_name: 'Vasundhara Student',
    role: 'student',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const otherStudentUser: User = {
    id: 'student-uuid-2',
    cognito_sub: 'sub-student-2',
    email: 'student2@cloudclass.edu',
    full_name: 'Other Student',
    role: 'student',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const teacherUser: User = {
    id: 'teacher-uuid-1',
    cognito_sub: 'sub-teacher-1',
    email: 'teacher1@cloudclass.edu',
    full_name: 'Professor Pratham',
    role: 'teacher',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const otherTeacherUser: User = {
    id: 'teacher-uuid-2',
    cognito_sub: 'sub-teacher-2',
    email: 'teacher2@cloudclass.edu',
    full_name: 'Professor Other',
    role: 'teacher',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const adminUser: User = {
    id: 'admin-uuid-1',
    cognito_sub: 'sub-admin-1',
    email: 'admin@cloudclass.edu',
    full_name: 'System Admin',
    role: 'admin',
    is_active: true,
    created_at: new Date().toISOString(),
  };

  describe('1. Role Authorization (requireRole)', () => {
    it('allows user with matching role', () => {
      expect(requireRole(studentUser, 'student')).toEqual(studentUser);
      expect(requireRole(teacherUser, 'teacher')).toEqual(teacherUser);
      expect(requireRole(adminUser, 'admin')).toEqual(adminUser);
    });

    it('rejects unauthenticated user (null/undefined)', () => {
      expect(() => requireRole(null, 'student')).toThrow(UnauthorizedError);
      expect(() => requireRole(undefined, 'admin')).toThrow(UnauthorizedError);
    });

    it('rejects deactivated user', () => {
      const inactiveUser = { ...studentUser, is_active: false };
      expect(() => requireRole(inactiveUser, 'student')).toThrow(ForbiddenError);
    });

    it('NEGATIVE TEST: rejects student trying to call teacher or admin endpoint', () => {
      expect(() => requireRole(studentUser, 'teacher')).toThrow(ForbiddenError);
      expect(() => requireRole(studentUser, 'admin')).toThrow(ForbiddenError);
    });
  });

  describe('2. Course Isolation (requireCourseTeacher)', () => {
    const courseTeacherId = teacherUser.id;

    it('allows designated teacher of the course', () => {
      expect(() => requireCourseTeacher(teacherUser, courseTeacherId)).not.toThrow();
    });

    it('NEGATIVE TEST: rejects a teacher who does NOT manage the course', () => {
      expect(() => requireCourseTeacher(otherTeacherUser, courseTeacherId)).toThrow(
        ForbiddenError
      );
    });

    it('NEGATIVE TEST: rejects a student attempting teacher actions on a course', () => {
      expect(() => requireCourseTeacher(studentUser, courseTeacherId)).toThrow(
        ForbiddenError
      );
    });
  });

  describe('3. Student Enrollment Isolation (requireEnrolledStudent)', () => {
    it('allows enrolled student', () => {
      expect(() => requireEnrolledStudent(studentUser, true)).not.toThrow();
    });

    it('NEGATIVE TEST: rejects unenrolled student', () => {
      expect(() => requireEnrolledStudent(studentUser, false)).toThrow(ForbiddenError);
    });

    it('NEGATIVE TEST: rejects non-students', () => {
      expect(() => requireEnrolledStudent(teacherUser, true)).toThrow(ForbiddenError);
    });
  });

  describe('4. Submission Privacy (assertStudentCannotAccessOtherSubmission)', () => {
    it('allows student to access their own submission ID', () => {
      expect(() =>
        assertStudentCannotAccessOtherSubmission(studentUser, studentUser.id)
      ).not.toThrow();
    });

    it('NEGATIVE TEST: rejects student attempting to access another student submission', () => {
      expect(() =>
        assertStudentCannotAccessOtherSubmission(studentUser, otherStudentUser.id)
      ).toThrow(ForbiddenError);
    });

    it('allows course teacher or student owner in requireSubmissionOwnerOrTeacher', () => {
      expect(() =>
        requireSubmissionOwnerOrTeacher(studentUser, studentUser.id, teacherUser.id)
      ).not.toThrow();
      expect(() =>
        requireSubmissionOwnerOrTeacher(teacherUser, studentUser.id, teacherUser.id)
      ).not.toThrow();
    });

    it('NEGATIVE TEST: rejects other teacher and other student in requireSubmissionOwnerOrTeacher', () => {
      expect(() =>
        requireSubmissionOwnerOrTeacher(otherStudentUser, studentUser.id, teacherUser.id)
      ).toThrow(ForbiddenError);
      expect(() =>
        requireSubmissionOwnerOrTeacher(otherTeacherUser, studentUser.id, teacherUser.id)
      ).toThrow(ForbiddenError);
    });
  });

  describe('5. Grade Visibility & Privacy (filterEvaluationForStudent)', () => {
    const draftEvaluation: Evaluation = {
      id: 'eval-1',
      submission_id: 'sub-1',
      marks: 92,
      feedback: 'Excellent work, but needs minor formatting fixes.',
      graded_by: teacherUser.id,
      published_at: null, // Draft
      updated_at: new Date().toISOString(),
    };

    const publishedEvaluation: Evaluation = {
      ...draftEvaluation,
      published_at: new Date().toISOString(),
    };

    it('NEGATIVE TEST: unpublished/draft evaluation returns NULL for students', () => {
      const studentResult = filterEvaluationForStudent(draftEvaluation, 'student');
      expect(studentResult).toBeNull();
    });

    it('published evaluation is visible to students', () => {
      const studentResult = filterEvaluationForStudent(publishedEvaluation, 'student');
      expect(studentResult).not.toBeNull();
      expect(studentResult?.marks).toBe(92);
      expect(studentResult?.feedback).toContain('Excellent work');
    });

    it('draft evaluation remains visible to teacher and admin', () => {
      const teacherResult = filterEvaluationForStudent(draftEvaluation, 'teacher');
      expect(teacherResult).not.toBeNull();
      expect(teacherResult?.marks).toBe(92);

      const adminResult = filterEvaluationForStudent(draftEvaluation, 'admin');
      expect(adminResult).not.toBeNull();
    });
  });

  describe('6. Published Assignment Visibility (requirePublishedAssignment)', () => {
    it('allows student to view published assignment', () => {
      expect(() => requirePublishedAssignment('published', 'student')).not.toThrow();
    });

    it('NEGATIVE TEST: rejects student accessing draft or closed assignment', () => {
      expect(() => requirePublishedAssignment('draft', 'student')).toThrow(NotFoundError);
      expect(() => requirePublishedAssignment('closed', 'student')).toThrow(NotFoundError);
    });

    it('allows teacher to view draft assignments', () => {
      expect(() => requirePublishedAssignment('draft', 'teacher')).not.toThrow();
    });
  });
});
