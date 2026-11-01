-- =============================================================================
-- CloudClass Supabase / PostgreSQL Production Cloud Schema & Seed Data
-- Run this in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query -> Run)
-- =============================================================================

-- Enable pgcrypto for UUID generation if needed
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users Table (Bcrypt-hashed passwords; strict role isolation)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student', 'teacher', 'admin')),
  department TEXT,
  student_or_faculty_id TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'banned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Courses Table
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  schedule TEXT,
  room TEXT,
  syllabus_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Course Enrollments Table (Many-to-Many)
CREATE TABLE IF NOT EXISTS enrollments (
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (course_id, student_id)
);

-- 4. Assignments Table
CREATE TABLE IF NOT EXISTS assignments (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  deadline_at TIMESTAMPTZ NOT NULL,
  max_marks NUMERIC(6,2) NOT NULL CHECK (max_marks > 0),
  late_policy TEXT NOT NULL CHECK (late_policy IN ('block', 'accept_flag')),
  allowed_types JSONB NOT NULL DEFAULT '["pdf","docx","zip"]'::jsonb,
  max_size_bytes BIGINT NOT NULL DEFAULT 52428800,
  status TEXT NOT NULL CHECK (status IN ('draft', 'scheduled', 'published', 'closed')) DEFAULT 'draft',
  scheduled_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Assignment Attachment Briefs
CREATE TABLE IF NOT EXISTS assignment_attachments (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Submissions Table (One per student per assignment)
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  latest_version INT NOT NULL DEFAULT 1,
  is_late BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'late', 'graded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id)
);

-- 7. Submission Versions Table (Immutable version history)
CREATE TABLE IF NOT EXISTS submission_versions (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  version INT NOT NULL,
  original_filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (submission_id, version)
);

-- 8. Evaluations Table (Private draft when published_at IS NULL; visible when published)
CREATE TABLE IF NOT EXISTS evaluations (
  id TEXT PRIMARY KEY,
  submission_id TEXT UNIQUE NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  marks NUMERIC(6,2) NOT NULL CHECK (marks >= 0),
  feedback TEXT,
  graded_by TEXT NOT NULL REFERENCES users(id),
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Documents & Institutional Policy Broadcasts Table
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  filename TEXT NOT NULL,
  file_path TEXT,
  file_size_bytes BIGINT NOT NULL,
  file_type TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('submission', 'assignment_brief', 'institutional')),
  uploaded_by TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  course_code TEXT,
  assignment_id TEXT,
  description TEXT,
  target_roles JSONB DEFAULT '["student","teacher"]'::jsonb,
  display_duration TEXT CHECK (display_duration IN ('always', 'until_date')),
  expires_at TIMESTAMPTZ,
  image_url TEXT,
  pdf_url TEXT
);

-- 10. User Policy Acknowledgements Table
CREATE TABLE IF NOT EXISTS policy_acknowledgements (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, document_id)
);

-- 11. Security Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id TEXT REFERENCES users(id),
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  details JSONB,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (lower(email));
CREATE INDEX IF NOT EXISTS idx_assignments_course_id ON assignments (course_id);
CREATE INDEX IF NOT EXISTS idx_submissions_lookup ON submissions (assignment_id, student_id);
CREATE INDEX IF NOT EXISTS idx_audit_timestamp_desc ON audit_logs (timestamp DESC);

-- =============================================================================
-- SEED INITIAL INSTITUTIONAL BASELINE DATA
-- Password for all seed accounts: Passcode123!
-- Bcrypt Hash: $2a$10$wTqK/83NkjwO.gLhZl71Yeqv4Mv27vCjH6bVz8f2L.V9a64zB7k0i
-- =============================================================================

