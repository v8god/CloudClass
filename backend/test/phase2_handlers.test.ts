/**
 * Phase 2 Handlers Integration & Authorization Tests
 * Reference: phases.md §5, Rules.md §8.2, PRD.md §6
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { MockDatabaseClient } from '../src/lib/mockDb.js';
import { handleGetMe } from '../src/handlers/me.js';
import {
  handleCreateUser,
  handleCreateCourse,
  handleEnrollStudent,
  handleGetAuditLogs,
} from '../src/handlers/admin.js';
import { handleGetCourses } from '../src/handlers/courses.js';
import {
  handleCreateAssignment,
  handlePublishAssignment,
  handleGetCourseAssignments,
  handleGetAssignment,
} from '../src/handlers/assignments.js';
import { ForbiddenError, UnauthorizedError, NotFoundError } from '../src/lib/authorize.js';
import { User } from '../src/lib/types.js';

describe('Phase 2 Handlers & Authorization Tests', () => {
  let db: MockDatabaseClient;
  let adminUser: User;
  let teacherUser: User;
  let otherTeacherUser: User;
  let studentUser: User;
  let unenrolledStudentUser: User;

  beforeEach(() => {
    db = new MockDatabaseClient();
    adminUser = db.users.get('a0000000-0000-0000-0000-000000000001')!;
    teacherUser = db.users.get('b0000000-0000-0000-0000-000000000001')!;
    otherTeacherUser = db.users.get('b0000000-0000-0000-0000-000000000002')!;
    studentUser = db.users.get('c0000000-0000-0000-0000-000000000001')!;
    unenrolledStudentUser = db.users.get('c0000000-0000-0000-0000-000000000002')!;
  });

  describe('1. GET /me (handleGetMe)', () => {
    it('returns user profile and role loaded from database', async () => {
      const result = await handleGetMe({ cognitoSub: studentUser.cognito_sub }, db);
      expect(result.data.id).toBe(studentUser.id);
      expect(result.data.role).toBe('student');
      expect(result.data.email).toBe(studentUser.email);
    });

    it('rejects unregistered cognito sub with UnauthorizedError', async () => {
      await expect(handleGetMe({ cognitoSub: 'sub-unknown' }, db)).rejects.toThrow(
        UnauthorizedError
      );
    });

    it('rejects deactivated user account', async () => {
      const inactive = { ...studentUser, is_active: false };
      db.users.set(inactive.id, inactive);
      await expect(handleGetMe({ cognitoSub: inactive.cognito_sub }, db)).rejects.toThrow(
        UnauthorizedError
      );
    });
  });

  describe('2. Admin Management Endpoints', () => {
    it('allows admin to create a new user', async () => {
      const result = await handleCreateUser(
        adminUser,
        {
          cognitoSub: 'sub-new-1',
          email: 'newbie@cloudclass.edu',
          fullName: 'Newbie Student',
          role: 'student',
        },
        db
      );
      expect(result.data.email).toBe('newbie@cloudclass.edu');
      expect(result.data.role).toBe('student');
    });

    it('NEGATIVE TEST: rejects student attempting admin user creation', async () => {
      await expect(
        handleCreateUser(
          studentUser,
          {
            cognitoSub: 'sub-hack',
            email: 'hacker@cloudclass.edu',
            fullName: 'Hacker',
            role: 'admin',
          },
          db
        )
      ).rejects.toThrow(ForbiddenError);
    });

    it('allows admin to create a course and assign a teacher', async () => {
      const result = await handleCreateCourse(
        adminUser,
        {
          code: 'CS-500',
          title: 'Distributed Systems',
          teacherId: teacherUser.id,
        },
        db
      );
      expect(result.data.code).toBe('CS-500');
      expect(result.data.teacher_id).toBe(teacherUser.id);
    });

    it('allows admin to enroll a student in a course', async () => {
      const courseId = 'd0000000-0000-0000-0000-000000000002'; // SEC-302
      const result = await handleEnrollStudent(
        adminUser,
        {
          courseId,
          studentId: unenrolledStudentUser.id,
        },
        db
      );
      expect(result.data.course_id).toBe(courseId);
      expect(result.data.student_id).toBe(unenrolledStudentUser.id);
    });

    it('allows admin to view audit logs', async () => {
      const result = await handleGetAuditLogs(adminUser, db);
      expect(Array.isArray(result.data)).toBe(true);
    });
  });

  describe('3. Course Queries (handleGetCourses)', () => {
    it('returns only enrolled courses for students (FR-CRS-03)', async () => {
      const result = await handleGetCourses(studentUser, db);
      // studentUser is enrolled in CCP-401 and SEC-302
      expect(result.data.length).toBe(2);
      const codes = result.data.map((c) => c.code);
      expect(codes).toContain('CCP-401');
      expect(codes).toContain('SEC-302');
    });

    it('returns only taught courses for teachers', async () => {
      const result = await handleGetCourses(teacherUser, db);
      expect(result.data.length).toBe(2);

      const otherResult = await handleGetCourses(otherTeacherUser, db);
      expect(otherResult.data.length).toBe(0);
    });

    it('returns all courses for admin', async () => {
      const result = await handleGetCourses(adminUser, db);
      expect(result.data.length).toBe(2);
    });
  });

  describe('4. Assignment Creation & Publication', () => {
    const courseId = 'd0000000-0000-0000-0000-000000000001'; // CCP-401 taught by teacherUser

    it('allows teacher to author an assignment draft', async () => {
      const result = await handleCreateAssignment(
        teacherUser,
        {
          courseId,
          title: 'VPC Peering Architecture Lab',
          description: 'Build a transit gateway topology',
          deadlineAt: new Date(Date.now() + 86400000 * 3).toISOString(),
          maxMarks: 100,
        },
        db
      );
      expect(result.data.title).toBe('VPC Peering Architecture Lab');
      expect(result.data.status).toBe('draft');
      expect(result.data.published_at).toBeNull();
    });

    it('NEGATIVE TEST: rejects teacher trying to create assignment for unassigned course', async () => {
      await expect(
        handleCreateAssignment(
          otherTeacherUser,
          {
            courseId,
            title: 'Unauthorized Assignment',
            deadlineAt: new Date().toISOString(),
            maxMarks: 50,
          },
          db
        )
      ).rejects.toThrow(ForbiddenError);
    });

    it('NEGATIVE TEST: rejects student attempting to create an assignment', async () => {
      await expect(
        handleCreateAssignment(
          studentUser,
          {
            courseId,
            title: 'Student Attempt',
            deadlineAt: new Date().toISOString(),
            maxMarks: 50,
          },
          db
        )
      ).rejects.toThrow(ForbiddenError);
    });

    it('allows teacher to publish draft assignment and make it visible to students', async () => {
      const draft = await handleCreateAssignment(
        teacherUser,
        {
          courseId,
          title: 'Docker ECS Deployment',
          deadlineAt: new Date(Date.now() + 86400000 * 4).toISOString(),
          maxMarks: 50,
        },
        db
      );

      // Student cannot see draft
      const studentBefore = await handleGetCourseAssignments(studentUser, courseId, db);
      expect(studentBefore.data.some((a) => a.id === draft.data.id)).toBe(false);

      // Publish assignment
      const published = await handlePublishAssignment(teacherUser, draft.data.id, db);
      expect(published.data.status).toBe('published');
      expect(published.data.published_at).not.toBeNull();

      // Student can now see published assignment
      const studentAfter = await handleGetCourseAssignments(studentUser, courseId, db);
      expect(studentAfter.data.some((a) => a.id === draft.data.id)).toBe(true);
    });

    it('NEGATIVE TEST: student trying to fetch draft assignment by ID receives NotFoundError', async () => {
      const draft = await handleCreateAssignment(
        teacherUser,
        {
          courseId,
          title: 'Secret Exam Questions',
          deadlineAt: new Date(Date.now() + 86400000).toISOString(),
          maxMarks: 100,
        },
        db
      );

      await expect(handleGetAssignment(studentUser, draft.data.id, db)).rejects.toThrow(
        NotFoundError
      );
    });
  });
});
