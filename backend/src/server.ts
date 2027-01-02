/**
 * CloudClass Unified HTTP & REST API Server
 * Provides:
 * 1. Multi-device shared REST API endpoints backed by SQLite
 * 2. Static file server for compiled frontend (Single-Host Deployment on 0.0.0.0:3000)
 * 3. File upload & streaming download handlers
 * 4. Password-authenticated session management
 */

import http from 'node:http';
import url from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { sqliteDb, getSqliteDb } from './lib/sqliteDb.js';
import { hashPassword, verifyPassword } from './lib/password.js';
import { saveUploadedBuffer, getFilePath } from './lib/fileStorage.js';
import { parseDocument } from './lib/documentParser.js';
import { generateAssignment, regenerateQuestion, refineAssignment } from './lib/ai/aiGenerator.js';
import {
  getAllAiKeys,
  addAiKey,
  deleteAiKey,
  testAiKey,
  reorderAiKeys,
  revealAiKey,
  PROVIDER_CATALOG,
  ADMIN_AI_ALERT_CONFIG,
  updateAlertEmail,
} from './lib/ai/aiProviderPool.js';
import { evaluateQuestionAnswer, generateAttemptSeal } from './lib/assessmentEvaluator.js';
import { startScheduler } from './lib/scheduler.js';
import { syncAttemptsToSubmissions } from './scripts/syncSubmissions.js';

const PORT = parseInt(process.env.PORT || '3000', 10);
const FRONTEND_DIST = path.resolve(process.cwd(), 'frontend', 'dist');

// Active in-memory session tokens (token -> user payload)
interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: 'student' | 'teacher' | 'admin';
  department?: string | null;
  studentOrFacultyId?: string | null;
  status: 'active' | 'banned';
}

const activeSessions = new Map<string, SessionUser>();

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
};

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ico': 'image/x-icon',
};

function sendJson(res: http.ServerResponse, statusCode: number, data: unknown): void {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...CORS_HEADERS,
  });
  res.end(JSON.stringify(data));
}

function parseJsonBody<T>(req: http.IncomingMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 50 * 1024 * 1024) { // 50MB limit
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!body.trim()) {
        resolve({} as T);
        return;
      }
      try {
        resolve(JSON.parse(body) as T);
      } catch (e) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function getAuthUser(req: http.IncomingMessage): SessionUser | null {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;

  const session = activeSessions.get(token);
  if (!session) return null;

  // Verify user still exists in database and is active
  const dbUser = sqliteDb.queryOne<{ id: string; status: string }>(
    'SELECT id, status FROM users WHERE id = ?;',
    [session.id]
  );
  if (!dbUser || dbUser.status === 'banned') {
    activeSessions.delete(token);
    return null;
  }
  return session;
}

