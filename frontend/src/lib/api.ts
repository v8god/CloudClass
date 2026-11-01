/**
 * CloudClass Shared API Client Service
 * Connects frontend directly to the shared backend on port 3000 (or dev proxy).
 * Enables multi-device data sharing across all devices on the network.
 */

import {
  MockAssignment,
  MockSubmission,
  MockCourse,
  MockUserRecord,
  MockDocumentRecord,
  MockAuditEntry,
} from './mockData.js';
import { AuthUser } from './auth.js';

// If running on Vite dev server (port 5173), proxy to :3000.
// If running on host (port 3000), use same-origin /api.
// If running on a mobile or secondary device, use origin or fallback port 3000.
const getApiBaseUrl = (): string => {
  if (typeof window === 'undefined') return 'http://localhost:3000/api';
  const { protocol, hostname, port } = window.location;
  if (port === '5173') {
    return '/api'; // Proxied by Vite config
  }
  if (port === '3000') {
    return '/api';
  }
  // If loaded via custom IP or port
  return `${protocol}//${hostname}:3000/api`;
};

const API_BASE = getApiBaseUrl();

function getAuthToken(): string | null {
  try {
    const raw = localStorage.getItem('cloudclass_auth_session');
    if (!raw) return null;
    const session = JSON.parse(raw);
    return session.accessToken || null;
  } catch {
    return null;
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});

  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMsg = `Server error (${response.status})`;
    try {
      const errJson = await response.json();
      if (errJson && errJson.error) {
        errorMsg = errJson.error;
      }
    } catch {}
    throw new Error(errorMsg);
  }

  return response.json() as Promise<T>;
}

