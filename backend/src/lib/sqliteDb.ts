/**
 * CloudClass SQLite Database Connection & Migration Helper
 * Uses Node.js native `node:sqlite` (DatabaseSync). Zero external C++ or server dependencies.
 */

import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { hashPassword } from './password.js';

let dbInstance: DatabaseSync | null = null;
const DATA_DIR = path.resolve(process.cwd(), 'backend', 'data');
const DB_PATH = path.join(DATA_DIR, 'cloudclass.db');

export function getSqliteDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  dbInstance = new DatabaseSync(DB_PATH);
  initializeSchema(dbInstance);
  return dbInstance;
}

export function closeSqliteDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('student', 'teacher', 'admin')),
      department TEXT,
      student_or_faculty_id TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'banned')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS courses (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL COLLATE NOCASE,
      title TEXT NOT NULL,
      teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      schedule TEXT,
      room TEXT,
      syllabus_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      enrolled_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (course_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS assignments (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT,
      deadline_at TEXT NOT NULL,
      max_marks REAL NOT NULL CHECK (max_marks > 0),
      late_policy TEXT NOT NULL CHECK (late_policy IN ('block', 'accept_flag')),
      allowed_types TEXT NOT NULL,
      max_size_bytes INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('draft', 'scheduled', 'published', 'closed')) DEFAULT 'draft',
      scheduled_at TEXT,
      published_at TEXT,
      created_by TEXT NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assignment_attachments (
      id TEXT PRIMARY KEY,
      assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      latest_version INTEGER NOT NULL DEFAULT 1,
      is_late INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'late', 'graded')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (assignment_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS submission_versions (
      id TEXT PRIMARY KEY,
      submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
      version INTEGER NOT NULL,
      original_filename TEXT NOT NULL,
      file_path TEXT NOT NULL,
      content_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (submission_id, version)
    );

    CREATE TABLE IF NOT EXISTS evaluations (
      id TEXT PRIMARY KEY,
      submission_id TEXT UNIQUE NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
      marks REAL NOT NULL CHECK (marks >= 0),
      feedback TEXT,
      graded_by TEXT NOT NULL REFERENCES users(id),
      published_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      filename TEXT NOT NULL,
      file_path TEXT,
      file_size_bytes INTEGER NOT NULL,
      file_type TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('submission', 'assignment_brief', 'institutional')),
      uploaded_by TEXT NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      course_code TEXT,
      assignment_id TEXT,
      description TEXT,
      target_roles TEXT,
      display_duration TEXT CHECK (display_duration IN ('always', 'until_date')),
      expires_at TEXT,
      image_url TEXT,
      pdf_url TEXT
    );

    CREATE TABLE IF NOT EXISTS policy_acknowledgements (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      acknowledged_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, document_id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id TEXT REFERENCES users(id),
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      details TEXT,
      timestamp TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_assignments_course ON assignments(course_id);
    CREATE INDEX IF NOT EXISTS idx_submissions_asg_student ON submissions(assignment_id, student_id);
    CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp DESC);
  `);

  seedInitialDataIfEmpty(db);
}

function seedInitialDataIfEmpty(db: DatabaseSync): void {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users;').get() as { count: number };
  if (userCount.count > 0) return;

  const defaultPasswordHash = hashPassword('Passcode123!');

  // 1. Seed Users
  const adminId = 'a0000000-0000-0000-0000-000000000001';
  const teacherId = 'b0000000-0000-0000-0000-000000000001';
  const student1Id = 'c0000000-0000-0000-0000-000000000001';
  const student2Id = 'c0000000-0000-0000-0000-000000000002';

  const insertUser = db.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, role, department, student_or_faculty_id, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'active');
  `);

  insertUser.run(adminId, 'admin@cloudclass.edu', defaultPasswordHash, 'System Administrator', 'admin', null, 'ADM-001');
  insertUser.run(teacherId, 'pratham@cloudclass.edu', defaultPasswordHash, 'Prof. Pratham Goyal', 'teacher', 'Computer Science & Engineering', 'FAC-1001');
  insertUser.run(student1Id, 'vasundhara@cloudclass.edu', defaultPasswordHash, 'Vasundhara Dixit', 'student', 'Computer Science & Engineering', 'STU-1001');
  insertUser.run(student2Id, 'aarav@cloudclass.edu', defaultPasswordHash, 'Aarav Sharma', 'student', 'Computer Science & Engineering', 'STU-1002');

  // 2. Seed Courses
  const c1Id = 'd0000000-0000-0000-0000-000000000001';
  const c2Id = 'd0000000-0000-0000-0000-000000000002';

  const insertCourse = db.prepare(`
    INSERT INTO courses (id, code, title, teacher_id, schedule, room, syllabus_url)
    VALUES (?, ?, ?, ?, ?, ?, ?);
  `);
  insertCourse.run(c1Id, 'CCP-401', 'Cloud Computing Practitioner', teacherId, 'Mon & Wed • 10:00 - 11:30 AM', 'Turing Lab 402', 'https://syllabus.cloudclass.edu/ccp-401.pdf');
  insertCourse.run(c2Id, 'SEC-302', 'Cloud Security & IAM Governance', teacherId, 'Tue & Thu • 02:00 - 03:30 PM', 'Hopper Hall 105', 'https://syllabus.cloudclass.edu/sec-302.pdf');

  // 3. Seed Enrollments
  const insertEnrollment = db.prepare(`INSERT INTO enrollments (course_id, student_id) VALUES (?, ?);`);
  insertEnrollment.run(c1Id, student1Id);
  insertEnrollment.run(c1Id, student2Id);
  insertEnrollment.run(c2Id, student1Id);

  // 4. Seed Assignments
  const insertAsg = db.prepare(`
    INSERT INTO assignments (
      id, course_id, title, description, deadline_at, max_marks, late_policy,
      allowed_types, max_size_bytes, status, published_at, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
  `);

  const now = new Date();
  const deadline1 = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const deadline2 = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();
  const deadline3 = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();

  insertAsg.run(
    'asg-01',
    c1Id,
    'Lab 1: AWS VPC Architecture & Security Group Hardening',
    'Design and deploy a 3-tier VPC with public and private subnets, NAT Gateway routing tables, and hardened security group ingress rules.',
    deadline1,
    100,
    'accept_flag',
    JSON.stringify(['pdf', 'zip', 'docx']),
    52428800,
    'published',
    now.toISOString(),
    teacherId
  );

  insertAsg.run(
    'asg-02',
    c2Id,
    'Lab 2: IAM Least-Privilege Role Design & Policy Simulation',
    'Construct zero-trust AWS IAM policy documents demonstrating boundary conditions, condition keys (aws:PrincipalArn, aws:RequestedRegion), and role assumptions.',
    deadline2,
    50,
    'block',
    JSON.stringify(['pdf', 'docx']),
    26214400,
    'published',
    now.toISOString(),
    teacherId
  );

  insertAsg.run(
    'asg-03',
    c1Id,
    'Lab 3: Serverless Microservices with API Gateway & Lambda',
    'Implement RESTful endpoints backed by Node.js AWS Lambda functions with Cognito Authorizers and Amazon Aurora PostgreSQL connectivity.',
    deadline3,
    100,
    'accept_flag',
    JSON.stringify(['pdf', 'zip']),
    52428800,
    'published',
    new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    teacherId
  );

  // 5. Seed Institutional Policy Document
  const insertDoc = db.prepare(`
    INSERT INTO documents (
      id, title, filename, file_size_bytes, file_type, category,
      uploaded_by, uploaded_at, description, target_roles, display_duration, expires_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
  `);

  insertDoc.run(
    'doc-policy-01',
    'CloudClass Academic Integrity & Cloud Computing Guidelines (2026-27)',
    'Academic_Integrity_Guidelines_2026.pdf',
    245760,
    'application/pdf',
    'institutional',
    'System Administrator',
    now.toISOString(),
    'Mandatory directive: All students and instructors are required to adhere strictly to institutional cloud usage policies. Coursework solutions must be original and IAM credentials must remain strictly confidential.',
    JSON.stringify(['student', 'teacher']),
    'always',
    null
  );

  // 6. Seed Audit Logs
  const insertAudit = db.prepare(`
    INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, target, details, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?);
  `);

  insertAudit.run(adminId, 'System Administrator', 'admin', 'SYSTEM_INITIALIZED', 'Database', JSON.stringify({ version: '1.0.0', engine: 'node:sqlite' }), now.toISOString());
  insertAudit.run(adminId, 'System Administrator', 'admin', 'USER_CREATED', 'vasundhara@cloudclass.edu', JSON.stringify({ role: 'student' }), now.toISOString());
  insertAudit.run(adminId, 'System Administrator', 'admin', 'COURSE_CREATED', 'CCP-401', JSON.stringify({ title: 'Cloud Computing Practitioner' }), now.toISOString());
  insertAudit.run(teacherId, 'Prof. Pratham Goyal', 'teacher', 'ASSIGNMENT_PUBLISHED', 'asg-01', JSON.stringify({ course: 'CCP-401', title: 'Lab 1: AWS VPC Architecture' }), now.toISOString());
}

