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

// In all browser environments (Vite dev proxy, Node unified server, Render, Railway, VPS),
// relative '/api' routes directly to the shared backend on the same origin without port mismatch.
const getApiBaseUrl = (): string => {
  if (typeof window === 'undefined') return 'http://localhost:3000/api';
  return '/api';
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
    let errJson: any = null;
    try {
      errJson = await response.json();
      if (errJson && (errJson.error || errJson.message)) {
        errorMsg = errJson.message || errJson.error;
      }
    } catch {}
    const err: any = new Error(errorMsg);
    if (errJson) {
      err.data = errJson;
      err.code = errJson.error;
      err.category = errJson.category;
      err.reason = errJson.reason;
      err.bannedAt = errJson.bannedAt;
    }
    throw err;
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

  // =========================================================================
  // --- AI ASSIGNMENT STUDIO & REFERENCE MATERIALS ---
  // =========================================================================
  async getReferenceMaterials(courseId?: string): Promise<any[]> {
    const q = courseId ? `?courseId=${encodeURIComponent(courseId)}` : '';
    return request<any[]>(`/reference-materials${q}`);
  },

  async uploadReferenceMaterial(
    file: File,
    courseId?: string,
    title?: string
  ): Promise<any> {
    const arrayBuffer = await file.arrayBuffer();
    const base64 = btoa(
      new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
    );
    return request<any>('/reference-materials/upload', {
      method: 'POST',
      body: JSON.stringify({
        courseId,
        title: title || file.name,
        filename: file.name,
        fileType: file.type || 'application/pdf',
        fileBase64: base64,
      }),
    });
  },

  async deleteReferenceMaterial(id: string): Promise<void> {
    await request(`/reference-materials/${id}`, { method: 'DELETE' });
  },

  async generateAssignment(params: {
    courseId: string;
    title?: string;
    topic?: string;
    targetClass?: string;
    referenceMaterialIds: string[];
    sectionCount?: number;
    questionsPerSection?: number;
    sectionsConfig?: any[];
    bloomsTaxonomy?: string;
    difficulty?: string;
    deliveryMode?: 'interactive' | 'pdf';
    timeLimitMinutes?: number;
  }): Promise<any> {
    return request<any>('/ai/generate-assignment', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async getStudentAssessmentResult(assignmentId: string): Promise<any> {
    return request<any>(`/student/assessments/${assignmentId}/result`);
  },

  async regenerateQuestion(params: {
    questionType: string;
    topic?: string;
    difficulty?: string;
    referenceMaterialIds?: string[];
  }): Promise<any> {
    return request<any>('/ai/regenerate-question', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async refineAssignment(params: {
    currentAssignment: any;
    revisionInstructions: string;
    courseId?: string;
    targetClass?: string;
    topic?: string;
  }): Promise<any> {
    return request<any>('/ai/refine-assignment', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async saveCanonicalAssignment(assignmentData: any): Promise<any> {
    return request<any>('/assignments/builder', {
      method: 'POST',
      body: JSON.stringify(assignmentData),
    });
  },

  async getCanonicalAssignment(id: string): Promise<any> {
    return request<any>(`/assignments/${id}/builder`);
  },

  // AI Provider Keys & Dynamic Failover Pool
  async getAiProviders(): Promise<Record<string, any>> {
    return request<Record<string, any>>('/ai/providers');
  },

  async getAiAlertConfig(): Promise<{ recipientEmail: string }> {
    return request<{ recipientEmail: string }>('/ai/alert-config');
  },

  async updateAiAlertConfig(recipientEmail: string): Promise<{ success: boolean; recipientEmail: string }> {
    return request<{ success: boolean; recipientEmail: string }>('/ai/alert-config', {
      method: 'POST',
      body: JSON.stringify({ recipientEmail }),
    });
  },

  async getAiKeys(): Promise<any[]> {
    return request<any[]>('/ai/keys');
  },

  async addAiKey(data: {
    provider: string;
    apiKey: string;
    label?: string;
    priority?: number;
    model?: string;
    baseUrl?: string;
  }): Promise<any> {
    return request<any>('/ai/keys', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async reorderAiKeys(orderedIds: string[]): Promise<any> {
    return request<any>('/ai/keys/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds }),
    });
  },

  async revealAiKey(id: string): Promise<{ apiKey: string }> {
    return request<{ apiKey: string }>(`/ai/keys/${id}/reveal`);
  },

  async deleteAiKey(id: string): Promise<void> {
    await request(`/ai/keys/${id}`, { method: 'DELETE' });
  },

  async testAiKey(id: string): Promise<any> {
    return request<any>(`/ai/keys/${id}/test`, { method: 'POST' });
  },

  async convertAssignmentMode(id: string, targetMode: 'pdf' | 'interactive'): Promise<void> {
    await request(`/assignments/${id}/convert`, {
      method: 'POST',
      body: JSON.stringify({ targetMode }),
    });
  },

  // =========================================================================
  // --- STUDENT INTERACTIVE ASSESSMENT ---
  // =========================================================================
  async startAssessment(assignmentId: string): Promise<any> {
    return request<any>('/assessments/start', {
      method: 'POST',
      body: JSON.stringify({ assignmentId }),
    });
  },

  async saveAssessmentAnswer(
    attemptId: string,
    questionId: string,
    studentAnswer: any,
    isFlagged?: boolean,
    timeRemainingSeconds?: number
  ): Promise<void> {
    await request(`/assessments/${attemptId}/save-answer`, {
      method: 'POST',
      body: JSON.stringify({ questionId, studentAnswer, isFlagged, timeRemainingSeconds }),
    });
  },

  async submitAssessment(attemptId: string): Promise<any> {
    return request<any>(`/assessments/${attemptId}/submit`, {
      method: 'POST',
    });
  },

  // =========================================================================
  // --- TEACHER REVIEW & STUDENT DIRECTORY ---
  // =========================================================================
  async getTeacherAttempts(): Promise<any[]> {
    return request<any[]>('/teacher/attempts');
  },

  async getTeacherAttemptDetail(attemptId: string): Promise<any> {
    return request<any>(`/teacher/attempts/${attemptId}`);
  },

  async gradeTeacherAttempt(
    attemptId: string,
    answers: Array<{ questionId: string; manualMarks: number; feedback?: string }>,
    publishGrade = false
  ): Promise<void> {
    await request(`/teacher/attempts/${attemptId}/grade`, {
      method: 'POST',
      body: JSON.stringify({ answers, publishGrade }),
    });
  },

  async getTeacherStudents(): Promise<any[]> {
    return request<any[]>('/teacher/students');
  },

  // =========================================================================
  // --- ADMINISTRATOR STRUCTURED BANNING & MONITORING ---
  // =========================================================================
  async banUserStructured(
    userId: string,
    category: string,
    reason: string
  ): Promise<any> {
    return request<any>(`/admin/users/${userId}/ban`, {
      method: 'POST',
      body: JSON.stringify({ category, reason }),
    });
  },

  async unbanUser(userId: string): Promise<any> {
    return request<any>(`/admin/users/${userId}/unban`, {
      method: 'POST',
    });
  },

  async getAdminMonitoring(): Promise<any> {
    return request<any>('/admin/monitoring');
  },
};