export const api = {
  async isBackendAvailable(): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/courses`, { method: 'GET' });
      return res.ok;
    } catch {
      return false;
    }
  },

  // Auth
  async login(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
    return request<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async getMe(): Promise<{ user: AuthUser }> {
    return request<{ user: AuthUser }>('/auth/me');
  },

  async logout(): Promise<void> {
    try {
      await request('/auth/logout', { method: 'POST' });
    } catch {}
  },

  // Courses
  async getCourses(): Promise<MockCourse[]> {
    return request<MockCourse[]>('/courses');
  },

  async createCourse(course: {
    code: string;
    title: string;
    teacherEmail?: string;
    teacherId?: string;
    schedule?: string;
    room?: string;
    syllabusUrl?: string;
    enrolledStudentIds?: string[];
  }): Promise<MockCourse> {
    return request<MockCourse>('/courses', {
      method: 'POST',
      body: JSON.stringify(course),
    });
  },

  async updateCourse(code: string, updates: Partial<MockCourse>): Promise<void> {
    await request(`/courses/${encodeURIComponent(code)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async deleteCourse(code: string): Promise<void> {
    await request(`/courses/${encodeURIComponent(code)}`, {
      method: 'DELETE',
    });
  },

  async updateEnrollments(code: string, enrolledStudentIds: string[]): Promise<void> {
    await request(`/courses/${encodeURIComponent(code)}/enrollments`, {
      method: 'PUT',
      body: JSON.stringify({ enrolledStudentIds }),
    });
  },

  // Assignments
  async getAssignments(): Promise<MockAssignment[]> {
    return request<MockAssignment[]>('/assignments');
  },

  async createAssignment(assignmentData: Omit<MockAssignment, 'id'> & { id?: string }): Promise<MockAssignment> {
    return request<MockAssignment>('/assignments', {
      method: 'POST',
      body: JSON.stringify(assignmentData),
    });
  },

  async updateAssignment(id: string, updates: Partial<MockAssignment>): Promise<void> {
    await request(`/assignments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async publishAssignment(id: string): Promise<void> {
    await request(`/assignments/${id}/publish`, {
      method: 'POST',
    });
  },

  async deleteAssignment(id: string): Promise<void> {
    await request(`/assignments/${id}`, {
      method: 'DELETE',
    });
  },

  // Submissions
  async getSubmissions(): Promise<MockSubmission[]> {
    return request<MockSubmission[]>('/submissions');
  },

  async submitWork(
    assignmentId: string,
    file: File,
    studentId: string,
    studentName: string
  ): Promise<MockSubmission> {
    // Read file bytes as base64 for reliable transmission
    const arrayBuffer = await file.arrayBuffer();
    const base64 = btoa(
      new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
    );

    return request<MockSubmission>(`/assignments/${assignmentId}/submit`, {
      method: 'POST',
      body: JSON.stringify({
        studentId,
        studentName,
        filename: file.name,
        sizeBytes: file.size,
        contentType: file.type || 'application/pdf',
        fileBase64: base64,
      }),
    });
  },

  // Evaluations
  async saveEvaluation(
    submissionId: string,
    marks: number,
    feedback: string,
    publishNow: boolean,
    gradedBy?: string
  ): Promise<void> {
    await request(`/submissions/${submissionId}/evaluate`, {
      method: 'PUT',
      body: JSON.stringify({ marks, feedback, publishNow, gradedBy }),
    });
  },

  async publishAllGrades(assignmentId: string): Promise<void> {
    await request(`/assignments/${assignmentId}/publish-grades`, {
      method: 'POST',
    });
  },

  // Users
  async getUsers(): Promise<MockUserRecord[]> {
    return request<MockUserRecord[]>('/users');
  },

  async createUser(userData: {
    fullName: string;
    email: string;
    role: 'student' | 'teacher' | 'admin';
    department?: string;
    studentOrFacultyId?: string;
    password?: string;
  }): Promise<MockUserRecord> {
    return request<MockUserRecord>('/admin/users', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  },

  async changeUserRole(userId: string, role: 'student' | 'teacher' | 'admin'): Promise<void> {
    await request(`/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    });
  },

  async toggleUserBan(userId: string): Promise<{ status: 'active' | 'banned' }> {
    return request<{ status: 'active' | 'banned' }>(`/users/${userId}/status`, {
      method: 'PUT',
    });
  },

  // Documents & Institutional Policies
  async getDocuments(): Promise<MockDocumentRecord[]> {
    return request<MockDocumentRecord[]>('/documents');
  },

  async uploadDocument(
    file: File,
    title: string,
    category: 'institutional' | 'assignment_brief',
    metadata?: {
      description?: string;
      targetRoles?: ('student' | 'teacher')[];
      displayDuration?: 'always' | 'until_date';
      expiresAt?: string | null;
      imageUrl?: string | null;
      pdfUrl?: string | null;
      uploadedBy?: string;
    }
  ): Promise<MockDocumentRecord> {
    const arrayBuffer = await file.arrayBuffer();
    const base64 = btoa(
      new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
    );

    return request<MockDocumentRecord>('/documents', {
      method: 'POST',
      body: JSON.stringify({
        title,
        filename: file.name,
        fileSizeBytes: file.size,
        fileType: file.type || 'application/pdf',
        category,
        uploadedBy: metadata?.uploadedBy || 'System Administrator',
        description: metadata?.description,
        targetRoles: metadata?.targetRoles,
        displayDuration: metadata?.displayDuration,
        expiresAt: metadata?.expiresAt,
        imageUrl: metadata?.imageUrl,
        pdfUrl: metadata?.pdfUrl,
        fileBase64: base64,
      }),
    });
  },

  async deleteDocument(docId: string): Promise<void> {
    await request(`/documents/${docId}`, {
      method: 'DELETE',
    });
  },

  async getPolicyAcknowledgements(): Promise<Record<string, string[]>> {
    return request<Record<string, string[]>>('/policies/acknowledgements');
  },

  async acknowledgePolicy(docId: string, userId: string): Promise<void> {
    await request(`/policies/${docId}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  },

  // Audit Logs
  async getAuditLogs(): Promise<MockAuditEntry[]> {
    return request<MockAuditEntry[]>('/audit');
  },

  async addAuditLog(action: string, target: string, actorName?: string, actorRole?: string, details?: unknown): Promise<void> {
    await request('/audit', {
      method: 'POST',
      body: JSON.stringify({ action, target, actorName, actorRole, details }),
    });
  },

  // Download URL
  getDownloadUrl(filePathOrKey: string, filename?: string): string {
    const name = filename || 'document.pdf';
    return `${API_BASE}/files/download?path=${encodeURIComponent(filePathOrKey)}&name=${encodeURIComponent(name)}`;
  },
};

