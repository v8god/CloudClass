-- =============================================================================
-- Migration 002: CloudClass AI Assignment Studio & Assessment Engine Schema
-- Extends native node:sqlite database with canonical assignments, sections,
-- 12-archetype questions, reference materials, student attempts, answers, and bans.
-- =============================================================================

PRAGMA foreign_keys = ON;

-- 1. Reference Materials Library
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

-- 2. Assignment Sections (Multi-Section Structure)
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

-- 3. Assignment Questions (12 Core Archetypes)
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

-- 4. Assessment Attempts (Student Online Interactive Exam Sessions)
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

-- 5. Assessment Answers (Student Answers per Question with Auto & Manual Marks)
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

-- 6. Structured User Bans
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

-- Indexes for High Performance Queries
CREATE INDEX IF NOT EXISTS idx_ref_materials_teacher ON reference_materials(teacher_id);
CREATE INDEX IF NOT EXISTS idx_ref_materials_course ON reference_materials(course_id);
CREATE INDEX IF NOT EXISTS idx_asg_sections ON assignment_sections(assignment_id, section_order);
CREATE INDEX IF NOT EXISTS idx_asg_questions ON assignment_questions(section_id, question_order);
CREATE INDEX IF NOT EXISTS idx_asg_questions_asg ON assignment_questions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_attempts_student ON assessment_attempts(student_id, status);
CREATE INDEX IF NOT EXISTS idx_answers_attempt ON assessment_answers(attempt_id);
CREATE INDEX IF NOT EXISTS idx_user_bans_user ON user_bans(user_id, banned_at DESC);

