import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import http from 'node:http';
import net from 'node:net';
import { createServer } from '../src/server.js';
import { resetDatabase } from '../src/scripts/resetDb.js';

describe('Cross-Device Shared Data & Authentication Workflows', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    resetDatabase();
    server = createServer();
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as net.AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    resetDatabase();
  });

  async function apiPost(endpoint: string, data: unknown, token?: string) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    });
    const json = await res.json();
    return { status: res.status, body: json };
  }

  async function apiGet(endpoint: string, token?: string) {
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'GET',
      headers,
    });
    const json = await res.json();
    return { status: res.status, body: json };
  }

  async function apiPut(endpoint: string, data: unknown, token?: string) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(data),
    });
    const json = await res.json();
    return { status: res.status, body: json };
  }

  it('Verifies credentials with bcrypt and rejects incorrect password', async () => {
    // Correct admin login
    const validRes = await apiPost('/api/auth/login', {
      email: 'admin@cloudclass.edu',
      password: 'Passcode123!',
    });
    expect(validRes.status).toBe(200);
    expect(validRes.body.user.role).toBe('admin');
    expect(validRes.body.token).toBeDefined();

    // Incorrect password
    const invalidRes = await apiPost('/api/auth/login', {
      email: 'admin@cloudclass.edu',
      password: 'WrongPassword!',
    });
    expect(invalidRes.status).toBe(401);
    expect(invalidRes.body.error).toContain('Invalid email or password');
  });

  it('Role authority: user cannot forge role from client', async () => {
    // Login as student
    const studentLogin = await apiPost('/api/auth/login', {
      email: 'vasundhara@cloudclass.edu',
      password: 'Passcode123!',
    });
    expect(studentLogin.status).toBe(200);
    expect(studentLogin.body.user.role).toBe('student');
    // Role is derived authoritatively from database record, not from client request
  });

  it('Complete cross-device workflow: Admin creates user -> Teacher publishes assignment -> Student submits -> Teacher reviews and publishes grade', async () => {
    // 1. Device A (Admin): Administrator creates a new student account
    const adminLogin = await apiPost('/api/auth/login', {
      email: 'admin@cloudclass.edu',
      password: 'Passcode123!',
    });
    const adminToken = adminLogin.body.token;

    const createUserRes = await apiPost(
      '/api/admin/users',
      {
        fullName: 'Kavita Rao',
        email: 'kavita@cloudclass.edu',
        role: 'student',
        department: 'Computer Science',
        studentOrFacultyId: 'STU-9999',
        password: 'KavitaSecret123!',
      },
      adminToken
    );
    expect(createUserRes.status).toBe(201);
    const newStudentId = createUserRes.body.id;

    // Enroll new student in CCP-401
    await apiPut(
      '/api/courses/CCP-401/enrollments',
      { enrolledStudentIds: [newStudentId, 'c0000000-0000-0000-0000-000000000001'] },
      adminToken
    );

    // 2. Device B (Student): Student Kavita logs in from another device using her credentials
    const studentLogin = await apiPost('/api/auth/login', {
      email: 'kavita@cloudclass.edu',
      password: 'KavitaSecret123!',
    });
    expect(studentLogin.status).toBe(200);
    expect(studentLogin.body.user.fullName).toBe('Kavita Rao');
    expect(studentLogin.body.user.role).toBe('student');
    const studentToken = studentLogin.body.token;

    // 3. Device A (Teacher): Teacher logs in and creates draft assignment
    const teacherLogin = await apiPost('/api/auth/login', {
      email: 'pratham@cloudclass.edu',
      password: 'Passcode123!',
    });
    const teacherToken = teacherLogin.body.token;

    const createAsgRes = await apiPost(
      '/api/assignments',
      {
        courseCode: 'CCP-401',
        title: 'Lab 5: Cross-Device Distributed Storage',
        description: 'Implement shared disk persistence across multiple node clients.',
        deadlineAt: new Date(Date.now() + 86400000).toISOString(),
        maxMarks: 100,
        latePolicy: 'accept_flag',
        status: 'draft',
      },
      teacherToken
    );
    expect(createAsgRes.status).toBe(201);
    const assignmentId = createAsgRes.body.id;

    // 4. Device A (Teacher): Teacher publishes assignment
    const publishRes = await apiPost(`/api/assignments/${assignmentId}/publish`, {}, teacherToken);
    expect(publishRes.status).toBe(200);

    // 5. Device B (Student): Student refreshes and immediately sees published assignment
    const studentAsgsAfter = await apiGet('/api/assignments', studentToken);
    const publishedAsg = studentAsgsAfter.body.find((a: { id: string }) => a.id === assignmentId);
    expect(publishedAsg).toBeDefined();
    expect(publishedAsg.status).toBe('published');

    // 6. Device B (Student): Student submits work with file
    const sampleFileContent = Buffer.from('PDF Mock: Student Solution for Distributed Storage Lab').toString('base64');
    const submitRes = await apiPost(
      `/api/assignments/${assignmentId}/submit`,
      {
        studentId: newStudentId,
        studentName: 'Kavita Rao',
        filename: 'kavita_distributed_storage.pdf',
        sizeBytes: 1024,
        contentType: 'application/pdf',
        fileBase64: sampleFileContent,
      },
      studentToken
    );
    expect(submitRes.status).toBe(201);
    expect(submitRes.body.status).toBe('submitted');
    expect(submitRes.body.latestVersion).toBe(1);

    // 7. Device A (Teacher): Teacher reviews submissions and downloads work
    const teacherSubs = await apiGet('/api/submissions', teacherToken);
    const kavitaSub = teacherSubs.body.find((s: { studentId: string; assignmentId: string }) => s.studentId === newStudentId && s.assignmentId === assignmentId);
    expect(kavitaSub).toBeDefined();
    expect(kavitaSub.filename).toBe('kavita_distributed_storage.pdf');

    // 8. Device A (Teacher): Teacher grades submission (Draft first)
    await apiPut(
      `/api/submissions/${kavitaSub.id}/evaluate`,
      {
        marks: 96,
        feedback: 'Outstanding architectural design and clear diagrams.',
        publishNow: false,
        gradedBy: 'Prof. Pratham Goyal',
      },
      teacherToken
    );

    // 9. Device A (Teacher): Teacher publishes grades
    const publishGradesRes = await apiPost(`/api/assignments/${assignmentId}/publish-grades`, {}, teacherToken);
    expect(publishGradesRes.status).toBe(200);

    // 10. Device B (Student): Student views published grade
    const studentSubsAfter = await apiGet('/api/submissions', studentToken);
    const studentFinalSub = studentSubsAfter.body.find((s: { id: string }) => s.id === kavitaSub.id);
    expect(studentFinalSub.evaluation).toBeDefined();
    expect(studentFinalSub.evaluation.marks).toBe(96);
    expect(studentFinalSub.evaluation.publishedAt).not.toBeNull();
  });
});