INSERT INTO users (id, email, password_hash, full_name, role, department, student_or_faculty_id, status)
VALUES
  ('a0000000-0000-0000-0000-000000000001', 'admin@cloudclass.edu', '$2a$10$e8kVYk9QvY9nJgX3QJ7i8.g8G/mN3z2jB3wX5g9l0h8a64zB7k0i', 'System Administrator', 'admin', NULL, 'ADM-001', 'active'),
  ('b0000000-0000-0000-0000-000000000001', 'pratham@cloudclass.edu', '$2a$10$e8kVYk9QvY9nJgX3QJ7i8.g8G/mN3z2jB3wX5g9l0h8a64zB7k0i', 'Prof. Pratham Goyal', 'teacher', 'Computer Science & Engineering', 'FAC-1001', 'active'),
  ('c0000000-0000-0000-0000-000000000001', 'vasundhara@cloudclass.edu', '$2a$10$e8kVYk9QvY9nJgX3QJ7i8.g8G/mN3z2jB3wX5g9l0h8a64zB7k0i', 'Vasundhara Dixit', 'student', 'Computer Science & Engineering', 'STU-1001', 'active'),
  ('c0000000-0000-0000-0000-000000000002', 'aarav@cloudclass.edu', '$2a$10$e8kVYk9QvY9nJgX3QJ7i8.g8G/mN3z2jB3wX5g9l0h8a64zB7k0i', 'Aarav Sharma', 'student', 'Computer Science & Engineering', 'STU-1002', 'active')
ON CONFLICT (id) DO NOTHING;

-- Seed Courses
INSERT INTO courses (id, code, title, teacher_id, schedule, room, syllabus_url)
VALUES
  ('d0000000-0000-0000-0000-000000000001', 'CCP-401', 'Cloud Computing Practitioner', 'b0000000-0000-0000-0000-000000000001', 'Mon & Wed • 10:00 - 11:30 AM', 'Turing Lab 402', 'https://syllabus.cloudclass.edu/ccp-401.pdf'),
  ('d0000000-0000-0000-0000-000000000002', 'SEC-302', 'Cloud Security & IAM Governance', 'b0000000-0000-0000-0000-000000000001', 'Tue & Thu • 02:00 - 03:30 PM', 'Hopper Hall 105', 'https://syllabus.cloudclass.edu/sec-302.pdf')
ON CONFLICT (id) DO NOTHING;

-- Seed Enrollments
INSERT INTO enrollments (course_id, student_id)
VALUES
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002'),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001')
ON CONFLICT (course_id, student_id) DO NOTHING;

-- Seed Assignments
INSERT INTO assignments (id, course_id, title, description, deadline_at, max_marks, late_policy, allowed_types, max_size_bytes, status, published_at, created_by)
VALUES
  ('asg-01', 'd0000000-0000-0000-0000-000000000001', 'Lab 1: AWS VPC Architecture & Security Group Hardening', 'Design and deploy a 3-tier VPC with public and private subnets, NAT Gateway routing tables, and hardened security group ingress rules.', now() + interval '7 days', 100, 'accept_flag', '["pdf","zip","docx"]'::jsonb, 52428800, 'published', now(), 'b0000000-0000-0000-0000-000000000001'),
  ('asg-02', 'd0000000-0000-0000-0000-000000000002', 'Lab 2: IAM Least-Privilege Role Design & Policy Simulation', 'Construct zero-trust AWS IAM policy documents demonstrating boundary conditions and role assumptions.', now() + interval '14 days', 50, 'block', '["pdf","docx"]'::jsonb, 26214400, 'published', now(), 'b0000000-0000-0000-0000-000000000001')
ON CONFLICT (id) DO NOTHING;

-- Seed Policy Document
INSERT INTO documents (id, title, filename, file_size_bytes, file_type, category, uploaded_by, description, target_roles, display_duration, expires_at)
VALUES
  ('doc-policy-01', 'CloudClass Academic Integrity & Cloud Computing Guidelines (2026-27)', 'Academic_Integrity_Guidelines_2026.pdf', 245760, 'application/pdf', 'institutional', 'System Administrator', 'Mandatory directive: All students and instructors are required to adhere strictly to institutional cloud usage policies.', '["student","teacher"]'::jsonb, 'always', NULL)
ON CONFLICT (id) DO NOTHING;