/**
 * Parameter-converting SQL helpers for SQLite
 */
function convertSqlParams(sql: string): string {
  return sql.replace(/\$\d+/g, '?');
}

export const sqliteDb = {
  getRawDb(): DatabaseSync {
    return getSqliteDb();
  },

  prepare(sql: string) {
    const db = getSqliteDb();
    const cleanSql = convertSqlParams(sql);
    return db.prepare(cleanSql);
  },

  queryAll<T = Record<string, unknown>>(sql: string, params: any[] = []): T[] {
    const db = getSqliteDb();
    const cleanSql = convertSqlParams(sql);
    const stmt = db.prepare(cleanSql);
    return stmt.all(...params) as T[];
  },

  queryOne<T = Record<string, unknown>>(sql: string, params: any[] = []): T | null {
    const db = getSqliteDb();
    const cleanSql = convertSqlParams(sql);
    const stmt = db.prepare(cleanSql);
    const res = stmt.get(...params);
    return (res as T) || null;
  },

  run(sql: string, params: any[] = []): { changes: number | bigint; lastInsertRowid: number | bigint } {
    const db = getSqliteDb();
    const cleanSql = convertSqlParams(sql);
    const stmt = db.prepare(cleanSql);
    return stmt.run(...params);
  },

  exec(sql: string): void {
    const db = getSqliteDb();
    db.exec(sql);
  },
};
