/**
 * Phase 3 Submissions & Direct S3 Upload Integration Tests
 * Reference: phases.md §6, Rules.md §8.2, PRD.md §6.4
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { MockDatabaseClient } from '../src/lib/mockDb.js';
import { MockStorageService } from '../src/lib/s3.js';
import {
  handleRequestUpload,
  handleFinalizeSubmission,
  handleGetMySubmission,
  handleDownloadSubmission,
  handleListSubmissions,
} from '../src/handlers/submissions.js';
import { handleCreateAssignment, handlePublishAssignment } from '../src/handlers/assignments.js';
import { ForbiddenError, AppError } from '../src/lib/authorize.js';
import { User, Assignment } from '../src/lib/types.js';

describe('Phase 3 Submissions & Direct S3 Upload Tests', () => {
  let db: MockDatabaseClient;
  let storage: MockStorageService;
  let teacherUser: User;
  let otherTeacherUser: User;
  let studentUser: User;
  let otherStudentUser: User;
  let publishedAssignment: Assignment;
  let lateBlockedAssignment: Assignment;

  beforeEach(async () => {
    db = new MockDatabaseClient();
    storage = new MockStorageService();

    teacherUser = db.users.get('b0000000-0000-0000-0000-000000000001')!;
    otherTeacherUser = db.users.get('b0000000-0000-0000-0000-000000000002')!;
    studentUser = db.users.get('c0000000-0000-0000-0000-000000000001')!; // Enrolled in CCP-401
    otherStudentUser = db.users.get('c0000000-0000-0000-0000-000000000002')!; // Enrolled in CCP-401

    const courseId = 'd0000000-0000-0000-0000-000000000001'; // CCP-401

    // Create and publish standard assignment
    const asgRes = await handleCreateAssignment(
      teacherUser,
      {
        courseId,
        title: 'Serverless S3 Architecture',
        deadlineAt: new Date(Date.now() + 86400000 * 3).toISOString(), // 3 days in future
        maxMarks: 100,
        allowedTypes: ['.pdf', '.docx', 'application/pdf'],
        maxSizeBytes: 10 * 1024 * 1024,
        latePolicy: 'accept_flag',
        publishImmediately: true,
      },
      db
    );
    publishedAssignment = asgRes.data;

    // Create and publish overdue assignment with blocking late policy
    const blockedRes = await handleCreateAssignment(
      teacherUser,
      {
        courseId,
        title: 'Strict Pop Quiz',
        deadlineAt: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
        maxMarks: 20,
        latePolicy: 'block',
        publishImmediately: true,
      },
      db
    );
    lateBlockedAssignment = blockedRes.data;
  });

  describe('1. Request Presigned Upload (handleRequestUpload)', () => {
    it('generates a short-lived presigned PUT URL and backend-controlled S3 key', async () => {
      const res = await handleRequestUpload(
        studentUser,
        publishedAssignment.id,
        {
          filename: 'report.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1024 * 500, // 500 KB
        },
        db,
        storage
      );

      expect(res.data.upload_url).toContain('https://s3.us-east-1.amazonaws.com');
      expect(res.data.s3_key).toMatch(/^submissions\/.*\/v1\/[a-f0-9-]+$/);
      expect(res.data.expires_in_seconds).toBeLessThanOrEqual(300); // <= 5 min per Rules.md §4.4
      expect(res.data.draft_submission_id).toBeDefined();
    });

    it('NEGATIVE TEST: rejects unpermitted file type (.exe)', async () => {
      await expect(
        handleRequestUpload(
          studentUser,
          publishedAssignment.id,
          {
            filename: 'malicious.exe',
            contentType: 'application/octet-stream',
            sizeBytes: 1024 * 100,
          },
          db,
          storage
        )
      ).rejects.toThrow('File type \'.exe\'');
    });

    it('NEGATIVE TEST: rejects oversized file (> 10 MB)', async () => {
      await expect(
        handleRequestUpload(
          studentUser,
          publishedAssignment.id,
          {
            filename: 'huge.pdf',
            contentType: 'application/pdf',
            sizeBytes: 11 * 1024 * 1024,
          },
          db,
          storage
        )
      ).rejects.toThrow('exceeds the maximum allowed limit');
    });

    it('NEGATIVE TEST: blocks late upload when late_policy is block', async () => {
      await expect(
        handleRequestUpload(
          studentUser,
          lateBlockedAssignment.id,
          {
            filename: 'late.pdf',
            contentType: 'application/pdf',
            sizeBytes: 1024,
          },
          db,
          storage
        )
      ).rejects.toThrow('late submissions are blocked');
    });
  });

  describe('2. Finalize Direct Upload (handleFinalizeSubmission)', () => {
    it('verifies S3 object existence, records version 1, and generates receipt', async () => {
      // 1. Request upload
      const uploadRes = await handleRequestUpload(
        studentUser,
        publishedAssignment.id,
        {
          filename: 'architecture.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1024 * 200,
        },
        db,
        storage
      );

      // Simulate browser uploading directly to S3
      storage.mockUpload(uploadRes.data.s3_key, 1024 * 200, 'application/pdf');

      // 2. Finalize
      const finalizeRes = await handleFinalizeSubmission(
        studentUser,
        {
          draftSubmissionId: uploadRes.data.draft_submission_id,
          assignmentId: publishedAssignment.id,
          s3Key: uploadRes.data.s3_key,
          filename: 'architecture.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1024 * 200,
        },
        db,
        storage
      );

      expect(finalizeRes.data.submission_id).toBe(uploadRes.data.draft_submission_id);
      expect(finalizeRes.data.version).toBe(1);
      expect(finalizeRes.data.is_late).toBe(false);
      expect(finalizeRes.data.status).toBe('submitted');
      expect(finalizeRes.data.receipt_id).toBeDefined();
    });

    it('NEGATIVE TEST: fails finalize if file was not actually uploaded to S3', async () => {
      const uploadRes = await handleRequestUpload(
        studentUser,
        publishedAssignment.id,
        {
          filename: 'phantom.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1024,
        },
        db,
        storage
      );

      // Do NOT mock upload to S3

      await expect(
        handleFinalizeSubmission(
          studentUser,
          {
            draftSubmissionId: uploadRes.data.draft_submission_id,
            assignmentId: publishedAssignment.id,
            s3Key: uploadRes.data.s3_key,
            filename: 'phantom.pdf',
            contentType: 'application/pdf',
            sizeBytes: 1024,
          },
          db,
          storage
        )
      ).rejects.toThrow(AppError);
    });

    it('resubmission increments version number to v2 and keeps version history', async () => {
      // Version 1
      const up1 = await handleRequestUpload(
        studentUser,
        publishedAssignment.id,
        { filename: 'v1.pdf', contentType: 'application/pdf', sizeBytes: 100 },
        db,
        storage
      );
      storage.mockUpload(up1.data.s3_key, 100, 'application/pdf');
      await handleFinalizeSubmission(
        studentUser,
        {
          draftSubmissionId: up1.data.draft_submission_id,
          assignmentId: publishedAssignment.id,
          s3Key: up1.data.s3_key,
          filename: 'v1.pdf',
          contentType: 'application/pdf',
          sizeBytes: 100,
        },
        db,
        storage
      );

      // Version 2
      const up2 = await handleRequestUpload(
        studentUser,
        publishedAssignment.id,
        { filename: 'v2_revised.pdf', contentType: 'application/pdf', sizeBytes: 150 },
        db,
        storage
      );
      storage.mockUpload(up2.data.s3_key, 150, 'application/pdf');
      const fin2 = await handleFinalizeSubmission(
        studentUser,
        {
          draftSubmissionId: up2.data.draft_submission_id,
          assignmentId: publishedAssignment.id,
          s3Key: up2.data.s3_key,
          filename: 'v2_revised.pdf',
          contentType: 'application/pdf',
          sizeBytes: 150,
        },
        db,
        storage
      );

      expect(fin2.data.version).toBe(2);

      // Check student submission query returns version history
      const mySub = await handleGetMySubmission(studentUser, publishedAssignment.id, db);
      expect(mySub.data.submission?.latest_version).toBe(2);
      expect(mySub.data.versions.length).toBe(2);
      expect(mySub.data.versions[0]?.version).toBe(2);
      expect(mySub.data.versions[1]?.version).toBe(1);
    });
  });

  describe('3. Download & Security Isolation', () => {
    let submissionId: string;

    beforeEach(async () => {
      const up = await handleRequestUpload(
        studentUser,
        publishedAssignment.id,
        { filename: 'final_paper.pdf', contentType: 'application/pdf', sizeBytes: 500 },
        db,
        storage
      );
      storage.mockUpload(up.data.s3_key, 500, 'application/pdf');
      const fin = await handleFinalizeSubmission(
        studentUser,
        {
          draftSubmissionId: up.data.draft_submission_id,
          assignmentId: publishedAssignment.id,
          s3Key: up.data.s3_key,
          filename: 'final_paper.pdf',
          contentType: 'application/pdf',
          sizeBytes: 500,
        },
        db,
        storage
      );
      submissionId = fin.data.submission_id;
    });

    it('allows student owner to download their own submission via presigned GET', async () => {
      const res = await handleDownloadSubmission(studentUser, submissionId, 1, db, storage);
      expect(res.data.download_url).toContain('https://s3.us-east-1.amazonaws.com');
      expect(res.data.filename).toBe('final_paper.pdf');
    });

    it('NEGATIVE TEST: rejects other student attempting to download submission (G3 & US-3)', async () => {
      await expect(
        handleDownloadSubmission(otherStudentUser, submissionId, 1, db, storage)
      ).rejects.toThrow(ForbiddenError);
    });

    it('allows course teacher to download submission and logs audit record', async () => {
      const res = await handleDownloadSubmission(teacherUser, submissionId, 1, db, storage);
      expect(res.data.download_url).toBeDefined();

      // Check audit log recorded teacher download per PRD.md FR-AUD-01
      const audit = db.auditLogs.find((l) => l.action === 'SUBMISSION_DOWNLOADED');
      expect(audit).toBeDefined();
      expect(audit?.actor_id).toBe(teacherUser.id);
    });

    it('NEGATIVE TEST: rejects other teacher from downloading submission', async () => {
      await expect(
        handleDownloadSubmission(otherTeacherUser, submissionId, 1, db, storage)
      ).rejects.toThrow(ForbiddenError);
    });

    it('allows teacher to list submissions for assignment', async () => {
      const res = await handleListSubmissions(teacherUser, publishedAssignment.id, db);
      expect(res.data.length).toBeGreaterThan(0);
      expect(res.data[0]?.student_id).toBe(studentUser.id);
    });
  });
});
