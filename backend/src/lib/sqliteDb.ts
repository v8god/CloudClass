/**
 * CloudClass SQLite Database Connection & Migration Helper
 * Uses Node.js native `node:sqlite` (DatabaseSync). Zero external C++ or server dependencies.
 */

import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { hashPassword } from './password.js';

let dbInstance: DatabaseSync | null = null;
const DATA_DIR = process.cwd().endsWith('backend')
  ? path.resolve(process.cwd(), 'data')
  : path.resolve(process.cwd(), 'backend', 'data');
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
    PRAGMA busy_timeout = 5000;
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

  // Apply Phase 1 Schema Migration: AI Assignment Studio, Sections, Questions, Attempts, Answers, Bans
  applyAiStudioMigration(db);

  seedInitialDataIfEmpty(db);
}

function applyAiStudioMigration(db: DatabaseSync): void {
  // 1. Add canonical columns to assignments table if not already present
  const assignmentColumns = db.prepare('PRAGMA table_info(assignments);').all() as { name: string }[];
  const existingColNames = new Set(assignmentColumns.map((c) => c.name));

  if (!existingColNames.has('delivery_mode')) {
    db.exec(`ALTER TABLE assignments ADD COLUMN delivery_mode TEXT NOT NULL DEFAULT 'pdf';`);
  }
  if (!existingColNames.has('total_marks')) {
    db.exec(`ALTER TABLE assignments ADD COLUMN total_marks REAL;`);
  }
  if (!existingColNames.has('passing_marks')) {
    db.exec(`ALTER TABLE assignments ADD COLUMN passing_marks REAL;`);
  }
  if (!existingColNames.has('time_limit_minutes')) {
    db.exec(`ALTER TABLE assignments ADD COLUMN time_limit_minutes INTEGER;`);
  }
  if (!existingColNames.has('is_shuffle_questions')) {
    db.exec(`ALTER TABLE assignments ADD COLUMN is_shuffle_questions INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!existingColNames.has('is_negative_marking')) {
    db.exec(`ALTER TABLE assignments ADD COLUMN is_negative_marking INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!existingColNames.has('coursework_type')) {
    db.exec(`ALTER TABLE assignments ADD COLUMN coursework_type TEXT NOT NULL DEFAULT 'assignment';`);
  }
  if (!existingColNames.has('is_timed')) {
    db.exec(`ALTER TABLE assignments ADD COLUMN is_timed INTEGER NOT NULL DEFAULT 0;`);
  }

  // 2. Create tables for AI Assignment Studio
  db.exec(`
    CREATE TABLE IF NOT EXISTS ai_provider_keys (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      api_key TEXT NOT NULL,
      model TEXT,
      base_url TEXT,
      label TEXT,
      priority INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cooling_down', 'exhausted', 'invalid')),
      cooldown_until TEXT,
      last_used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS reference_materials (
      id TEXT PRIMARY KEY,
      teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course_id TEXT REFERENCES courses(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      filename TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL,
      file_type TEXT NOT NULL,
      sha256_hash TEXT NOT NULL,
      extracted_text TEXT,
      concept_summary TEXT,
      status TEXT NOT NULL CHECK (status IN ('processing', 'indexed', 'failed')) DEFAULT 'indexed',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assignment_sections (
      id TEXT PRIMARY KEY,
      assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      section_title TEXT NOT NULL,
      instructions TEXT,
      section_order INTEGER NOT NULL DEFAULT 1,
      section_marks REAL NOT NULL DEFAULT 0,
      is_compulsory INTEGER NOT NULL DEFAULT 1,
      attempt_limit INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assignment_questions (
      id TEXT PRIMARY KEY,
      section_id TEXT NOT NULL REFERENCES assignment_sections(id) ON DELETE CASCADE,
      assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      question_order INTEGER NOT NULL DEFAULT 1,
      question_type TEXT NOT NULL CHECK (
        question_type IN (
          'mcq_single',
          'mcq_multiple',
          'true_false',
          'fill_blank',
          'one_word',
          'short_answer',
          'long_answer',
          'descriptive_essay',
          'match_following',
          'assertion_reason',
          'numerical',
          'code_editor'
        )
      ),
      question_text TEXT NOT NULL,
      instructions TEXT,
      marks REAL NOT NULL DEFAULT 1,
      negative_marks REAL NOT NULL DEFAULT 0,
      difficulty TEXT CHECK (difficulty IN ('easy', 'medium', 'hard')) DEFAULT 'medium',
      topic_tags TEXT,
      learning_outcomes TEXT,
      options TEXT,
      answer_key TEXT,
      marking_rubric TEXT,
      source_citation TEXT,
      code_config TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assessment_attempts (
      id TEXT PRIMARY KEY,
      assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      submitted_at TEXT,
      time_remaining_seconds INTEGER,
      status TEXT NOT NULL CHECK (status IN ('in_progress', 'submitted', 'evaluated')) DEFAULT 'in_progress',
      attempt_seal TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (assignment_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS assessment_answers (
      id TEXT PRIMARY KEY,
      attempt_id TEXT NOT NULL REFERENCES assessment_attempts(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES assignment_questions(id) ON DELETE CASCADE,
      student_answer TEXT,
      is_flagged INTEGER NOT NULL DEFAULT 0,
      auto_graded_marks REAL,
      manual_marks REAL,
      teacher_feedback TEXT,
      graded_at TEXT,
      graded_by TEXT REFERENCES users(id),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (attempt_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS user_bans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL CHECK (
        category IN (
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
          'other'
        )
      ),
      reason TEXT NOT NULL,
      banned_by TEXT NOT NULL REFERENCES users(id),
      banned_at TEXT NOT NULL DEFAULT (datetime('now')),
      reactivated_at TEXT,
      reactivated_by TEXT REFERENCES users(id)
    );

    CREATE INDEX IF NOT EXISTS idx_ref_materials_teacher ON reference_materials(teacher_id);
    CREATE INDEX IF NOT EXISTS idx_ref_materials_course ON reference_materials(course_id);
    CREATE INDEX IF NOT EXISTS idx_asg_sections ON assignment_sections(assignment_id, section_order);
    CREATE INDEX IF NOT EXISTS idx_asg_questions ON assignment_questions(section_id, question_order);
    CREATE INDEX IF NOT EXISTS idx_asg_questions_asg ON assignment_questions(assignment_id);
    CREATE INDEX IF NOT EXISTS idx_attempts_student ON assessment_attempts(student_id, status);
    CREATE INDEX IF NOT EXISTS idx_answers_attempt ON assessment_answers(attempt_id);
    CREATE INDEX IF NOT EXISTS idx_user_bans_user ON user_bans(user_id, banned_at DESC);
  `);

  try {
    const keyCols = new Set((db.prepare("PRAGMA table_info(ai_provider_keys);").all() as any[]).map((c: any) => c.name));
    if (!keyCols.has('model')) {
      db.exec('ALTER TABLE ai_provider_keys ADD COLUMN model TEXT;');
    }
    if (!keyCols.has('base_url')) {
      db.exec('ALTER TABLE ai_provider_keys ADD COLUMN base_url TEXT;');
    }
  } catch {}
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

  // 4b. Seed AI Assignment Studio Canonical Interactive Assessment
  const insertInteractiveAsg = db.prepare(`
    INSERT INTO assignments (
      id, course_id, title, description, deadline_at, max_marks, late_policy,
      allowed_types, max_size_bytes, status, published_at, created_by,
      delivery_mode, total_marks, passing_marks, time_limit_minutes, is_shuffle_questions, is_negative_marking
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
  `);

  insertInteractiveAsg.run(
    'asg-interactive-01',
    c1Id,
    'Assessment 1: Cloud Architecture, Security & IAM Evaluation',
    'Comprehensive dual-mode online evaluation covering VPC networking, security groups, IAM least-privilege policies, and CloudWatch telemetry.',
    deadline2,
    50,
    'accept_flag',
    JSON.stringify(['interactive']),
    52428800,
    'published',
    now.toISOString(),
    teacherId,
    'interactive',
    50,
    25,
    45,
    0,
    0
  );

  // Seed Sections
  const insertSection = db.prepare(`
    INSERT INTO assignment_sections (
      id, assignment_id, section_title, instructions, section_order, section_marks, is_compulsory, attempt_limit
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);
  `);
  insertSection.run('sec-01', 'asg-interactive-01', 'Section A: Conceptual & Objective Core', 'Attempt all questions in this section.', 1, 20, 1, null);
  insertSection.run('sec-02', 'asg-interactive-01', 'Section B: Analytical Design & Code Synthesis', 'Complete both the architectural analysis and IAM JSON policy specification.', 2, 30, 1, null);

  // Seed Questions
  const insertQuestion = db.prepare(`
    INSERT INTO assignment_questions (
      id, section_id, assignment_id, question_order, question_type, question_text, instructions,
      marks, negative_marks, difficulty, topic_tags, learning_outcomes, options, answer_key,
      marking_rubric, source_citation, code_config
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
  `);

  // Q1: Single MCQ
  insertQuestion.run(
    'q-01',
    'sec-01',
    'asg-interactive-01',
    1,
    'mcq_single',
    'Which AWS service is specifically designed for low-latency distribution of static and dynamic web content to global viewers via edge locations?',
    'Select the single most accurate option.',
    4,
    0,
    'easy',
    JSON.stringify(['networking', 'cdn']),
    JSON.stringify(['Understand CloudFront global infrastructure']),
    JSON.stringify([
      { id: 'opt-a', text: 'Amazon CloudFront' },
      { id: 'opt-b', text: 'AWS Direct Connect' },
      { id: 'opt-c', text: 'Amazon Route 53' },
      { id: 'opt-d', text: 'AWS Transit Gateway' }
    ]),
    JSON.stringify({ correctOptionId: 'opt-a' }),
    'Full marks for selecting Amazon CloudFront (opt-a).',
    JSON.stringify({ document_id: 'ref-01', filename: 'Lecture_04_AWS_VPC_and_IAM.pdf', page_number: 3, context: 'Edge distribution section' }),
    null
  );

  // Q2: Multiple Correct MCQ
  insertQuestion.run(
    'q-02',
    'sec-01',
    'asg-interactive-01',
    2,
    'mcq_multiple',
    'Select ALL statements that accurately characterize AWS Security Groups:',
    'Choose all correct answers. Partial marking is enabled.',
    4,
    0,
    'medium',
    JSON.stringify(['security', 'vpc']),
    JSON.stringify(['Differentiate stateful Security Groups from stateless NACLs']),
    JSON.stringify([
      { id: 'opt-a', text: 'Security groups are stateful: return traffic is automatically allowed regardless of outbound rules.' },
      { id: 'opt-b', text: 'Security groups operate at the subnet boundary level.' },
      { id: 'opt-c', text: 'By default, newly created custom security groups deny all inbound traffic.' },
      { id: 'opt-d', text: 'Security groups support explicit DENY rules in addition to ALLOW rules.' }
    ]),
    JSON.stringify({ correctOptionIds: ['opt-a', 'opt-c'] }),
    'Award full marks if both opt-a and opt-c are chosen. Deduct 2 marks if incorrect options selected.',
    JSON.stringify({ document_id: 'ref-01', filename: 'Lecture_04_AWS_VPC_and_IAM.pdf', page_number: 5, context: 'Security Group Stateful Rules' }),
    null
  );

  // Q3: True / False
  insertQuestion.run(
    'q-03',
    'sec-01',
    'asg-interactive-01',
    3,
    'true_false',
    'In Amazon VPC, Network Access Control Lists (NACLs) are stateless and evaluate numerical rule order sequentially from lowest to highest.',
    'Select True or False.',
    4,
    0,
    'easy',
    JSON.stringify(['vpc', 'nacls']),
    JSON.stringify(['Evaluate NACL rule processing mechanics']),
    JSON.stringify([
      { id: 'true', text: 'True' },
      { id: 'false', text: 'False' }
    ]),
    JSON.stringify({ correctOptionId: 'true' }),
    'Full marks for True.',
    JSON.stringify({ document_id: 'ref-01', filename: 'Lecture_04_AWS_VPC_and_IAM.pdf', page_number: 6, context: 'NACL stateless ordering' }),
    null
  );

  // Q4: Fill in the Blank
  insertQuestion.run(
    'q-04',
    'sec-01',
    'asg-interactive-01',
    4,
    'fill_blank',
    'In an AWS IAM JSON policy statement, the _______ element specifies the circumstances or constraints under which the policy grants or denies permission.',
    'Provide the exact name of the policy block element.',
    4,
    0,
    'medium',
    JSON.stringify(['iam', 'policy']),
    JSON.stringify(['Identify IAM JSON grammar structure']),
    null,
    JSON.stringify({ acceptedAnswers: ['Condition', 'Condition block', 'condition'] }),
    'Full marks for Condition or condition.',
    JSON.stringify({ document_id: 'ref-01', filename: 'Lecture_04_AWS_VPC_and_IAM.pdf', page_number: 8, context: 'IAM Policy grammar' }),
    null
  );

  // Q5: Match the Following
  insertQuestion.run(
    'q-05',
    'sec-01',
    'asg-interactive-01',
    5,
    'match_following',
    'Match each AWS storage service with its primary storage paradigm:',
    'Pair each item on the left with the correct storage architecture on the right.',
    4,
    0,
    'medium',
    JSON.stringify(['storage', 'aws']),
    JSON.stringify(['Match storage services to application requirements']),
    JSON.stringify({
      pairs: [
        { id: 'm-1', left: 'Amazon S3', right: 'Object Storage' },
        { id: 'm-2', left: 'Amazon EBS', right: 'Block Storage' },
        { id: 'm-3', left: 'Amazon EFS', right: 'Shared Network File System' },
        { id: 'm-4', left: 'AWS Snowball', right: 'Petabyte-scale Physical Data Transport' }
      ]
    }),
    JSON.stringify({
      pairs: {
        'm-1': 'Object Storage',
        'm-2': 'Block Storage',
        'm-3': 'Shared Network File System',
        'm-4': 'Petabyte-scale Physical Data Transport'
      }
    }),
    '1 mark per correct pair.',
    JSON.stringify({ document_id: 'ref-01', filename: 'Lecture_04_AWS_VPC_and_IAM.pdf', page_number: 11, context: 'Storage Paradigms' }),
    null
  );

  // Q6: Short Answer
  insertQuestion.run(
    'q-06',
    'sec-02',
    'asg-interactive-01',
    1,
    'short_answer',
    'Explain the principle of least privilege within AWS IAM and outline two distinct security risks associated with utilizing the AWS root user account for routine daily operations.',
    'Write a concise response in 3 to 5 sentences.',
    10,
    0,
    'medium',
    JSON.stringify(['iam', 'security']),
    JSON.stringify(['Articulate least privilege and root user containment']),
    null,
    JSON.stringify({
      keyPoints: [
        'Grant only minimum necessary permissions required for the specific task.',
        'Root account possesses unrestricted administrative privileges across all resources and billing.',
        'Root credentials cannot be restricted by IAM policies or Service Control Policies (SCPs).',
        'Loss or compromise of root credentials leads to total account takeover.'
      ]
    }),
    'Award 5 marks for clear definition of least privilege. Award 2.5 marks each for two valid risks of using root account.',
    JSON.stringify({ document_id: 'ref-01', filename: 'Lecture_04_AWS_VPC_and_IAM.pdf', page_number: 14, context: 'Root account hardening' }),
    null
  );

  // Q7: Code / JSON Policy Editor
  insertQuestion.run(
    'q-07',
    'sec-02',
    'asg-interactive-01',
    2,
    'code_editor',
    'Construct an authoritative AWS IAM Policy statement in JSON format that grants read-only permission (s3:GetObject and s3:ListBucket) to the bucket named "ccp-production-assets" and all contained objects.',
    'Ensure proper JSON syntax with Statement array, Effect, Action, and Resource ARNs.',
    20,
    0,
    'hard',
    JSON.stringify(['iam', 'json', 's3']),
    JSON.stringify(['Synthesize compliant AWS IAM JSON policy documents']),
    null,
    JSON.stringify({
      sampleAnswer: '{\n  "Version": "2012-10-17",\n  "Statement": [\n    {\n      "Effect": "Allow",\n      "Action": ["s3:GetObject", "s3:ListBucket"],\n      "Resource": [\n        "arn:aws:s3:::ccp-production-assets",\n        "arn:aws:s3:::ccp-production-assets/*"\n      ]\n    }\n  ]\n}'
    }),
    'Award 5 marks for valid JSON and Version; 5 marks for Effect: Allow; 5 marks for correct Actions; 5 marks for proper bucket and object ARN delineation.',
    JSON.stringify({ document_id: 'ref-01', filename: 'Lecture_04_AWS_VPC_and_IAM.pdf', page_number: 16, context: 'IAM S3 Resource ARNs' }),
    JSON.stringify({
      language: 'json',
      starter_code: '{\n  "Version": "2012-10-17",\n  "Statement": [\n    {\n      "Effect": "Allow",\n      "Action": [],\n      "Resource": []\n    }\n  ]\n}'
    })
  );

  // Seed Reference Material
  const insertRef = db.prepare(`
    INSERT INTO reference_materials (
      id, teacher_id, course_id, title, filename, file_path, file_size_bytes, file_type,
      sha256_hash, extracted_text, concept_summary, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
  `);
  insertRef.run(
    'ref-01',
    teacherId,
    c1Id,
    'AWS Cloud Architecture & Security Best Practices (Lecture Notes)',
    'Lecture_04_AWS_VPC_and_IAM.pdf',
    'reference/Lecture_04_AWS_VPC_and_IAM.pdf',
    524288,
    'application/pdf',
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    'Amazon Virtual Private Cloud (Amazon VPC) lets you provision a logically isolated section of the AWS Cloud where you can launch AWS resources in a virtual network that you define. You have complete control over your virtual networking environment, including selection of your own IP address range, creation of subnets, and configuration of route tables and network gateways. Security groups act as a virtual firewall for your EC2 instances to control incoming and outgoing traffic. Inbound rules control incoming traffic, and outbound rules control outgoing traffic. Security groups are stateful: if you send a request from your instance, the response traffic for that request is allowed to flow in regardless of inbound security group rules. Network ACLs are stateless, meaning responses to allowed inbound traffic are subject to outbound rules. AWS Identity and Access Management (IAM) is a web service that helps you securely control access to AWS resources. With IAM, you manage who is authenticated (signed in) and authorized (has permissions) to use resources. Apply the principle of least privilege: grant only the permissions required to perform a task.',
    'VPC Architecture, Subnets, Routing Tables, Internet Gateways, NAT Gateways, Stateful Security Groups vs Stateless Network ACLs, IAM Policies, Principle of Least Privilege.',
    'indexed'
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

  transaction<T>(fn: (db: DatabaseSync) => T): T {
    const db = getSqliteDb();
    db.exec('BEGIN IMMEDIATE;');
    try {
      const res = fn(db);
      db.exec('COMMIT;');
      return res;
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  },
};
