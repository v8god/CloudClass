/**
 * CloudClass Business Rules & Validation Tests
 * Reference: Rules.md §8.2, PRD.md §6.4 & §8
 */

import { describe, it, expect } from 'vitest';
import {
  validateFileType,
  validateFileSize,
  checkDeadlinePolicy,
  validateUploadEligibility,
  validateMarks,
} from '../src/lib/validation.js';
import { Assignment } from '../src/lib/types.js';

describe('Validation & Business Rules Module (validation.ts)', () => {
  const allowedTypes = ['.pdf', '.docx', 'application/pdf', 'application/zip', '.zip'];
  const maxSizeBytes = 10 * 1024 * 1024; // 10 MB

  describe('1. File Type Validation', () => {
    it('accepts permitted extensions and MIME types', () => {
      expect(validateFileType('report.pdf', 'application/pdf', allowedTypes).valid).toBe(true);
      expect(validateFileType('assignment.docx', 'application/vnd.custom', allowedTypes).valid).toBe(true);
      expect(validateFileType('archive.zip', 'application/zip', allowedTypes).valid).toBe(true);
    });

    it('NEGATIVE TEST: rejects unpermitted file extensions (.exe, .sh, .js)', () => {
      const exeResult = validateFileType('malicious.exe', 'application/octet-stream', allowedTypes);
      expect(exeResult.valid).toBe(false);
      expect(exeResult.error).toContain('is not permitted');

      const shResult = validateFileType('script.sh', 'text/x-sh', allowedTypes);
      expect(shResult.valid).toBe(false);
    });
  });

  describe('2. File Size Validation', () => {
    it('accepts files within maximum permitted size', () => {
      expect(validateFileSize(1024 * 500, maxSizeBytes).valid).toBe(true); // 500 KB
      expect(validateFileSize(maxSizeBytes, maxSizeBytes).valid).toBe(true); // Exact 10 MB
    });

    it('NEGATIVE TEST: rejects empty files (0 bytes)', () => {
      const zeroResult = validateFileSize(0, maxSizeBytes);
      expect(zeroResult.valid).toBe(false);
      expect(zeroResult.error).toContain('File is empty');
    });

    it('NEGATIVE TEST: rejects oversized files (> 10 MB)', () => {
      const oversizedResult = validateFileSize(maxSizeBytes + 1, maxSizeBytes);
      expect(oversizedResult.valid).toBe(false);
      expect(oversizedResult.error).toContain('exceeds the maximum allowed limit');
    });
  });

  describe('3. Deadline Enforcement & Late Policies', () => {
    const pastDeadline = '2026-10-25T12:00:00Z';
    const futureDeadline = '2026-11-05T12:00:00Z';
    const currentTime = new Date('2026-10-27T12:00:00Z');

    it('identifies on-time submissions', () => {
      const result = checkDeadlinePolicy(futureDeadline, 'block', currentTime);
      expect(result.isLate).toBe(false);
      expect(result.canSubmit).toBe(true);
    });

    it('NEGATIVE TEST: blocks late submissions when late_policy is "block"', () => {
      const result = checkDeadlinePolicy(pastDeadline, 'block', currentTime);
      expect(result.isLate).toBe(true);
      expect(result.canSubmit).toBe(false);
      expect(result.reason).toContain('late submissions are blocked');
    });

    it('permits late submissions with late flag when late_policy is "accept_flag"', () => {
      const result = checkDeadlinePolicy(pastDeadline, 'accept_flag', currentTime);
      expect(result.isLate).toBe(true);
      expect(result.canSubmit).toBe(true);
      expect(result.reason).toContain('recorded as late');
    });
  });

  describe('4. Full Upload Eligibility (validateUploadEligibility)', () => {
    const mockAssignment: Assignment = {
      id: 'asg-1',
      course_id: 'crs-1',
      title: 'Cloud Architecture Report',
      description: 'Write an architecture brief',
      deadline_at: '2026-11-01T23:59:59Z',
      max_marks: 100,
      late_policy: 'accept_flag',
      allowed_types: allowedTypes,
      max_size_bytes: maxSizeBytes,
      status: 'published',
      published_at: '2026-10-20T10:00:00Z',
      created_by: 'teacher-1',
      created_at: '2026-10-20T10:00:00Z',
    };

    it('approves compliant submission', () => {
      const eligibility = validateUploadEligibility(
        mockAssignment,
        'my_submission.pdf',
        'application/pdf',
        2 * 1024 * 1024,
        new Date('2026-10-27T10:00:00Z')
      );
      expect(eligibility.isLate).toBe(false);
    });

    it('NEGATIVE TEST: rejects upload to unpublished (draft) assignment', () => {
      const draftAssignment = { ...mockAssignment, status: 'draft' as const };
      expect(() =>
        validateUploadEligibility(
          draftAssignment,
          'report.pdf',
          'application/pdf',
          1024,
          new Date('2026-10-27T10:00:00Z')
        )
      ).toThrow('This assignment is not currently open');
    });
  });

  describe('5. Marks Validation', () => {
    const maxMarks = 100;

    it('accepts valid numeric marks within 0 to max_marks', () => {
      expect(() => validateMarks(0, maxMarks)).not.toThrow();
      expect(() => validateMarks(88.5, maxMarks)).not.toThrow();
      expect(() => validateMarks(100, maxMarks)).not.toThrow();
    });

    it('NEGATIVE TEST: rejects negative marks', () => {
      expect(() => validateMarks(-5, maxMarks)).toThrow('Marks cannot be negative');
    });

    it('NEGATIVE TEST: rejects marks exceeding max marks', () => {
      expect(() => validateMarks(105, maxMarks)).toThrow('cannot exceed the maximum assignment marks');
    });

    it('NEGATIVE TEST: rejects NaN marks', () => {
      expect(() => validateMarks(NaN, maxMarks)).toThrow('Marks must be a valid number');
    });
  });
});