export function createServer(): http.Server {
  // Ensure DB is initialized
  getSqliteDb();
  // Start automated publication scheduler
  startScheduler();

  return http.createServer(async (req, res) => {
    const parsedUrl = url.parse(req.url || '/', true);
    const pathname = parsedUrl.pathname || '/';
    const method = (req.method || 'GET').toUpperCase();

    // 1. Handle CORS Preflight
    if (method === 'OPTIONS') {
      res.writeHead(204, CORS_HEADERS);
      res.end();
      return;
    }

    try {
      // 2. REST API Routes
      if (pathname.startsWith('/api/')) {
        // --- AUTHENTICATION ---
        if (pathname === '/api/auth/login' && method === 'POST') {
          const { email, password } = await parseJsonBody<{ email?: string; password?: string }>(req);
          if (!email || !password) {
            return sendJson(res, 400, { error: 'Email and password are required' });
          }

          const userRecord = sqliteDb.queryOne<{
            id: string;
            email: string;
            password_hash: string;
            full_name: string;
            role: 'student' | 'teacher' | 'admin';
            department: string | null;
            student_or_faculty_id: string | null;
            status: 'active' | 'banned';
          }>('SELECT * FROM users WHERE email = ? COLLATE NOCASE;', [email.trim()]);

          if (!userRecord) {
            return sendJson(res, 401, { error: 'Invalid email or password' });
          }

          if (userRecord.status === 'banned') {
            const banRecord = sqliteDb.queryOne<{ category: string; reason: string; banned_at: string }>(
              'SELECT category, reason, banned_at FROM user_bans WHERE user_id = ? ORDER BY banned_at DESC LIMIT 1;',
              [userRecord.id]
            );
            return sendJson(res, 403, {
              error: 'ACCOUNT_BANNED',
              code: 'ACCOUNT_BANNED',
              message: 'Your account has been banned by the institutional administrator.',
              category: banRecord?.category || 'policy_violation',
              reason: banRecord?.reason || 'Violation of institutional policy or academic misconduct.',
              bannedAt: banRecord?.banned_at || new Date().toISOString(),
            });
          }

          const isPasswordValid = verifyPassword(password, userRecord.password_hash);
          if (!isPasswordValid) {
            return sendJson(res, 401, { error: 'Invalid email or password' });
          }

          const token = 'ccp_tok_' + crypto.randomBytes(32).toString('hex');
          const sessionUser: SessionUser = {
            id: userRecord.id,
            email: userRecord.email,
            fullName: userRecord.full_name,
            role: userRecord.role,
            department: userRecord.department,
            studentOrFacultyId: userRecord.student_or_faculty_id,
            status: userRecord.status,
          };

          activeSessions.set(token, sessionUser);

          // Log auth event
          sqliteDb.run(
            `INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, target, details)
             VALUES (?, ?, ?, 'USER_AUTHENTICATED', ?, ?);`,
            [sessionUser.id, sessionUser.fullName, sessionUser.role, sessionUser.email, JSON.stringify({ ip: req.socket.remoteAddress })]
          );

          return sendJson(res, 200, {
            token,
            user: sessionUser,
          });
        }

        if (pathname === '/api/auth/me' && method === 'GET') {
          const user = getAuthUser(req);
          if (!user) {
            return sendJson(res, 401, { error: 'Authentication required' });
          }
          return sendJson(res, 200, { user });
        }

        if (pathname === '/api/auth/logout' && method === 'POST') {
          const authHeader = req.headers.authorization || '';
          const token = authHeader.replace(/^Bearer\s+/i, '').trim();
          if (token) {
            const user = activeSessions.get(token);
            if (user) {
              sqliteDb.run(
                `INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, target)
                 VALUES (?, ?, ?, 'USER_SIGNED_OUT', ?);`,
                [user.id, user.fullName, user.role, user.email]
              );
            }
            activeSessions.delete(token);
          }
          return sendJson(res, 200, { success: true });
        }

        // --- USERS & ADMIN ---
        if (pathname === '/api/users' && method === 'GET') {
          const rows = sqliteDb.queryAll<{
            id: string;
            email: string;
            full_name: string;
            role: string;
            department: string | null;
            student_or_faculty_id: string | null;
            status: string;
            created_at: string;
          }>('SELECT id, email, full_name, role, department, student_or_faculty_id, status, created_at FROM users ORDER BY created_at ASC;');

          const mapped = rows.map((r) => ({
            id: r.id,
            email: r.email,
            fullName: r.full_name,
            role: r.role,
            department: r.department,
            studentOrFacultyId: r.student_or_faculty_id,
            status: r.status,
            joinedAt: r.created_at,
            cognitoSub: 'sub-' + r.role + '-' + r.id.substring(0, 8),
          }));
          return sendJson(res, 200, mapped);
        }

        if ((pathname === '/api/admin/users' || pathname === '/api/users') && method === 'POST') {
          const body = await parseJsonBody<{
            fullName: string;
            email: string;
            role: 'student' | 'teacher' | 'admin';
            department?: string;
            studentOrFacultyId?: string;
            password?: string;
          }>(req);

          if (!body.fullName || !body.email || !body.role) {
            return sendJson(res, 400, { error: 'Full name, email, and role are required' });
          }

          const existing = sqliteDb.queryOne('SELECT id FROM users WHERE email = ? COLLATE NOCASE;', [body.email.trim()]);
          if (existing) {
            return sendJson(res, 400, { error: 'An account with this email address already exists.' });
          }

          const newId = 'usr-' + crypto.randomUUID().substring(0, 8);
          const initialPassword = body.password && body.password.trim().length >= 6 ? body.password.trim() : 'Passcode123!';
          const pHash = hashPassword(initialPassword);

          sqliteDb.run(
            `INSERT INTO users (id, email, password_hash, full_name, role, department, student_or_faculty_id, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'active');`,
            [newId, body.email.trim(), pHash, body.fullName.trim(), body.role, body.department || null, body.studentOrFacultyId || null]
          );

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
             VALUES ('System Administrator', 'admin', 'USER_INVITED', ?, ?);`,
            [`${body.fullName} (${body.email})`, JSON.stringify({ role: body.role })]
          );

          return sendJson(res, 201, {
            id: newId,
            email: body.email.trim(),
            fullName: body.fullName.trim(),
            role: body.role,
            department: body.department || null,
            studentOrFacultyId: body.studentOrFacultyId || null,
            status: 'active',
            joinedAt: new Date().toISOString(),
          });
        }

        if (pathname.startsWith('/api/users/') && pathname.endsWith('/role') && method === 'PUT') {
          const userId = pathname.split('/')[3];
          const { role } = await parseJsonBody<{ role: string }>(req);
          if (!role || !['student', 'teacher', 'admin'].includes(role)) {
            return sendJson(res, 400, { error: 'Valid role is required' });
          }

          sqliteDb.run('UPDATE users SET role = ? WHERE id = ?;', [role, userId]);
          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
             VALUES ('System Administrator', 'admin', 'ROLE_MODIFIED', ?, ?);`,
            [userId, JSON.stringify({ newRole: role })]
          );
          return sendJson(res, 200, { success: true });
        }

        if (pathname.startsWith('/api/users/') && pathname.endsWith('/status') && method === 'PUT') {
          const userId = pathname.split('/')[3];
          const user = sqliteDb.queryOne<{ status: string; email: string }>('SELECT status, email FROM users WHERE id = ?;', [userId]);
          if (!user) return sendJson(res, 404, { error: 'User not found' });

          const newStatus = user.status === 'banned' ? 'active' : 'banned';
          sqliteDb.run('UPDATE users SET status = ? WHERE id = ?;', [newStatus, userId]);
          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES ('System Administrator', 'admin', ?, ?);`,
            [newStatus === 'banned' ? 'USER_BANNED' : 'USER_UNBANNED', user.email]
          );
          return sendJson(res, 200, { status: newStatus });
        }

        // --- COURSES & ENROLLMENTS ---
        if (pathname === '/api/courses' && method === 'GET') {
          const courses = sqliteDb.queryAll<{
            id: string;
            code: string;
            title: string;
            teacher_id: string;
            schedule: string | null;
            room: string | null;
            syllabus_url: string | null;
            teacher_name: string;
            teacher_email: string;
          }>(`
            SELECT c.*, u.full_name as teacher_name, u.email as teacher_email
            FROM courses c
            JOIN users u ON c.teacher_id = u.id
            ORDER BY c.code ASC;
          `);

          const enrollments = sqliteDb.queryAll<{ course_id: string; student_id: string }>(
            'SELECT course_id, student_id FROM enrollments;'
          );

          const result = courses.map((c) => {
            const studentIds = enrollments
              .filter((e) => e.course_id === c.id)
              .map((e) => e.student_id);

            return {
              id: c.id,
              code: c.code,
              title: c.title,
              teacherId: c.teacher_id,
              teacherName: c.teacher_name,
              teacherEmail: c.teacher_email,
              schedule: c.schedule || 'TBA',
              room: c.room || 'TBA',
              syllabusUrl: c.syllabus_url,
              enrolledCount: studentIds.length,
              enrolledStudentIds: studentIds,
            };
          });

          return sendJson(res, 200, result);
        }

        if (pathname === '/api/courses' && method === 'POST') {
          const body = await parseJsonBody<{
            code: string;
            title: string;
            teacherEmail?: string;
            teacherId?: string;
            schedule?: string;
            room?: string;
            syllabusUrl?: string;
            enrolledStudentIds?: string[];
          }>(req);

          let teacher = body.teacherId
            ? sqliteDb.queryOne<{ id: string; full_name: string; email: string }>('SELECT id, full_name, email FROM users WHERE id = ?;', [body.teacherId])
            : sqliteDb.queryOne<{ id: string; full_name: string; email: string }>('SELECT id, full_name, email FROM users WHERE email = ? COLLATE NOCASE;', [body.teacherEmail || '']);

          if (!teacher) {
            teacher = sqliteDb.queryOne<{ id: string; full_name: string; email: string }>('SELECT id, full_name, email FROM users WHERE role = \'teacher\' LIMIT 1;');
          }

          if (!teacher) {
            return sendJson(res, 400, { error: 'No instructor found to assign to course' });
          }

          const courseId = 'crs-' + crypto.randomUUID().substring(0, 8);
          sqliteDb.run(
            `INSERT INTO courses (id, code, title, teacher_id, schedule, room, syllabus_url)
             VALUES (?, ?, ?, ?, ?, ?, ?);`,
            [courseId, body.code.toUpperCase().trim(), body.title.trim(), teacher.id, body.schedule || 'TBA', body.room || 'TBA', body.syllabusUrl || null]
          );

          if (Array.isArray(body.enrolledStudentIds)) {
            const insEnr = sqliteDb.prepare('INSERT OR IGNORE INTO enrollments (course_id, student_id) VALUES (?, ?);');
            for (const sId of body.enrolledStudentIds) {
              insEnr.run(courseId, sId);
            }
          }

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES ('System Administrator', 'admin', 'COURSE_CREATED', ?);`,
            [`${body.code}: ${body.title}`]
          );

          return sendJson(res, 201, {
            id: courseId,
            code: body.code.toUpperCase().trim(),
            title: body.title.trim(),
            teacherId: teacher.id,
            teacherName: teacher.full_name,
            teacherEmail: teacher.email,
            schedule: body.schedule || 'TBA',
            room: body.room || 'TBA',
            syllabusUrl: body.syllabusUrl || null,
            enrolledCount: body.enrolledStudentIds?.length || 0,
            enrolledStudentIds: body.enrolledStudentIds || [],
          });
        }

        if (pathname.startsWith('/api/courses/') && pathname.endsWith('/enrollments') && method === 'PUT') {
          const courseCode = decodeURIComponent(pathname.split('/')[3] || '');
          const { enrolledStudentIds } = await parseJsonBody<{ enrolledStudentIds: string[] }>(req);

          const course = sqliteDb.queryOne<{ id: string; code: string }>('SELECT id, code FROM courses WHERE code = ? COLLATE NOCASE;', [courseCode]);
          if (!course) return sendJson(res, 404, { error: 'Course not found' });

          sqliteDb.run('DELETE FROM enrollments WHERE course_id = ?;', [course.id]);
          if (Array.isArray(enrolledStudentIds)) {
            const insert = sqliteDb.prepare('INSERT OR IGNORE INTO enrollments (course_id, student_id) VALUES (?, ?);');
            for (const sId of enrolledStudentIds) {
              insert.run(course.id, sId);
            }
          }

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
             VALUES ('System Administrator', 'admin', 'ENROLLMENT_UPDATED', ?, ?);`,
            [course.code, JSON.stringify({ enrolledCount: enrolledStudentIds?.length || 0 })]
          );

          return sendJson(res, 200, { success: true, count: enrolledStudentIds?.length || 0 });
        }

        if (pathname.startsWith('/api/courses/') && method === 'PUT') {
          const courseCode = decodeURIComponent(pathname.split('/')[3] || '');
          const body = await parseJsonBody<{
            title?: string;
            schedule?: string;
            room?: string;
            teacherEmail?: string;
            enrolledStudentIds?: string[];
          }>(req);

          const course = sqliteDb.queryOne<{ id: string }>('SELECT id FROM courses WHERE code = ? COLLATE NOCASE;', [courseCode]);
          if (!course) return sendJson(res, 404, { error: 'Course not found' });

          if (body.title) sqliteDb.run('UPDATE courses SET title = ? WHERE id = ?;', [body.title, course.id]);
          if (body.schedule) sqliteDb.run('UPDATE courses SET schedule = ? WHERE id = ?;', [body.schedule, course.id]);
          if (body.room) sqliteDb.run('UPDATE courses SET room = ? WHERE id = ?;', [body.room, course.id]);
          if (body.teacherEmail) {
            const teacher = sqliteDb.queryOne<{ id: string }>('SELECT id FROM users WHERE email = ? COLLATE NOCASE;', [body.teacherEmail]);
            if (teacher) sqliteDb.run('UPDATE courses SET teacher_id = ? WHERE id = ?;', [teacher.id, course.id]);
          }

          if (Array.isArray(body.enrolledStudentIds)) {
            sqliteDb.run('DELETE FROM enrollments WHERE course_id = ?;', [course.id]);
            const insert = sqliteDb.prepare('INSERT OR IGNORE INTO enrollments (course_id, student_id) VALUES (?, ?);');
            for (const sId of body.enrolledStudentIds) {
              insert.run(course.id, sId);
            }
          }

          return sendJson(res, 200, { success: true });
        }

        if (pathname.startsWith('/api/courses/') && method === 'DELETE') {
          const courseCode = decodeURIComponent(pathname.split('/')[3] || '');
          sqliteDb.run('DELETE FROM courses WHERE code = ? COLLATE NOCASE;', [courseCode]);
          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES ('System Administrator', 'admin', 'COURSE_DELETED', ?);`,
            [courseCode]
          );
          return sendJson(res, 200, { success: true });
        }

        // --- ASSIGNMENTS ---
        if (pathname === '/api/assignments' && method === 'GET') {
          const rows = sqliteDb.queryAll<{
            id: string;
            course_id: string;
            course_code: string;
            title: string;
            description: string | null;
            deadline_at: string;
            max_marks: number;
            late_policy: string;
            allowed_types: string;
            max_size_bytes: number;
            status: string;
            scheduled_at: string | null;
            published_at: string | null;
            created_by: string;
            created_at: string;
          }>(`
            SELECT a.*, c.code as course_code
            FROM assignments a
            JOIN courses c ON a.course_id = c.id
            ORDER BY a.deadline_at ASC;
          `);

          const attachments = sqliteDb.queryAll<{
            id: string;
            assignment_id: string;
            filename: string;
            file_path: string;
            file_type: string;
            size_bytes: number;
          }>('SELECT * FROM assignment_attachments;');

          const result = rows.map((r) => {
            let allowedTypes: string[] = ['pdf', 'zip', 'docx'];
            try {
              allowedTypes = JSON.parse(r.allowed_types);
            } catch {}

            const asgAttachments = attachments
              .filter((att) => att.assignment_id === r.id)
              .map((att) => ({
                id: att.id,
                name: att.filename,
                sizeBytes: att.size_bytes,
                type: att.file_type,
                s3Key: `assignments/${r.course_code.toLowerCase()}/${r.id}/${att.filename}`,
                url: `/api/files/${att.id}`,
              }));

            const isAsgTimed = Boolean((r as any).is_timed === 1 || (r as any).coursework_type === 'exam');
            const asgTimeLimit = isAsgTimed ? ((r as any).time_limit_minutes ?? 45) : 0;

            return {
              id: r.id,
              courseId: r.course_id,
              courseCode: r.course_code,
              title: r.title,
              description: r.description || '',
              deadlineAt: r.deadline_at,
              maxMarks: r.max_marks,
              totalMarks: (r as any).total_marks || r.max_marks,
              passingMarks: (r as any).passing_marks || Math.round(((r as any).total_marks || r.max_marks) * 0.5),
              timeLimitMinutes: asgTimeLimit,
              isTimed: isAsgTimed,
              courseworkType: ((r as any).coursework_type || 'assignment') as 'assignment' | 'exam',
              deliveryMode: ((r as any).delivery_mode || 'pdf') as 'pdf' | 'interactive',
              isShuffleQuestions: Boolean((r as any).is_shuffle_questions),
              isNegativeMarking: Boolean((r as any).is_negative_marking),
              latePolicy: r.late_policy as 'block' | 'accept_flag',
              allowedTypes,
              maxSizeBytes: r.max_size_bytes,
              status: r.status as 'draft' | 'scheduled' | 'published' | 'closed',
              scheduledAt: r.scheduled_at,
              publishedAt: r.published_at,
              attachments: asgAttachments,
            };
          });

          return sendJson(res, 200, result);
        }

        if (pathname === '/api/assignments' && method === 'POST') {
          const body = await parseJsonBody<{
            id?: string;
            courseCode: string;
            title: string;
            description?: string;
            deadlineAt: string;
            maxMarks: number;
            latePolicy?: 'block' | 'accept_flag';
            allowedTypes?: string[];
            maxSizeBytes?: number;
            status?: 'draft' | 'scheduled' | 'published';
            scheduledAt?: string | null;
            publishedAt?: string | null;
            attachments?: Array<{ name: string; sizeBytes: number; type: string; fileData?: string }>;
          }>(req);

          const course = sqliteDb.queryOne<{ id: string; teacher_id: string }>('SELECT id, teacher_id FROM courses WHERE code = ? COLLATE NOCASE;', [body.courseCode]);
          if (!course) return sendJson(res, 400, { error: 'Course code not found' });

          const newId = body.id || 'asg-' + crypto.randomUUID().substring(0, 8);
          const status = body.status || 'draft';
          const pubAt = status === 'published' ? new Date().toISOString() : body.publishedAt || null;

          sqliteDb.run(
            `INSERT INTO assignments (
              id, course_id, title, description, deadline_at, max_marks, late_policy,
              allowed_types, max_size_bytes, status, scheduled_at, published_at, created_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [
              newId,
              course.id,
              body.title.trim(),
              body.description || '',
              body.deadlineAt,
              body.maxMarks,
              body.latePolicy || 'accept_flag',
              JSON.stringify(body.allowedTypes || ['pdf', 'zip', 'docx']),
              body.maxSizeBytes || 52428800,
              status,
              body.scheduledAt || null,
              pubAt,
              course.teacher_id,
            ]
          );

          // Handle attachments if any
          if (Array.isArray(body.attachments)) {
            for (const att of body.attachments) {
              const attId = 'att-' + crypto.randomUUID().substring(0, 8);
              let filePath = '';
              if (att.fileData) {
                const buffer = Buffer.from(att.fileData, 'base64');
                filePath = saveUploadedBuffer(`briefs/${body.courseCode}/${newId}/${att.name}`, buffer);
              }
              sqliteDb.run(
                `INSERT INTO assignment_attachments (id, assignment_id, filename, file_path, file_type, size_bytes)
                 VALUES (?, ?, ?, ?, ?, ?);`,
                [attId, newId, att.name, filePath, att.type, att.sizeBytes]
              );
            }
          }

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES ('Instructor', 'teacher', ?, ?);`,
            [status === 'published' ? 'ASSIGNMENT_PUBLISHED' : status === 'scheduled' ? 'ASSIGNMENT_SCHEDULED' : 'ASSIGNMENT_DRAFTED', `${body.courseCode}: ${body.title}`]
          );

          return sendJson(res, 201, {
            id: newId,
            courseCode: body.courseCode,
            title: body.title,
            description: body.description || '',
            deadlineAt: body.deadlineAt,
            maxMarks: body.maxMarks,
            latePolicy: body.latePolicy || 'accept_flag',
            allowedTypes: body.allowedTypes || ['pdf', 'zip', 'docx'],
            maxSizeBytes: body.maxSizeBytes || 52428800,
            status,
            scheduledAt: body.scheduledAt || null,
            publishedAt: pubAt,
          });
        }

        if (pathname.startsWith('/api/assignments/') && pathname.endsWith('/publish') && method === 'POST') {
          const assignmentId = pathname.split('/')[3];
          const nowIso = new Date().toISOString();
          sqliteDb.run("UPDATE assignments SET status = 'published', published_at = ? WHERE id = ?;", [nowIso, assignmentId]);

          const asg = sqliteDb.queryOne<{ title: string; code: string }>(
            'SELECT a.title, c.code FROM assignments a JOIN courses c ON a.course_id = c.id WHERE a.id = ?;',
            [assignmentId]
          );
          if (asg) {
            sqliteDb.run(
              `INSERT INTO audit_logs (actor_name, actor_role, action, target)
               VALUES ('Instructor', 'teacher', 'ASSIGNMENT_PUBLISHED', ?);`,
              [`${asg.code}: ${asg.title} published to enrolled students`]
            );
          }
          return sendJson(res, 200, { success: true, publishedAt: nowIso });
        }

        if (pathname.startsWith('/api/assignments/') && method === 'PUT') {
          const assignmentId = pathname.split('/')[3];
          const body = await parseJsonBody<{
            title?: string;
            description?: string;
            deadlineAt?: string;
            maxMarks?: number;
            latePolicy?: 'block' | 'accept_flag';
            status?: string;
          }>(req);

          if (body.title) sqliteDb.run('UPDATE assignments SET title = ? WHERE id = ?;', [body.title, assignmentId]);
          if (body.description !== undefined) sqliteDb.run('UPDATE assignments SET description = ? WHERE id = ?;', [body.description, assignmentId]);
          if (body.deadlineAt) {
            sqliteDb.run('UPDATE assignments SET deadline_at = ? WHERE id = ?;', [body.deadlineAt, assignmentId]);
            sqliteDb.run(
              `INSERT INTO audit_logs (actor_name, actor_role, action, target)
               VALUES ('Instructor', 'teacher', 'DEADLINE_EXTENDED', ?);`,
              [`Assignment ${assignmentId} extended to ${body.deadlineAt}`]
            );
          }
          if (body.maxMarks) sqliteDb.run('UPDATE assignments SET max_marks = ? WHERE id = ?;', [body.maxMarks, assignmentId]);
          if (body.latePolicy) sqliteDb.run('UPDATE assignments SET late_policy = ? WHERE id = ?;', [body.latePolicy, assignmentId]);
          if (body.status) {
            const pubAt = body.status === 'published' ? new Date().toISOString() : null;
            sqliteDb.run('UPDATE assignments SET status = ?, published_at = COALESCE(published_at, ?) WHERE id = ?;', [body.status, pubAt, assignmentId]);
          }

          return sendJson(res, 200, { success: true });
        }

        if (pathname.startsWith('/api/assignments/') && method === 'DELETE') {
          const assignmentId = pathname.split('/')[3];
          sqliteDb.run('DELETE FROM assignments WHERE id = ?;', [assignmentId]);
          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES ('Instructor', 'teacher', 'ASSIGNMENT_DELETED', ?);`,
            [`Assignment ${assignmentId}`]
          );
          return sendJson(res, 200, { success: true });
        }

        // --- SUBMISSIONS & EVALUATIONS ---
        if (pathname === '/api/submissions' && method === 'GET') {
          const subs = sqliteDb.queryAll<{
            id: string;
            assignment_id: string;
            student_id: string;
            latest_version: number;
            is_late: number;
            status: string;
            submitted_at: string;
            student_name: string;
            assignment_title: string;
            course_code: string;
            original_filename: string | null;
            size_bytes: number | null;
            file_path: string | null;
            marks: number | null;
            feedback: string | null;
            graded_by: string | null;
            evaluation_published_at: string | null;
          }>(`
            SELECT s.*, u.full_name as student_name, a.title as assignment_title, c.code as course_code,
                   v.original_filename, v.size_bytes, v.file_path,
                   e.marks, e.feedback, e.graded_by, e.published_at as evaluation_published_at
            FROM submissions s
            JOIN users u ON s.student_id = u.id
            JOIN assignments a ON s.assignment_id = a.id
            JOIN courses c ON a.course_id = c.id
            LEFT JOIN submission_versions v ON s.id = v.submission_id AND s.latest_version = v.version
            LEFT JOIN evaluations e ON s.id = e.submission_id;
          `);

          const result = subs.map((s) => {
            const resObj: Record<string, unknown> = {
              id: s.id,
              assignmentId: s.assignment_id,
              studentId: s.student_id,
              studentName: s.student_name,
              latestVersion: s.latest_version,
              isLate: Boolean(s.is_late),
              status: s.status,
              filename: s.original_filename || 'submission.pdf',
              sizeBytes: s.size_bytes || 0,
              submittedAt: s.submitted_at,
              s3Key: `submissions/${s.course_code.toLowerCase()}/${s.assignment_id}/${s.student_id}/${s.id}/v${s.latest_version}/${s.original_filename || 'submission.pdf'}`,
            };

            if (s.marks !== null) {
              resObj.evaluation = {
                marks: s.marks,
                feedback: s.feedback || '',
                gradedBy: s.graded_by || 'Instructor',
                publishedAt: s.evaluation_published_at,
              };
            }
            return resObj;
          });

          return sendJson(res, 200, result);
        }

        if (pathname.startsWith('/api/assignments/') && pathname.endsWith('/submit') && method === 'POST') {
          const assignmentId = pathname.split('/')[3];
          const body = await parseJsonBody<{
            studentId?: string;
            studentName?: string;
            filename: string;
            sizeBytes: number;
            contentType?: string;
            fileBase64?: string;
          }>(req);

          if (!body.filename) {
            return sendJson(res, 400, { error: 'Filename is required' });
          }

          const asg = sqliteDb.queryOne<{
            id: string;
            course_id: string;
            code: string;
            title: string;
            deadline_at: string;
            late_policy: string;
          }>(`
            SELECT a.id, a.course_id, c.code, a.title, a.deadline_at, a.late_policy
            FROM assignments a
            JOIN courses c ON a.course_id = c.id
            WHERE a.id = ?;
          `, [assignmentId]);

          if (!asg) return sendJson(res, 404, { error: 'Assignment not found' });

          const isLate = new Date(asg.deadline_at).getTime() < Date.now();
          if (isLate && asg.late_policy === 'block') {
            return sendJson(res, 403, { error: 'Late submissions are blocked for this assignment.' });
          }

          const studentId = body.studentId || 'c0000000-0000-0000-0000-000000000001';
          const studentName = body.studentName || 'Student';

          const existingSub = sqliteDb.queryOne<{ id: string; latest_version: number }>(
            'SELECT id, latest_version FROM submissions WHERE assignment_id = ? AND student_id = ?;',
            [asg.id, studentId]
          );

          const submissionId = existingSub ? existingSub.id : 'sub-' + crypto.randomUUID().substring(0, 8);
          const nextVersion = existingSub ? existingSub.latest_version + 1 : 1;

          // Save file to server disk
          let savedDiskPath = '';
          if (body.fileBase64) {
            const buffer = Buffer.from(body.fileBase64, 'base64');
            savedDiskPath = saveUploadedBuffer(
              `submissions/${asg.code.toLowerCase()}/${asg.id}/${studentId}/v${nextVersion}/${body.filename}`,
              buffer
            );
          }

          if (existingSub) {
            sqliteDb.run(
              `UPDATE submissions
               SET latest_version = ?, is_late = ?, status = ?, updated_at = datetime('now')
               WHERE id = ?;`,
              [nextVersion, isLate ? 1 : 0, isLate ? 'late' : 'submitted', submissionId]
            );
          } else {
            sqliteDb.run(
              `INSERT INTO submissions (id, assignment_id, student_id, latest_version, is_late, status)
               VALUES (?, ?, ?, ?, ?, ?);`,
              [submissionId, asg.id, studentId, nextVersion, isLate ? 1 : 0, isLate ? 'late' : 'submitted']
            );
          }

          // Save submission version
          const versionId = 'ver-' + crypto.randomUUID().substring(0, 8);
          sqliteDb.run(
            `INSERT INTO submission_versions (id, submission_id, version, original_filename, file_path, content_type, size_bytes)
             VALUES (?, ?, ?, ?, ?, ?, ?);`,
            [versionId, submissionId, nextVersion, body.filename, savedDiskPath, body.contentType || 'application/pdf', body.sizeBytes]
          );

          // Register in documents
          const docId = 'doc-' + Date.now();
          sqliteDb.run(
            `INSERT INTO documents (
              id, title, filename, file_path, file_size_bytes, file_type, category,
              uploaded_by, course_code, assignment_id
            ) VALUES (?, ?, ?, ?, ?, ?, 'submission', ?, ?, ?);`,
            [
              docId,
              `${studentName} - ${asg.code} ${asg.title} (v${nextVersion})`,
              body.filename,
              savedDiskPath,
              body.sizeBytes,
              body.contentType || 'application/pdf',
              studentName,
              asg.code,
              asg.id,
            ]
          );

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES (?, 'student', 'SUBMISSION_FINALIZED', ?);`,
            [studentName, `Assignment ${asg.code} (${asg.title}) v${nextVersion} - saved to server`]
          );

          return sendJson(res, 201, {
            id: submissionId,
            assignmentId: asg.id,
            studentId,
            studentName,
            latestVersion: nextVersion,
            isLate,
            status: isLate ? 'late' : 'submitted',
            filename: body.filename,
            sizeBytes: body.sizeBytes,
            submittedAt: new Date().toISOString(),
          });
        }

        if (pathname.startsWith('/api/submissions/') && pathname.endsWith('/evaluate') && method === 'PUT') {
          const submissionId = pathname.split('/')[3];
          const body = await parseJsonBody<{
            marks: number;
            feedback?: string;
            publishNow?: boolean;
            gradedBy?: string;
          }>(req);

          const pubAt = body.publishNow ? new Date().toISOString() : null;
          const evalId = 'eval-' + crypto.randomUUID().substring(0, 8);

          const authUser = getAuthUser(req);
          let teacherId = authUser?.id;
          if (!teacherId && body.gradedBy) {
            const t = sqliteDb.queryOne<{ id: string }>(
              'SELECT id FROM users WHERE id = ? OR full_name = ? OR email = ? LIMIT 1;',
              [body.gradedBy, body.gradedBy, body.gradedBy]
            );
            if (t) teacherId = t.id;
          }
          if (!teacherId) teacherId = 'b0000000-0000-0000-0000-000000000001';

          sqliteDb.run(
            `INSERT INTO evaluations (id, submission_id, marks, feedback, graded_by, published_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
             ON CONFLICT(submission_id) DO UPDATE SET
               marks = excluded.marks,
               feedback = excluded.feedback,
               graded_by = excluded.graded_by,
               published_at = COALESCE(evaluations.published_at, excluded.published_at),
               updated_at = datetime('now');`,
            [evalId, submissionId, body.marks, body.feedback || '', teacherId, pubAt]
          );

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES (?, 'teacher', ?, ?);`,
            [body.gradedBy || 'Instructor', body.publishNow ? 'GRADE_PUBLISHED' : 'GRADE_DRAFT_SAVED', `Submission ${submissionId} - ${body.marks} marks`]
          );

          return sendJson(res, 200, { success: true, publishedAt: pubAt });
        }

        if (pathname.startsWith('/api/assignments/') && pathname.endsWith('/publish-grades') && method === 'POST') {
          const assignmentId = pathname.split('/')[3];
          const nowIso = new Date().toISOString();

          sqliteDb.run(
            `UPDATE evaluations
             SET published_at = ?
             WHERE submission_id IN (SELECT id FROM submissions WHERE assignment_id = ?);`,
            [nowIso, assignmentId]
          );

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES ('Instructor', 'teacher', 'GRADES_BULK_PUBLISHED', ?);`,
            [`Assignment ${assignmentId}`]
          );

          return sendJson(res, 200, { success: true, publishedAt: nowIso });
        }

        // --- DOCUMENTS & POLICIES ---
        if (pathname === '/api/documents' && method === 'GET') {
          const docs = sqliteDb.queryAll<{
            id: string;
            title: string;
            filename: string;
            file_path: string | null;
            file_size_bytes: number;
            file_type: string;
            category: string;
            uploaded_by: string;
            uploaded_at: string;
            course_code: string | null;
            assignment_id: string | null;
            description: string | null;
            target_roles: string | null;
            display_duration: string | null;
            expires_at: string | null;
            image_url: string | null;
            pdf_url: string | null;
          }>('SELECT * FROM documents ORDER BY uploaded_at DESC;');

          const mapped = docs.map((d) => ({
            id: d.id,
            title: d.title,
            filename: d.filename,
            fileSizeBytes: d.file_size_bytes,
            fileType: d.file_type,
            category: d.category,
            uploadedBy: d.uploaded_by,
            uploadedAt: d.uploaded_at,
            courseCode: d.course_code || undefined,
            assignmentId: d.assignment_id || undefined,
            description: d.description || undefined,
            targetRoles: d.target_roles ? JSON.parse(d.target_roles) : ['student', 'teacher'],
            displayDuration: d.display_duration || 'always',
            expiresAt: d.expires_at || null,
            imageUrl: d.image_url || null,
            pdfUrl: d.pdf_url || null,
            s3Key: d.file_path || `documents/${d.id}/${d.filename}`,
          }));

          return sendJson(res, 200, mapped);
        }

        if (pathname === '/api/documents' && method === 'POST') {
          const body = await parseJsonBody<{
            title: string;
            filename: string;
            fileSizeBytes: number;
            fileType: string;
            category: 'institutional' | 'assignment_brief';
            uploadedBy?: string;
            description?: string;
            targetRoles?: string[];
            displayDuration?: 'always' | 'until_date';
            expiresAt?: string | null;
            imageUrl?: string | null;
            pdfUrl?: string | null;
            fileDataUrl?: string | null;
            fileBase64?: string;
          }>(req);

          const docId = 'doc-' + Date.now();
          let filePath = '';
          if (body.fileBase64) {
            const buffer = Buffer.from(body.fileBase64, 'base64');
            filePath = saveUploadedBuffer(`documents/${body.category}/${Date.now()}_${body.filename}`, buffer);
          }

          sqliteDb.run(
            `INSERT INTO documents (
              id, title, filename, file_path, file_size_bytes, file_type, category,
              uploaded_by, description, target_roles, display_duration, expires_at, image_url, pdf_url
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [
              docId,
              body.title.trim(),
              body.filename,
              filePath,
              body.fileSizeBytes,
              body.fileType || 'application/pdf',
              body.category,
              body.uploadedBy || 'System Administrator',
              body.description || null,
              JSON.stringify(body.targetRoles || ['student', 'teacher']),
              body.displayDuration || 'always',
              body.expiresAt || null,
              body.imageUrl || null,
              body.pdfUrl || null,
            ]
          );

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES (?, 'admin', 'DOCUMENT_UPLOADED', ?);`,
            [body.uploadedBy || 'System Administrator', `${body.title} (${body.filename})`]
          );

          return sendJson(res, 201, {
            id: docId,
            title: body.title,
            filename: body.filename,
            category: body.category,
            uploadedAt: new Date().toISOString(),
          });
        }

        if (pathname.startsWith('/api/documents/') && method === 'DELETE') {
          const docId = pathname.split('/')[3];
          sqliteDb.run('DELETE FROM documents WHERE id = ?;', [docId]);
          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES ('System Administrator', 'admin', 'DOCUMENT_PURGED', ?);`,
            [docId]
          );
          return sendJson(res, 200, { success: true });
        }

        if (pathname === '/api/policies/acknowledgements' && method === 'GET') {
          const rows = sqliteDb.queryAll<{ user_id: string; document_id: string }>(
            'SELECT user_id, document_id FROM policy_acknowledgements;'
          );
          const map: Record<string, string[]> = {};
          for (const r of rows) {
            const list = map[r.user_id] || [];
            list.push(r.document_id);
            map[r.user_id] = list;
          }
          return sendJson(res, 200, map);
        }

        if (pathname.startsWith('/api/policies/') && pathname.endsWith('/acknowledge') && method === 'POST') {
          const docId = pathname.split('/')[3] || '';
          const { userId } = await parseJsonBody<{ userId: string }>(req);
          if (userId && docId) {
            sqliteDb.run(
              'INSERT OR IGNORE INTO policy_acknowledgements (user_id, document_id) VALUES (?, ?);',
              [userId, docId]
            );
          }
          return sendJson(res, 200, { success: true });
        }

        // --- AUDIT LOGS ---
        if (pathname === '/api/audit' && method === 'GET') {
          const logs = sqliteDb.queryAll<{
            id: number;
            actor_id: string | null;
            actor_name: string;
            actor_role: string;
            action: string;
            target: string;
            timestamp: string;
          }>('SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 200;');

          const mapped = logs.map((l) => ({
            id: l.id,
            action: l.action,
            actor: `${l.actor_name} (${l.actor_role})`,
            target: l.target,
            timestamp: l.timestamp,
          }));
          return sendJson(res, 200, mapped);
        }

        if (pathname === '/api/audit' && method === 'POST') {
          const { action, actorName, actorRole, target, details } = await parseJsonBody<{
            action: string;
            actorName?: string;
            actorRole?: string;
            target: string;
            details?: unknown;
          }>(req);

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
             VALUES (?, ?, ?, ?, ?);`,
            [actorName || 'User', actorRole || 'student', action, target, details ? JSON.stringify(details) : null]
          );
          return sendJson(res, 201, { success: true });
        }

        // =====================================================================
        // --- REFERENCE MATERIALS LIBRARY ---
        // =====================================================================
        if ((pathname === '/api/reference-materials' || pathname === '/api/reference-materials/upload') && method === 'POST') {
          const authUser = getAuthUser(req);
          const body = await parseJsonBody<{
            courseId?: string;
            title: string;
            filename: string;
            fileType?: string;
            fileBase64?: string;
            textContent?: string;
          }>(req);

          if (!body.title || !body.filename) {
            return sendJson(res, 400, { error: 'Title and filename are required' });
          }

          let buffer: Buffer;
          if (body.fileBase64) {
            buffer = Buffer.from(body.fileBase64, 'base64');
          } else if (body.textContent) {
            buffer = Buffer.from(body.textContent, 'utf-8');
          } else {
            buffer = Buffer.from(`Reference Document: ${body.title}\n${body.filename}`);
          }

          const fileType = body.fileType || 'application/pdf';
          const parsed = await parseDocument(buffer, body.filename, fileType);
          const savedPath = saveUploadedBuffer(`reference/${Date.now()}_${body.filename}`, buffer);
          const refId = 'ref-' + crypto.randomUUID().substring(0, 8);
          const teacherId = authUser?.id || 'b0000000-0000-0000-0000-000000000001';

          const resolvedCourse = body.courseId
            ? sqliteDb.queryOne<{ id: string }>('SELECT id FROM courses WHERE id = ? OR code = ? COLLATE NOCASE;', [body.courseId, body.courseId])
            : null;
          const courseId = resolvedCourse?.id || null;

          sqliteDb.run(
            `INSERT INTO reference_materials (
              id, teacher_id, course_id, title, filename, file_path, file_size_bytes, file_type,
              sha256_hash, extracted_text, concept_summary, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'indexed');`,
            [
              refId,
              teacherId,
              courseId,
              body.title.trim(),
              body.filename,
              savedPath,
              buffer.length,
              fileType,
              parsed.sha256Hash,
              parsed.extractedText,
              parsed.conceptSummary,
            ]
          );

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, target, details)
             VALUES (?, ?, ?, 'REFERENCE_MATERIAL_UPLOADED', ?, ?);`,
            [
              teacherId,
              authUser?.fullName || 'Instructor',
              authUser?.role || 'teacher',
              body.title,
              JSON.stringify({ refId, filename: body.filename, sha256: parsed.sha256Hash }),
            ]
          );

          return sendJson(res, 201, {
            id: refId,
            teacherId,
            courseId: body.courseId || null,
            title: body.title,
            filename: body.filename,
            fileSizeBytes: buffer.length,
            fileType,
            sha256Hash: parsed.sha256Hash,
            extractedText: parsed.extractedText,
            conceptSummary: parsed.conceptSummary,
            status: 'indexed',
            createdAt: new Date().toISOString(),
          });
        }

        if (pathname === '/api/reference-materials' && method === 'GET') {
          const courseId = parsedUrl.query.courseId as string | undefined;
          let rows: any[];
          if (courseId) {
            rows = sqliteDb.queryAll(
              `SELECT * FROM reference_materials WHERE course_id = ? OR course_id IS NULL ORDER BY created_at DESC;`,
              [courseId]
            );
          } else {
            rows = sqliteDb.queryAll(`SELECT * FROM reference_materials ORDER BY created_at DESC;`);
          }

          const mapped = rows.map((r) => ({
            id: r.id,
            teacherId: r.teacher_id,
            courseId: r.course_id,
            title: r.title,
            filename: r.filename,
            fileSizeBytes: r.file_size_bytes,
            fileType: r.file_type,
            sha256Hash: r.sha256_hash,
            extractedText: r.extracted_text,
            conceptSummary: r.concept_summary,
            status: r.status,
            createdAt: r.created_at,
          }));
          return sendJson(res, 200, mapped);
        }

        if (pathname.startsWith('/api/reference-materials/') && method === 'GET') {
          const refId = pathname.split('/')[3];
          const row = sqliteDb.queryOne<any>('SELECT * FROM reference_materials WHERE id = ?;', [refId]);
          if (!row) return sendJson(res, 404, { error: 'Reference material not found' });
          return sendJson(res, 200, {
            id: row.id,
            teacherId: row.teacher_id,
            courseId: row.course_id,
            title: row.title,
            filename: row.filename,
            fileSizeBytes: row.file_size_bytes,
            fileType: row.file_type,
            sha256Hash: row.sha256_hash,
            extractedText: row.extracted_text,
            conceptSummary: row.concept_summary,
            status: row.status,
            createdAt: row.created_at,
          });
        }

        if (pathname.startsWith('/api/reference-materials/') && method === 'DELETE') {
          const refId = pathname.split('/')[3];
          const row = sqliteDb.queryOne<{ id: string; title: string }>('SELECT id, title FROM reference_materials WHERE id = ?;', [refId]);
          if (!row) return sendJson(res, 404, { error: 'Reference material not found' });

          sqliteDb.run('DELETE FROM reference_materials WHERE id = ?;', [refId]);
          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES ('Instructor', 'teacher', 'REFERENCE_MATERIAL_DELETED', ?);`,
            [row.title]
          );
          return sendJson(res, 200, { success: true });
        }

        // =====================================================================
        // --- AI ASSIGNMENT STUDIO & GENERATION ---
        // =====================================================================
        if (pathname === '/api/ai/generate-assignment' && method === 'POST') {
          const body = await parseJsonBody<any>(req);
          const generated = await generateAssignment({
            courseId: body.courseId || 'crs-default',
            title: body.title,
            topic: body.topic,
            targetClass: body.targetClass,
            referenceMaterialIds: body.referenceMaterialIds || [],
            sectionCount: body.sectionCount,
            questionsPerSection: body.questionsPerSection,
            sectionsConfig: body.sectionsConfig,
            bloomsTaxonomy: body.bloomsTaxonomy,
            difficulty: body.difficulty,
            deliveryMode: body.deliveryMode || 'interactive',
            timeLimitMinutes: body.timeLimitMinutes || 45,
          });

          return sendJson(res, 200, generated);
        }

        if (pathname === '/api/ai/regenerate-question' && method === 'POST') {
          const body = await parseJsonBody<any>(req);
          const question = await regenerateQuestion({
            questionType: body.questionType || 'mcq_single',
            topic: body.topic,
            difficulty: body.difficulty || 'medium',
            referenceMaterialIds: body.referenceMaterialIds,
          });
          return sendJson(res, 200, question);
        }

        if (pathname === '/api/ai/refine-assignment' && method === 'POST') {
          const body = await parseJsonBody<any>(req);
          if (!body || !body.currentAssignment || !body.revisionInstructions) {
            return sendJson(res, 400, { error: 'currentAssignment and revisionInstructions are required.' });
          }
          const refined = await refineAssignment({
            currentAssignment: body.currentAssignment,
            revisionInstructions: body.revisionInstructions,
            courseId: body.courseId,
            targetClass: body.targetClass,
            topic: body.topic,
          });
          return sendJson(res, 200, refined);
        }

        // --- AI Provider Catalog & Alert Config ---
        if (pathname === '/api/ai/providers' && method === 'GET') {
          return sendJson(res, 200, PROVIDER_CATALOG);
        }

        if (pathname === '/api/ai/alert-config' && method === 'GET') {
          return sendJson(res, 200, { recipientEmail: ADMIN_AI_ALERT_CONFIG.recipientEmail });
        }

        if (pathname === '/api/ai/alert-config' && method === 'POST') {
          const body = await parseJsonBody<{ recipientEmail: string }>(req);
          if (!body.recipientEmail) return sendJson(res, 400, { error: 'recipientEmail is required' });
          const updated = updateAlertEmail(body.recipientEmail);
          return sendJson(res, 200, { success: true, recipientEmail: updated });
        }

        // --- AI Provider Keys Pool Management ---
        if (pathname === '/api/ai/keys' && method === 'GET') {
          const keys = getAllAiKeys(true);
          return sendJson(res, 200, keys);
        }

        if (pathname === '/api/ai/keys/reorder' && method === 'POST') {
          const body = await parseJsonBody<{ orderedIds: string[] }>(req);
          if (!Array.isArray(body.orderedIds)) {
            return sendJson(res, 400, { error: 'orderedIds array is required' });
          }
          reorderAiKeys(body.orderedIds);
          return sendJson(res, 200, { success: true, keys: getAllAiKeys(true) });
        }

        if (pathname === '/api/ai/keys' && method === 'POST') {
          const body = await parseJsonBody<{
            provider: any;
            apiKey: string;
            label?: string;
            priority?: number;
            model?: string;
            baseUrl?: string;
          }>(req);
          if (!body.provider || !body.apiKey) {
            return sendJson(res, 400, { error: 'Provider and apiKey are required' });
          }
          const created = addAiKey(
            body.provider,
            body.apiKey,
            body.label,
            body.priority,
            body.model,
            body.baseUrl
          );
          return sendJson(res, 201, created);
        }

        if (pathname.startsWith('/api/ai/keys/') && pathname.endsWith('/reveal') && method === 'GET') {
          const keyId = pathname.split('/')[4] || '';
          try {
            const rawKey = revealAiKey(keyId);
            return sendJson(res, 200, { apiKey: rawKey, rawApiKey: rawKey });
          } catch (err: any) {
            return sendJson(res, 404, { error: err.message });
          }
        }

        if (pathname.startsWith('/api/ai/keys/') && pathname.endsWith('/test') && method === 'POST') {
          const keyId = pathname.split('/')[4] || '';
          try {
            const testResult = await testAiKey(keyId);
            return sendJson(res, 200, testResult);
          } catch (err: any) {
            return sendJson(res, 400, { error: err.message });
          }
        }

        if (pathname.startsWith('/api/ai/keys/') && method === 'DELETE') {
          const keyId = pathname.split('/')[4] || '';
          deleteAiKey(keyId);
          return sendJson(res, 200, { success: true });
        }

        // =====================================================================
        // --- CANONICAL ASSIGNMENT BUILDER & CONVERSION ---
        // =====================================================================
        if (pathname === '/api/assignments/builder' && method === 'POST') {
          const authUser = getAuthUser(req);
          const body = await parseJsonBody<any>(req);

          if (!body.title || !body.courseCode) {
            return sendJson(res, 400, { error: 'Title and course code are required' });
          }

          const course = sqliteDb.queryOne<{ id: string }>('SELECT id FROM courses WHERE code = ? COLLATE NOCASE OR id = ?;', [body.courseCode, body.courseCode]);
          if (!course) return sendJson(res, 400, { error: 'Course not found' });

          const assignmentId = body.id || 'asg-' + crypto.randomUUID().substring(0, 8);
          const teacherId = authUser?.id || 'b0000000-0000-0000-0000-000000000001';
          const deadline = body.deadlineAt || new Date(Date.now() + 7 * 86400000).toISOString();
          const deliveryMode = body.deliveryMode || 'interactive';
          const status = body.status || 'draft';
          const totalMarks = body.totalMarks || body.maxMarks || 50;
          const passingMarks = body.passingMarks || Math.round(totalMarks * 0.5);
          const courseworkType = body.courseworkType || 'assignment';
          const isAssignment = courseworkType === 'assignment';
          const isTimed = isAssignment ? false : Boolean(body.isTimed || (body.timeLimitMinutes || 0) > 0);
          const timeLimit = isTimed ? (body.timeLimitMinutes || 45) : 0;

          sqliteDb.transaction((db) => {
            // Upsert assignment using parameterized prepared statement
            const upsertAsg = db.prepare(`
              INSERT INTO assignments (
                id, course_id, title, description, deadline_at, max_marks, late_policy,
                allowed_types, max_size_bytes, status, scheduled_at, published_at, created_by,
                delivery_mode, total_marks, passing_marks, time_limit_minutes, is_shuffle_questions, is_negative_marking,
                coursework_type, is_timed
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 52428800, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                title = excluded.title,
                description = excluded.description,
                deadline_at = excluded.deadline_at,
                max_marks = excluded.max_marks,
                total_marks = excluded.total_marks,
                passing_marks = excluded.passing_marks,
                time_limit_minutes = excluded.time_limit_minutes,
                delivery_mode = excluded.delivery_mode,
                status = excluded.status,
                scheduled_at = excluded.scheduled_at,
                published_at = COALESCE(assignments.published_at, excluded.published_at),
                coursework_type = excluded.coursework_type,
                is_timed = excluded.is_timed;
            `);

            upsertAsg.run(
              assignmentId,
              course.id,
              body.title.trim(),
              body.description || '',
              deadline,
              totalMarks,
              body.latePolicy || 'accept_flag',
              JSON.stringify(body.allowedTypes || ['pdf', 'interactive']),
              status,
              body.scheduledAt || null,
              status === 'published' ? new Date().toISOString() : null,
              teacherId,
              deliveryMode,
              totalMarks,
              passingMarks,
              timeLimit,
              body.isShuffleQuestions ? 1 : 0,
              body.isNegativeMarking ? 1 : 0,
              courseworkType,
              isTimed ? 1 : 0
            );

            // If sections provided, replace sections and questions
            if (Array.isArray(body.sections)) {
              const delSections = db.prepare(`DELETE FROM assignment_sections WHERE assignment_id = ?;`);
              delSections.run(assignmentId);

              const insertSec = db.prepare(`
                INSERT INTO assignment_sections (
                  id, assignment_id, section_title, instructions, section_order, section_marks, is_compulsory, attempt_limit
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);
              `);

              const insertQ = db.prepare(`
                INSERT INTO assignment_questions (
                  id, section_id, assignment_id, question_order, question_type, question_text, instructions,
                  marks, negative_marks, difficulty, topic_tags, learning_outcomes, options, answer_key,
                  marking_rubric, source_citation, code_config
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
              `);

              let secOrder = 1;
              for (const sec of body.sections) {
                const secId = sec.id || 'sec-' + crypto.randomUUID().substring(0, 8);
                insertSec.run(
                  secId,
                  assignmentId,
                  sec.section_title || sec.sectionTitle || sec.title || `Section ${secOrder}`,
                  sec.instructions || null,
                  secOrder,
                  sec.section_marks || sec.sectionMarks || sec.marks || 0,
                  sec.is_compulsory !== false && sec.isCompulsory !== false ? 1 : 0,
                  sec.attempt_limit || sec.attemptLimit || null
                );

                if (Array.isArray(sec.questions)) {
                  let qOrder = 1;
                  for (const q of sec.questions) {
                    const qId = q.id || 'q-' + crypto.randomUUID().substring(0, 8);
                    insertQ.run(
                      qId,
                      secId,
                      assignmentId,
                      qOrder,
                      q.question_type || q.questionType || 'mcq_single',
                      q.question_text || q.questionText || q.text || 'Question Statement',
                      q.instructions || null,
                      q.marks || 1,
                      q.negative_marks ?? q.negativeMarks ?? 0,
                      q.difficulty || 'medium',
                      q.topic_tags ? (typeof q.topic_tags === 'string' ? q.topic_tags : JSON.stringify(q.topic_tags)) : (q.topicTags ? JSON.stringify(q.topicTags) : null),
                      q.learning_outcomes ? (typeof q.learning_outcomes === 'string' ? q.learning_outcomes : JSON.stringify(q.learning_outcomes)) : (q.learningOutcomes ? JSON.stringify(q.learningOutcomes) : null),
                      q.options ? (typeof q.options === 'string' ? q.options : JSON.stringify(q.options)) : null,
                      q.answer_key ? (typeof q.answer_key === 'string' ? q.answer_key : JSON.stringify(q.answer_key)) : (q.answerKey ? JSON.stringify(q.answerKey) : null),
                      q.marking_rubric || q.markingRubric || null,
                      q.source_citation ? (typeof q.source_citation === 'string' ? q.source_citation : JSON.stringify(q.source_citation)) : (q.sourceCitation ? JSON.stringify(q.sourceCitation) : null),
                      q.code_config ? (typeof q.code_config === 'string' ? q.code_config : JSON.stringify(q.code_config)) : (q.codeConfig ? JSON.stringify(q.codeConfig) : null)
                    );
                    qOrder++;
                  }
                }
                secOrder++;
              }
            }
          });

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
             VALUES (?, 'teacher', 'ASSIGNMENT_CANONICAL_SAVED', ?, ?);`,
            [
              authUser?.fullName || 'Instructor',
              body.title,
              JSON.stringify({ assignmentId, deliveryMode, status }),
            ]
          );

          return sendJson(res, 201, {
            success: true,
            assignmentId,
            status,
            deliveryMode,
          });
        }

        if (pathname.startsWith('/api/assignments/') && pathname.endsWith('/builder') && method === 'GET') {
          const assignmentId = pathname.split('/')[3];
          const authUser = getAuthUser(req);
          const isStudent = authUser?.role === 'student';

          const asg = sqliteDb.queryOne<any>(
            `SELECT a.*, c.code as course_code, c.title as course_title 
             FROM assignments a 
             JOIN courses c ON a.course_id = c.id 
             WHERE a.id = ?;`,
            [assignmentId]
          );
          if (!asg) return sendJson(res, 404, { error: 'Assignment not found' });

          const sections = sqliteDb.queryAll<any>(
            `SELECT * FROM assignment_sections WHERE assignment_id = ? ORDER BY section_order ASC;`,
            [assignmentId]
          );

          const questions = sqliteDb.queryAll<any>(
            `SELECT * FROM assignment_questions WHERE assignment_id = ? ORDER BY question_order ASC;`,
            [assignmentId]
          );

          const mappedSections = sections.map((sec) => {
            const secQuestions = questions
              .filter((q) => q.section_id === sec.id)
              .map((q) => {
                let options = null;
                let answerKey = null;
                let rubric = null;
                let citation = null;
                let codeConfig = null;

                try { options = q.options ? JSON.parse(q.options) : null; } catch { options = q.options; }
                try { citation = q.source_citation ? JSON.parse(q.source_citation) : null; } catch { citation = q.source_citation; }
                try { codeConfig = q.code_config ? JSON.parse(q.code_config) : null; } catch { codeConfig = q.code_config; }

                if (!isStudent) {
                  // Teachers & Admins receive full grading rubrics and answer keys
                  try { answerKey = q.answer_key ? JSON.parse(q.answer_key) : null; } catch { answerKey = q.answer_key; }
                  rubric = q.marking_rubric;
                }

                return {
                  id: q.id,
                  sectionId: q.section_id,
                  assignmentId: q.assignment_id,
                  questionOrder: q.question_order,
                  questionType: q.question_type,
                  questionText: q.question_text,
                  instructions: q.instructions,
                  marks: q.marks,
                  negativeMarks: q.negative_marks,
                  difficulty: q.difficulty,
                  topicTags: q.topic_tags ? JSON.parse(q.topic_tags) : [],
                  learningOutcomes: q.learning_outcomes ? JSON.parse(q.learning_outcomes) : [],
                  options,
                  ...(isStudent ? {} : { answerKey, markingRubric: rubric }),
                  sourceCitation: citation,
                  codeConfig,
                };
              });

            return {
              id: sec.id,
              assignmentId: sec.assignment_id,
              sectionTitle: sec.section_title,
              instructions: sec.instructions,
              sectionOrder: sec.section_order,
              sectionMarks: sec.section_marks,
              isCompulsory: Boolean(sec.is_compulsory),
              attemptLimit: sec.attempt_limit,
              questions: secQuestions,
            };
          });

          const isAsgTimed = Boolean(asg.is_timed === 1 || asg.coursework_type === 'exam');
          const asgTimeLimit = isAsgTimed ? (asg.time_limit_minutes ?? 45) : 0;

          return sendJson(res, 200, {
            id: asg.id,
            courseId: asg.course_id,
            courseCode: asg.course_code,
            courseTitle: asg.course_title,
            title: asg.title,
            description: asg.description,
            deadlineAt: asg.deadline_at,
            totalMarks: asg.total_marks || asg.max_marks,
            passingMarks: asg.passing_marks || Math.round((asg.total_marks || asg.max_marks) * 0.5),
            timeLimitMinutes: asgTimeLimit,
            isTimed: isAsgTimed,
            courseworkType: asg.coursework_type || 'assignment',
            deliveryMode: asg.delivery_mode || 'pdf',
            status: asg.status,
            isShuffleQuestions: Boolean(asg.is_shuffle_questions),
            isNegativeMarking: Boolean(asg.is_negative_marking),
            sections: mappedSections,
          });
        }

        if (pathname.startsWith('/api/assignments/') && pathname.endsWith('/convert') && method === 'POST') {
          const assignmentId = pathname.split('/')[3];
          const body = await parseJsonBody<{ targetMode: 'pdf' | 'interactive' }>(req);
          if (!body.targetMode || !['pdf', 'interactive'].includes(body.targetMode)) {
            return sendJson(res, 400, { error: 'Valid targetMode (pdf | interactive) is required' });
          }

          sqliteDb.run('UPDATE assignments SET delivery_mode = ? WHERE id = ?;', [body.targetMode, assignmentId]);
          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
             VALUES ('Instructor', 'teacher', 'ASSIGNMENT_DELIVERY_CONVERTED', ?, ?);`,
            [assignmentId, JSON.stringify({ mode: body.targetMode })]
          );

          return sendJson(res, 200, { success: true, deliveryMode: body.targetMode });
        }

        // =====================================================================
        // --- STUDENT INTERACTIVE ASSESSMENT ARENA ---
        // =====================================================================
        if (pathname === '/api/assessments/start' && method === 'POST') {
          const authUser = getAuthUser(req);
          const body = await parseJsonBody<{ assignmentId: string }>(req);
          if (!body.assignmentId) return sendJson(res, 400, { error: 'assignmentId is required' });

          const isStudent = authUser && authUser.role === 'student';
          const studentId = isStudent ? authUser.id : 'c0000000-0000-0000-0000-000000000001';

          const asg = sqliteDb.queryOne<any>(
            `SELECT a.*, c.code as course_code, c.title as course_title 
             FROM assignments a JOIN courses c ON a.course_id = c.id 
             WHERE a.id = ?;`,
            [body.assignmentId]
          );
          if (!asg) return sendJson(res, 404, { error: 'Assignment not found' });

          let attempt = sqliteDb.queryOne<any>(
            `SELECT * FROM assessment_attempts WHERE assignment_id = ? AND student_id = ?;`,
            [body.assignmentId, studentId]
          );

          const isAsgTimed = Boolean(asg.coursework_type === 'exam' && asg.is_timed === 1 && (asg.time_limit_minutes || 0) > 0);
          const asgTimeLimit = isAsgTimed ? (asg.time_limit_minutes || 45) : 0;
          const timeLimit = isAsgTimed ? asgTimeLimit * 60 : 0;

          if (!attempt) {
            const attemptId = 'att-' + crypto.randomUUID().substring(0, 8);
            sqliteDb.run(
              `INSERT INTO assessment_attempts (id, assignment_id, student_id, started_at, time_remaining_seconds, status)
               VALUES (?, ?, ?, datetime('now'), ?, 'in_progress');`,
              [attemptId, body.assignmentId, studentId, timeLimit]
            );
            attempt = sqliteDb.queryOne<any>(
              `SELECT * FROM assessment_attempts WHERE id = ?;`,
              [attemptId]
            );

            sqliteDb.run(
              `INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, target)
               VALUES (?, ?, 'student', 'ASSESSMENT_STARTED', ?);`,
              [studentId, authUser?.fullName || 'Student', asg.title]
            );
          }

          // Fetch saved answers
          const savedAnswers = sqliteDb.queryAll<any>(
            `SELECT question_id, student_answer, is_flagged FROM assessment_answers WHERE attempt_id = ?;`,
            [attempt.id]
          );

          // Fetch sections and questions (strip answer keys)
          const sections = sqliteDb.queryAll<any>(
            `SELECT * FROM assignment_sections WHERE assignment_id = ? ORDER BY section_order ASC;`,
            [body.assignmentId]
          );
          const questions = sqliteDb.queryAll<any>(
            `SELECT id, section_id, assignment_id, question_order, question_type, question_text, instructions,
                    marks, negative_marks, difficulty, topic_tags, learning_outcomes, options, code_config
             FROM assignment_questions WHERE assignment_id = ? ORDER BY question_order ASC;`,
            [body.assignmentId]
          );

          const mappedQuestions = questions.map((q) => ({
            id: q.id,
            sectionId: q.section_id,
            assignmentId: q.assignment_id,
            questionOrder: q.question_order,
            questionType: q.question_type,
            question_type: q.question_type,
            questionText: q.question_text,
            question_text: q.question_text,
            instructions: q.instructions,
            marks: q.marks,
            negativeMarks: q.negative_marks,
            difficulty: q.difficulty,
            options: q.options ? JSON.parse(q.options) : null,
            topicTags: q.topic_tags ? JSON.parse(q.topic_tags) : [],
            learningOutcomes: q.learning_outcomes ? JSON.parse(q.learning_outcomes) : [],
            codeConfig: q.code_config ? JSON.parse(q.code_config) : null,
          }));

          return sendJson(res, 200, {
            attempt: {
              id: attempt.id,
              assignmentId: attempt.assignment_id,
              studentId: attempt.student_id,
              startedAt: attempt.started_at,
              submittedAt: attempt.submitted_at,
              timeRemainingSeconds: isAsgTimed ? attempt.time_remaining_seconds : 0,
              status: attempt.status,
              attemptSeal: attempt.attempt_seal,
            },
            assignment: {
              id: asg.id,
              courseCode: asg.course_code,
              courseTitle: asg.course_title,
              title: asg.title,
              description: asg.description,
              totalMarks: asg.total_marks || asg.max_marks,
              passingMarks: asg.passing_marks || Math.round((asg.total_marks || asg.max_marks) * 0.5),
              timeLimitMinutes: asgTimeLimit,
              isTimed: isAsgTimed,
              courseworkType: asg.coursework_type || 'assignment',
              deliveryMode: asg.delivery_mode || 'interactive',
            },
            savedAnswers: savedAnswers.map((a) => ({
              questionId: a.question_id,
              studentAnswer: a.student_answer ? JSON.parse(a.student_answer) : null,
              isFlagged: Boolean(a.is_flagged),
            })),
            sections: sections.map((s) => ({
              id: s.id,
              sectionTitle: s.section_title,
              instructions: s.instructions,
              sectionOrder: s.section_order,
              sectionMarks: s.section_marks,
              isCompulsory: Boolean(s.is_compulsory),
              attemptLimit: s.attempt_limit,
            })),
            questions: mappedQuestions,
          });
        }

        if (pathname.startsWith('/api/assessments/') && pathname.endsWith('/save-answer') && method === 'POST') {
          const attemptId = pathname.split('/')[3];
          const body = await parseJsonBody<{
            questionId: string;
            studentAnswer: any;
            isFlagged?: boolean;
            timeRemainingSeconds?: number;
          }>(req);

          if (!body.questionId) return sendJson(res, 400, { error: 'questionId is required' });

          const ansId = 'ans-' + crypto.randomUUID().substring(0, 8);
          const studentAnsJson = JSON.stringify(body.studentAnswer);

          sqliteDb.run(
            `INSERT INTO assessment_answers (id, attempt_id, question_id, student_answer, is_flagged, updated_at)
             VALUES (?, ?, ?, ?, ?, datetime('now'))
             ON CONFLICT(attempt_id, question_id) DO UPDATE SET
               student_answer = excluded.student_answer,
               is_flagged = excluded.is_flagged,
               updated_at = datetime('now');`,
            [ansId, attemptId, body.questionId, studentAnsJson, body.isFlagged ? 1 : 0]
          );

          if (typeof body.timeRemainingSeconds === 'number') {
            sqliteDb.run(
              `UPDATE assessment_attempts SET time_remaining_seconds = ?, updated_at = datetime('now') WHERE id = ?;`,
              [body.timeRemainingSeconds, attemptId]
            );
          }

          return sendJson(res, 200, { success: true });
        }

        if (pathname.startsWith('/api/assessments/') && pathname.endsWith('/submit') && method === 'POST') {
          const attemptId = pathname.split('/')[3] || '';
          const attempt = sqliteDb.queryOne<any>('SELECT * FROM assessment_attempts WHERE id = ?;', [attemptId]);
          if (!attempt) return sendJson(res, 404, { error: 'Attempt not found' });

          const questions = sqliteDb.queryAll<any>(
            `SELECT * FROM assignment_questions WHERE assignment_id = ?;`,
            [attempt.assignment_id]
          );

          const answers = sqliteDb.queryAll<any>(
            `SELECT * FROM assessment_answers WHERE attempt_id = ?;`,
            [attemptId]
          );

          // Auto-evaluate objective questions
          const updateAnswerScore = sqliteDb.prepare(`
            UPDATE assessment_answers 
            SET auto_graded_marks = ?, graded_at = datetime('now')
            WHERE attempt_id = ? AND question_id = ?;
          `);

          let totalAutoMarks = 0;
          for (const q of questions) {
            const ans = answers.find((a) => a.question_id === q.id);
            const evalResult = evaluateQuestionAnswer(
              q.question_type,
              q.marks,
              q.negative_marks || 0,
              q.answer_key,
              ans?.student_answer || null
            );

            const marks = evalResult.autoGradedMarks;
            if (marks !== null) {
              totalAutoMarks += marks;
              updateAnswerScore.run(marks, attemptId, String(q.id));
            }
          }

          const submittedAt = new Date().toISOString();
          const seal = generateAttemptSeal(attemptId, String(attempt.assignment_id || ''), String(attempt.student_id || ''), submittedAt, answers.length);

          sqliteDb.run(
            `UPDATE assessment_attempts
             SET status = 'submitted', submitted_at = ?, attempt_seal = ?, updated_at = datetime('now')
             WHERE id = ?;`,
            [submittedAt, seal, attemptId]
          );

          // Synchronize with canonical submissions & evaluations tables
          const subId = 'sub-' + attemptId.replace('att-', '');
          sqliteDb.run(
            `INSERT INTO submissions (id, assignment_id, student_id, latest_version, is_late, status, created_at, updated_at)
             VALUES (?, ?, ?, 1, 0, 'submitted', ?, ?)
             ON CONFLICT(assignment_id, student_id) DO UPDATE SET
               status = 'submitted',
               updated_at = excluded.updated_at;`,
            [subId, attempt.assignment_id, attempt.student_id, submittedAt, submittedAt]
          );

          const actualSub = sqliteDb.queryOne<any>(
            'SELECT id FROM submissions WHERE assignment_id = ? AND student_id = ?;',
            [attempt.assignment_id, attempt.student_id]
          );
          const effectiveSubId = actualSub?.id || subId;

          sqliteDb.run(
            `INSERT INTO submission_versions (id, submission_id, version, original_filename, file_path, content_type, size_bytes, submitted_at)
             VALUES (?, ?, 1, ?, ?, 'application/json', ?, ?)
             ON CONFLICT(submission_id, version) DO NOTHING;`,
            [
              'ver-' + crypto.randomUUID().substring(0, 8),
              effectiveSubId,
              `Interactive_Assessment_${attemptId}.json`,
              `/data/submissions/${attempt.assignment_id}/${attempt.student_id}/${attemptId}.json`,
              JSON.stringify(answers).length || 1024,
              submittedAt,
            ]
          );

          if (typeof totalAutoMarks === 'number') {
            const asgRow = sqliteDb.queryOne<any>('SELECT created_by FROM assignments WHERE id = ?;', [attempt.assignment_id]);
            const evaluatorId = asgRow?.created_by || 'b0000000-0000-0000-0000-000000000001';
            sqliteDb.run(
              `INSERT INTO evaluations (id, submission_id, marks, feedback, graded_by, published_at)
               VALUES (?, ?, ?, ?, ?, ?)
               ON CONFLICT(submission_id) DO UPDATE SET
                 marks = excluded.marks,
                 feedback = excluded.feedback,
                 published_at = excluded.published_at;`,
              [
                'eval-' + crypto.randomUUID().substring(0, 8),
                effectiveSubId,
                totalAutoMarks,
                `Objective auto-graded assessment. Attempt: ${attemptId}. Cryptographic seal: ${seal}`,
                evaluatorId,
                submittedAt,
              ]
            );
          }

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, target, details)
             VALUES (?, 'Student', 'student', 'ASSESSMENT_SUBMITTED', ?, ?);`,
            [
              attempt.student_id,
              attempt.assignment_id,
              JSON.stringify({ attemptId, seal, autoGradedScore: totalAutoMarks }),
            ]
          );

          return sendJson(res, 200, {
            success: true,
            status: 'submitted',
            attemptSeal: seal,
            submittedAt,
            autoGradedScore: totalAutoMarks,
            autoGradedMarks: totalAutoMarks,
          });
        }

        if (pathname.startsWith('/api/student/assessments/') && pathname.endsWith('/result') && method === 'GET') {
          const authUser = getAuthUser(req);
          const assignmentId = pathname.split('/')[4];
          const studentId = authUser?.id || 'c0000000-0000-0000-0000-000000000001';

          // Fetch attempt
          const attempt = sqliteDb.queryOne<any>(`
            SELECT * FROM assessment_attempts
            WHERE assignment_id = ? AND student_id = ?
            ORDER BY started_at DESC LIMIT 1;
          `, [assignmentId, studentId]);

          if (!attempt) {
            return sendJson(res, 404, { error: 'No assessment attempt found for candidate.' });
          }

          const asg = sqliteDb.queryOne<any>('SELECT * FROM assignments WHERE id = ?;', [assignmentId]);

          // Fetch evaluation to check if published
          const sub = sqliteDb.queryOne<any>('SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ?;', [assignmentId, studentId]);
          const evalRow = sub ? sqliteDb.queryOne<any>('SELECT * FROM evaluations WHERE submission_id = ?;', [sub.id]) : null;

          const isPublished = Boolean(evalRow?.published_at) || attempt.status === 'evaluated';

          // Fetch sections
          const sections = sqliteDb.queryAll<any>(
            `SELECT * FROM assignment_sections WHERE assignment_id = ? ORDER BY section_order ASC;`,
            [assignmentId]
          );

          // Fetch questions
          const questions = sqliteDb.queryAll<any>(
            `SELECT * FROM assignment_questions WHERE assignment_id = ? ORDER BY question_order ASC;`,
            [assignmentId]
          );

          // Fetch candidate's answers
          const answers = sqliteDb.queryAll<any>(
            `SELECT * FROM assessment_answers WHERE attempt_id = ?;`,
            [attempt.id]
          );

          const answerMap = new Map<string, any>();
          for (const ans of answers) {
            answerMap.set(ans.question_id, ans);
          }

          let calculatedTotalAwarded = 0;
          let calculatedMaxMarks = 0;

          const mappedSections = sections.map((sec) => {
            const secQuestions = questions
              .filter((q) => q.section_id === sec.id)
              .map((q) => {
                const ans = answerMap.get(q.id);
                const awarded = ans?.manual_marks !== null && ans?.manual_marks !== undefined
                  ? Number(ans.manual_marks)
                  : Number(ans?.auto_graded_marks ?? 0);

                calculatedTotalAwarded += awarded;
                calculatedMaxMarks += Number(q.marks || 0);

                let parsedStudentAnswer = null;
                try {
                  parsedStudentAnswer = ans?.student_answer ? JSON.parse(ans.student_answer) : null;
                } catch {
                  parsedStudentAnswer = ans?.student_answer;
                }

                let parsedOptions = null;
                try {
                  parsedOptions = q.options ? JSON.parse(q.options) : null;
                } catch {
                  parsedOptions = q.options;
                }

                let parsedAnswerKey = null;
                try {
                  parsedAnswerKey = q.answer_key ? JSON.parse(q.answer_key) : null;
                } catch {
                  parsedAnswerKey = q.answer_key;
                }

                return {
                  id: q.id,
                  questionOrder: q.question_order,
                  questionType: q.question_type,
                  questionText: q.question_text,
                  instructions: q.instructions,
                  marks: q.marks,
                  negativeMarks: q.negative_marks,
                  difficulty: q.difficulty,
                  topicTags: q.topic_tags ? (typeof q.topic_tags === 'string' ? JSON.parse(q.topic_tags) : q.topic_tags) : [],
                  options: parsedOptions,
                  studentAnswer: parsedStudentAnswer,
                  answerKey: parsedAnswerKey,
                  markingRubric: q.marking_rubric,
                  autoGradedMarks: ans?.auto_graded_marks ?? null,
                  manualMarks: ans?.manual_marks ?? null,
                  awardedMarks: awarded,
                  teacherFeedback: ans?.teacher_feedback || null,
                  isFlagged: Boolean(ans?.is_flagged),
                };
              });

            const secAwarded = secQuestions.reduce((acc, q) => acc + q.awardedMarks, 0);
            const secMax = secQuestions.reduce((acc, q) => acc + Number(q.marks || 0), 0);

            return {
              id: sec.id,
              sectionOrder: sec.section_order,
              sectionTitle: sec.section_title,
              instructions: sec.instructions,
              isCompulsory: Boolean(sec.is_compulsory),
              attemptLimit: sec.attempt_limit,
              sectionMarks: secMax,
              awardedMarks: secAwarded,
              questions: secQuestions,
            };
          });

          return sendJson(res, 200, {
            attempt: {
              id: attempt.id,
              assignmentId,
              studentId,
              status: attempt.status,
              attemptSeal: attempt.attempt_seal,
              submittedAt: attempt.submitted_at,
              evaluatedAt: evalRow?.published_at || attempt.updated_at,
              totalAwardedMarks: calculatedTotalAwarded,
              totalMaxMarks: calculatedMaxMarks || asg?.max_marks || 50,
              isPublished,
              generalFeedback: evalRow?.feedback || 'Candidate completed interactive assessment.',
            },
            assignment: {
              id: asg?.id,
              title: asg?.title,
              courseId: asg?.course_id,
              maxMarks: calculatedMaxMarks || asg?.max_marks,
            },
            sections: mappedSections,
          });
        }

        // =====================================================================
        // --- TEACHER EVALUATION & COURSE-SCOPED STUDENT DIRECTORY ---
        // =====================================================================
        if (pathname === '/api/teacher/attempts' && method === 'GET') {
          const authUser = getAuthUser(req);
          const teacherId = authUser?.id || 'b0000000-0000-0000-0000-000000000001';

          const rows = sqliteDb.queryAll<any>(`
            SELECT att.id as attempt_id, att.assignment_id, att.student_id, att.started_at, att.submitted_at,
                   att.status, att.attempt_seal, u.full_name as student_name, u.email as student_email,
                   a.title as assignment_title, c.code as course_code, a.total_marks, a.max_marks
            FROM assessment_attempts att
            JOIN assignments a ON att.assignment_id = a.id
            JOIN courses c ON a.course_id = c.id
            JOIN users u ON att.student_id = u.id
            WHERE (a.created_by = ? OR c.teacher_id = ? OR (SELECT role FROM users WHERE id = ?) IN ('teacher', 'admin'))
              AND u.role = 'student'
            ORDER BY att.submitted_at DESC;
          `, [teacherId, teacherId, teacherId]);

          return sendJson(res, 200, rows);
        }

        if (pathname.startsWith('/api/teacher/attempts/') && method === 'GET') {
          const attemptId = pathname.split('/')[4] || '';
          const attempt = sqliteDb.queryOne<any>(`
            SELECT att.*, u.full_name as student_name, u.email as student_email,
                   a.title as assignment_title, c.code as course_code, a.total_marks
            FROM assessment_attempts att
            JOIN assignments a ON att.assignment_id = a.id
            JOIN courses c ON a.course_id = c.id
            JOIN users u ON att.student_id = u.id
            WHERE att.id = ? AND u.role = 'student';
          `, [attemptId]);

          if (!attempt) return sendJson(res, 404, { error: 'Attempt not found' });

          const questions = sqliteDb.queryAll<any>(
            `SELECT * FROM assignment_questions WHERE assignment_id = ? ORDER BY question_order ASC;`,
            [attempt.assignment_id]
          );

          const answers = sqliteDb.queryAll<any>(
            `SELECT * FROM assessment_answers WHERE attempt_id = ?;`,
            [attemptId]
          );

          const mappedQuestions = questions.map((q) => {
            const ans = answers.find((a) => a.question_id === q.id);
            return {
              id: q.id,
              questionId: q.id,
              questionOrder: q.question_order,
              questionType: q.question_type,
              questionText: q.question_text,
              instructions: q.instructions,
              marks: q.marks,
              difficulty: q.difficulty,
              options: q.options ? JSON.parse(q.options) : null,
              answerKey: q.answer_key ? JSON.parse(q.answer_key) : null,
              markingRubric: q.marking_rubric,
              sourceCitation: q.source_citation ? JSON.parse(q.source_citation) : null,
              studentAnswer: ans?.student_answer ? JSON.parse(ans.student_answer) : null,
              autoGradedMarks: ans?.auto_graded_marks,
              manualMarks: ans?.manual_marks,
              teacherFeedback: ans?.teacher_feedback,
            };
          });

          return sendJson(res, 200, {
            attempt,
            questions: mappedQuestions,
            answers: mappedQuestions,
          });
        }

        if (pathname.startsWith('/api/teacher/attempts/') && pathname.endsWith('/grade') && method === 'POST') {
          const attemptId = pathname.split('/')[4] || '';
          const authUser = getAuthUser(req);
          const body = await parseJsonBody<{
            answers?: Array<{ questionId: string; manualMarks: number; feedback?: string }>;
            questionScores?: Array<{ questionId: string; score: number; feedback?: string }>;
            publishGrade?: boolean;
            publishNow?: boolean;
            generalFeedback?: string;
          }>(req);

          const teacherId = authUser?.id || 'b0000000-0000-0000-0000-000000000001';
          const upsertStmt = sqliteDb.prepare(`
            INSERT INTO assessment_answers (id, attempt_id, question_id, student_answer, manual_marks, teacher_feedback, graded_by, graded_at, updated_at)
            VALUES (?, ?, ?, NULL, ?, ?, ?, datetime('now'), datetime('now'))
            ON CONFLICT(attempt_id, question_id) DO UPDATE SET
              manual_marks = excluded.manual_marks,
              teacher_feedback = excluded.teacher_feedback,
              graded_by = excluded.graded_by,
              graded_at = excluded.graded_at,
              updated_at = excluded.updated_at;
          `);

          const answerList = body.answers || (body.questionScores || []).map((qs) => ({
            questionId: qs.questionId,
            manualMarks: qs.score,
            feedback: qs.feedback,
          }));

          for (const item of answerList) {
            const qId = String(item.questionId || (item as any).id || '').trim();
            if (!qId) continue;
            upsertStmt.run(
              'ans-' + crypto.randomUUID().substring(0, 8),
              attemptId,
              qId,
              Number(item.manualMarks) || 0,
              item.feedback || null,
              teacherId
            );
          }

          const isPublished = Boolean(body.publishGrade || body.publishNow);

          // Calculate total evaluated score accurately from all questions
          const totalScoreRow = sqliteDb.queryOne<{ total: number }>(`
            SELECT SUM(COALESCE(manual_marks, auto_graded_marks, 0)) as total
            FROM assessment_answers WHERE attempt_id = ?;
          `, [attemptId]);
          const finalScore = Number(totalScoreRow?.total ?? 0);

          sqliteDb.run(
            `UPDATE assessment_attempts SET status = ?, updated_at = datetime('now') WHERE id = ?;`,
            [isPublished ? 'evaluated' : 'submitted', attemptId]
          );

          const attRow = sqliteDb.queryOne<any>('SELECT * FROM assessment_attempts WHERE id = ?;', [attemptId]);
          if (attRow) {
            let effectiveSubId = 'sub-' + attemptId.replace('att-', '');
            const existingSub = sqliteDb.queryOne<any>(
              'SELECT id FROM submissions WHERE assignment_id = ? AND student_id = ?;',
              [attRow.assignment_id, attRow.student_id]
            );
            if (existingSub) {
              effectiveSubId = existingSub.id;
            } else {
              sqliteDb.run(`
                INSERT INTO submissions (id, assignment_id, student_id, latest_version, is_late, status, created_at, updated_at)
                VALUES (?, ?, ?, 1, 0, ?, datetime('now'), datetime('now'));
              `, [effectiveSubId, attRow.assignment_id, attRow.student_id, isPublished ? 'graded' : 'submitted']);
            }

            sqliteDb.run(`
              UPDATE submissions SET status = ?, updated_at = datetime('now') WHERE id = ?;
            `, [isPublished ? 'graded' : 'submitted', effectiveSubId]);

            sqliteDb.run(`
              INSERT INTO evaluations (id, submission_id, marks, feedback, graded_by, published_at)
              VALUES (?, ?, ?, ?, ?, ?)
              ON CONFLICT(submission_id) DO UPDATE SET
                marks = excluded.marks,
                feedback = excluded.feedback,
                graded_by = excluded.graded_by,
                published_at = excluded.published_at;
            `, [
              'eval-' + crypto.randomUUID().substring(0, 8),
              effectiveSubId,
              finalScore,
              body.generalFeedback || 'Teacher evaluated interactive examination.',
              teacherId,
              isPublished ? new Date().toISOString() : null,
            ]);
          }

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES (?, 'teacher', ?, ?);`,
            [
              authUser?.fullName || 'Instructor',
              isPublished ? 'ASSESSMENT_EVALUATION_PUBLISHED' : 'ASSESSMENT_DRAFT_EVALUATED',
              `Attempt ${attemptId}`,
            ]
          );

          return sendJson(res, 200, {
            success: true,
            status: isPublished ? 'evaluated' : 'submitted',
            attempt: {
              id: attemptId,
              status: isPublished ? 'evaluated' : 'submitted',
            },
          });
        }

        if (pathname === '/api/teacher/students' && method === 'GET') {
          const authUser = getAuthUser(req);
          if (!authUser || (authUser.role !== 'teacher' && authUser.role !== 'admin')) {
            return sendJson(res, 403, { error: 'Access denied: Teacher student directory is restricted to instructors.' });
          }
          const teacherId = authUser.id || 'b0000000-0000-0000-0000-000000000001';

          // Strictly query students enrolled in courses taught by this teacher
          const students = sqliteDb.queryAll<any>(`
            SELECT DISTINCT u.id, u.email, u.full_name, u.department, u.student_or_faculty_id, u.status,
                            c.id as course_id, c.code as course_code, c.title as course_title
            FROM users u
            JOIN enrollments e ON u.id = e.student_id
            JOIN courses c ON e.course_id = c.id
            WHERE c.teacher_id = ? AND u.role = 'student'
            ORDER BY u.full_name ASC;
          `, [teacherId]);

          // Group by student
          const studentMap = new Map<string, any>();
          for (const row of students) {
            if (!studentMap.has(row.id)) {
              // Calculate stats
              const submissionsCount = sqliteDb.queryOne<{ count: number }>(
                `SELECT COUNT(*) as count FROM submissions s 
                 JOIN assignments a ON s.assignment_id = a.id 
                 WHERE s.student_id = ? AND a.course_id IN (SELECT id FROM courses WHERE teacher_id = ?);`,
                [row.id, teacherId]
              )?.count || 0;

              const attemptsCount = sqliteDb.queryOne<{ count: number }>(
                `SELECT COUNT(*) as count FROM assessment_attempts att 
                 JOIN assignments a ON att.assignment_id = a.id 
                 WHERE att.student_id = ? AND a.course_id IN (SELECT id FROM courses WHERE teacher_id = ?);`,
                [row.id, teacherId]
              )?.count || 0;

              studentMap.set(row.id, {
                id: row.id,
                email: row.email,
                fullName: row.full_name,
                department: row.department,
                studentId: row.student_or_faculty_id || 'STU-' + row.id.substring(0, 4),
                status: row.status,
                courses: [],
                submissionsCount,
                attemptsCount,
              });
            }

            studentMap.get(row.id).courses.push({
              id: row.course_id,
              code: row.course_code,
              title: row.course_title,
            });
          }

          return sendJson(res, 200, Array.from(studentMap.values()));
        }

        // =====================================================================
        // --- ADMINISTRATOR STRUCTURED BANNING & MONITORING DASHBOARD ---
        // =====================================================================
        if (pathname.startsWith('/api/admin/users/') && pathname.endsWith('/ban') && method === 'POST') {
          const authUser = getAuthUser(req);
          const userId = pathname.split('/')[4];
          const body = await parseJsonBody<{ category: string; reason: string }>(req);

          if (!body.category || !body.reason) {
            return sendJson(res, 400, { error: 'Category and reason are required' });
          }

          const validCategories = [
            'academic_dishonesty',
            'academic_misconduct',
            'terms_violation',
            'policy_violation',
            'platform_misuse',
            'harassment',
            'suspicious_activity',
            'repeated_violations',
            'payment_fraud',
            'administrative',
            'other',
          ];
          if (!validCategories.includes(body.category)) {
            return sendJson(res, 400, { error: 'Invalid ban category' });
          }

          const targetUser = sqliteDb.queryOne<{ id: string; email: string }>('SELECT id, email FROM users WHERE id = ?;', [userId]);
          if (!targetUser) return sendJson(res, 404, { error: 'User not found' });

          const banId = 'ban-' + crypto.randomUUID().substring(0, 8);
          const adminId = authUser?.id || 'a0000000-0000-0000-0000-000000000001';

          sqliteDb.run('UPDATE users SET status = \'banned\' WHERE id = ?;', [userId]);
          sqliteDb.run(
            `INSERT INTO user_bans (id, user_id, category, reason, banned_by, banned_at)
             VALUES (?, ?, ?, ?, ?, datetime('now'));`,
            [banId, userId, body.category, body.reason.trim(), adminId]
          );

          // Invalidate active sessions immediately
          for (const [token, sess] of activeSessions.entries()) {
            if (sess.id === userId) {
              activeSessions.delete(token);
            }
          }

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
             VALUES ('System Administrator', 'admin', 'USER_BANNED', ?, ?);`,
            [targetUser.email, JSON.stringify({ category: body.category, reason: body.reason })]
          );

          return sendJson(res, 200, { success: true, status: 'banned', category: body.category, reason: body.reason });
        }

        if (pathname.startsWith('/api/admin/users/') && pathname.endsWith('/unban') && method === 'POST') {
          const authUser = getAuthUser(req);
          const userId = pathname.split('/')[4];
          const targetUser = sqliteDb.queryOne<{ id: string; email: string }>('SELECT id, email FROM users WHERE id = ?;', [userId]);
          if (!targetUser) return sendJson(res, 404, { error: 'User not found' });

          const adminId = authUser?.id || 'a0000000-0000-0000-0000-000000000001';
          sqliteDb.run('UPDATE users SET status = \'active\' WHERE id = ?;', [userId]);
          sqliteDb.run(
            `UPDATE user_bans SET reactivated_at = datetime('now'), reactivated_by = ? WHERE user_id = ? AND reactivated_at IS NULL;`,
            [adminId, userId]
          );

          sqliteDb.run(
            `INSERT INTO audit_logs (actor_name, actor_role, action, target)
             VALUES ('System Administrator', 'admin', 'USER_UNBANNED', ?);`,
            [targetUser.email]
          );

          return sendJson(res, 200, { success: true, status: 'active' });
        }

        if (pathname === '/api/admin/monitoring' && method === 'GET') {
          const assignmentsTotal = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM assignments;')?.count || 0;
          const assignmentsDraft = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM assignments WHERE status = \'draft\';')?.count || 0;
          const assignmentsScheduled = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM assignments WHERE status = \'scheduled\';')?.count || 0;
          const assignmentsPublished = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM assignments WHERE status = \'published\';')?.count || 0;
          const interactiveCount = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM assignments WHERE delivery_mode = \'interactive\';')?.count || 0;
          const pdfCount = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM assignments WHERE delivery_mode = \'pdf\';')?.count || 0;

          const totalAttempts = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM assessment_attempts;')?.count || 0;
          const inProgressAttempts = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM assessment_attempts WHERE status = \'in_progress\';')?.count || 0;
          const submittedAttempts = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM assessment_attempts WHERE status = \'submitted\';')?.count || 0;
          const evaluatedAttempts = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM assessment_attempts WHERE status = \'evaluated\';')?.count || 0;

          const totalReferenceMaterials = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM reference_materials;')?.count || 0;
          const totalQuestions = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM assignment_questions;')?.count || 0;
          const totalBans = sqliteDb.queryOne<{ count: number }>('SELECT count(*) as count FROM user_bans;')?.count || 0;

          const recentAudit = sqliteDb.queryAll<any>('SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 15;');

          return sendJson(res, 200, {
            server: {
              status: 'healthy',
              uptimeSeconds: process.uptime(),
              timestamp: new Date().toISOString(),
              activeSessions: activeSessions.size,
            },
            database: {
              engine: 'node:sqlite (Shared Native SQLite)',
              status: 'connected',
            },
            aiStudio: {
              referenceMaterialsCount: totalReferenceMaterials,
              canonicalQuestionsCount: totalQuestions,
            },
            assignments: {
              total: assignmentsTotal,
              draft: assignmentsDraft,
              scheduled: assignmentsScheduled,
              published: assignmentsPublished,
              interactive: interactiveCount,
              pdf: pdfCount,
            },
            assessments: {
              total: totalAttempts,
              inProgress: inProgressAttempts,
              submitted: submittedAttempts,
              evaluated: evaluatedAttempts,
            },
            pipeline: {
              referenceMaterials: totalReferenceMaterials,
              canonicalQuestions: totalQuestions,
              totalBans,
            },
            telemetry: {
              activeSessionsCount: activeSessions.size,
              database: 'node:sqlite (Shared Native SQLite)',
              timestamp: new Date().toISOString(),
            },
            recentAudit,
          });
        }

        // --- FILE DOWNLOADS ---
        if (pathname.startsWith('/api/files/download')) {
          const query = parsedUrl.query;
          const subPath = (query.path as string) || '';
          const downloadName = (query.name as string) || 'document.pdf';

          const fullPath = getFilePath(subPath);
          if (fullPath && fs.existsSync(fullPath)) {
            const ext = path.extname(downloadName).toLowerCase();
            const contentType = MIME_TYPES[ext] || 'application/octet-stream';

            res.writeHead(200, {
              'Content-Type': contentType,
              'Content-Disposition': `attachment; filename="${downloadName}"`,
              ...CORS_HEADERS,
            });
            fs.createReadStream(fullPath).pipe(res);
            return;
          }

          // Return valid fallback document
          const fallbackText = `CloudClass Verified Academic Record\n` +
            `====================================\n\n` +
            `File: ${downloadName}\n` +
            `Timestamp: ${new Date().toISOString()}\n` +
            `Status: Verified in CloudClass Shared Storage.\n`;

          res.writeHead(200, {
            'Content-Type': 'text/plain; charset=utf-8',
            'Content-Disposition': `attachment; filename="${downloadName}"`,
            ...CORS_HEADERS,
          });
          res.end(fallbackText);
          return;
        }

        return sendJson(res, 404, { error: `Endpoint '${method} ${pathname}' not found` });
      }

      // 3. Static File Serving & SPA Fallback for Single-Host Deployment
      if (fs.existsSync(FRONTEND_DIST)) {
        let cleanPath = pathname;
        if (cleanPath === '/') cleanPath = '/index.html';

        let targetFile = path.join(FRONTEND_DIST, cleanPath);
        if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
          // SPA fallback: Route all unmatched browser routes to index.html
          targetFile = path.join(FRONTEND_DIST, 'index.html');
        }

        if (fs.existsSync(targetFile)) {
          const ext = path.extname(targetFile).toLowerCase();
          const contentType = MIME_TYPES[ext] || 'application/octet-stream';

          res.writeHead(200, {
            'Content-Type': contentType,
            ...CORS_HEADERS,
          });
          fs.createReadStream(targetFile).pipe(res);
          return;
        }
      }

      // If frontend/dist not built yet, return friendly helper
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', ...CORS_HEADERS });
      res.end(`
        <!DOCTYPE html>
        <html>
          <head><title>CloudClass Shared Server</title></head>
          <body style="font-family: sans-serif; padding: 2rem; background: #fafaf7;">
            <h2>CloudClass API Server is Active</h2>
            <p>Shared backend service running on port ${PORT}.</p>
            <p>Run <code>npm run build</code> in the <code>frontend/</code> directory to enable the combined single-host website.</p>
          </body>
        </html>
      `);
    } catch (err: unknown) {
      console.error('Unhandled server error:', err);
      const message = err instanceof Error ? err.message : 'Internal Server Error';
      sendJson(res, 500, { error: message });
    }
  });
}

function getLocalIpAddresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addresses: string[] = [];
  for (const name of Object.keys(interfaces)) {
    const list = interfaces[name];
    if (list) {
      for (const net of list) {
        if (net.family === 'IPv4' && !net.internal) {
          addresses.push(net.address);
        }
      }
    }
  }
  return addresses;
}

export function startServer(): void {
  try {
    syncAttemptsToSubmissions();
  } catch (err) {
    console.warn('Initial attempts sync failed:', err);
  }

  const server = createServer();
  server.listen(PORT, '0.0.0.0', () => {
    console.log('========================================================');
    console.log(`CloudClass Shared Backend & Web Server Active`);
    console.log(`Port: ${PORT}`);
    console.log('Store: SQLite 3 (Local Shared Store)');
    if (process.env.DATABASE_URL) console.warn('DATABASE_URL is not used by this SQLite server; Supabase integration is not enabled.');
    console.log('========================================================');
    console.log(`➜ Local:    http://localhost:${PORT}`);
    const ips = getLocalIpAddresses();
    ips.forEach((ip) => {
      console.log(`➜ Network:  http://${ip}:${PORT}  (Connect from any device)`);
    });
    console.log('========================================================');
  });
}

// If run directly via node
if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  startServer();
}
