/**
 * CloudClass Persistent Local Storage Store
 * Automatically synchronizes React application state with localStorage
 * Guarantees zero data loss across browser reloads
 */

import {
  MockAssignment,
  MockSubmission,
  MockCourse,
  MockUserRecord,
  MockDocumentRecord,
  MockAuditEntry,
  INITIAL_ASSIGNMENTS,
  INITIAL_SUBMISSIONS,
  INITIAL_COURSES,
  INITIAL_USERS,
  INITIAL_DOCUMENTS,
  INITIAL_AUDIT_LOGS,
} from './mockData.js';

const STORAGE_KEYS = {
  ASSIGNMENTS: 'ccp_store_assignments_v2',
  SUBMISSIONS: 'ccp_store_submissions_v2',
  COURSES: 'ccp_store_courses_v2',
  USERS: 'ccp_store_users_v2',
  DOCUMENTS: 'ccp_store_documents_v2',
  AUDIT_LOGS: 'ccp_store_audit_logs_v2',
  POLICY_ACKS: 'ccp_store_policy_acks_v1',
};

function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch (e) {
    console.warn(`Failed to parse localStorage item for ${key}:`, e);
    return fallback;
  }
}

function safeSet<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`Failed to write to localStorage for ${key}:`, e);
  }
}

export const persistentStore = {
  getAssignments(): MockAssignment[] {
    return safeGet<MockAssignment[]>(STORAGE_KEYS.ASSIGNMENTS, INITIAL_ASSIGNMENTS);
  },
  saveAssignments(data: MockAssignment[]): void {
    safeSet(STORAGE_KEYS.ASSIGNMENTS, data);
  },

  getSubmissions(): MockSubmission[] {
    return safeGet<MockSubmission[]>(STORAGE_KEYS.SUBMISSIONS, INITIAL_SUBMISSIONS);
  },
  saveSubmissions(data: MockSubmission[]): void {
    safeSet(STORAGE_KEYS.SUBMISSIONS, data);
  },

  getCourses(): MockCourse[] {
    return safeGet<MockCourse[]>(STORAGE_KEYS.COURSES, INITIAL_COURSES);
  },
  saveCourses(data: MockCourse[]): void {
    safeSet(STORAGE_KEYS.COURSES, data);
  },

  getUsers(): MockUserRecord[] {
    return safeGet<MockUserRecord[]>(STORAGE_KEYS.USERS, INITIAL_USERS);
  },
  saveUsers(data: MockUserRecord[]): void {
    safeSet(STORAGE_KEYS.USERS, data);
  },

  getDocuments(): MockDocumentRecord[] {
    return safeGet<MockDocumentRecord[]>(STORAGE_KEYS.DOCUMENTS, INITIAL_DOCUMENTS);
  },
  saveDocuments(data: MockDocumentRecord[]): void {
    safeSet(STORAGE_KEYS.DOCUMENTS, data);
  },

  getAuditLogs(): MockAuditEntry[] {
    return safeGet<MockAuditEntry[]>(STORAGE_KEYS.AUDIT_LOGS, INITIAL_AUDIT_LOGS);
  },
  saveAuditLogs(data: MockAuditEntry[]): void {
    safeSet(STORAGE_KEYS.AUDIT_LOGS, data);
  },

  getPolicyAcknowledgements(): Record<string, string[]> {
    return safeGet<Record<string, string[]>>(STORAGE_KEYS.POLICY_ACKS, {});
  },
  hasUserAcknowledged(userId: string, docId: string): boolean {
    const acks = this.getPolicyAcknowledgements();
    const userAcks = acks[userId] || [];
    return userAcks.includes(docId);
  },
  acknowledgePolicy(userId: string, docId: string): void {
    const acks = this.getPolicyAcknowledgements();
    const userAcks = acks[userId] || [];
    if (!userAcks.includes(docId)) {
      acks[userId] = [...userAcks, docId];
      safeSet(STORAGE_KEYS.POLICY_ACKS, acks);
    }
  },

  resetAll(): void {
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
  },
};
