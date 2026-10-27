-- =============================================================================
-- Seed Data for CloudClass
-- Reference: PRD.md §4, Architecture.md §6
-- =============================================================================

-- 1. Insert Initial Users (Admin, Teacher, Students)
INSERT INTO users (id, cognito_sub, email, full_name, role, is_active) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'sub-admin-1000', 'admin@cloudclass.edu', 'System Administrator', 'admin', true),
  ('b0000000-0000-0000-0000-000000000001', 'sub-teacher-1001', 'pratham@cloudclass.edu', 'Prof. Pratham Goyal', 'teacher', true),
  ('b0000000-0000-0000-0000-000000000002', 'sub-teacher-1002', 'other.teacher@cloudclass.edu', 'Prof. Other Instructor', 'teacher', true),
  ('c0000000-0000-0000-0000-000000000001', 'sub-student-1001', 'vasundhara@cloudclass.edu', 'Vasundhara Dixit', 'student', true),
  ('c0000000-0000-0000-0000-000000000002', 'sub-student-1002', 'aarav@cloudclass.edu', 'Aarav Sharma', 'student', true)
ON CONFLICT (email) DO NOTHING;

-- 2. Insert Initial Courses
INSERT INTO courses (id, code, title, teacher_id) VALUES
  ('d0000000-0000-0000-0000-000000000001', 'CCP-401', 'Cloud Computing Practitioner', 'b0000000-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000002', 'SEC-302', 'Cloud Security & IAM Governance', 'b0000000-0000-0000-0000-000000000001')
ON CONFLICT (code) DO NOTHING;

-- 3. Insert Initial Enrollments
INSERT INTO enrollments (course_id, student_id) VALUES
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001'), -- Vasundhara in CCP-401
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002'), -- Aarav in CCP-401
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001')  -- Vasundhara in SEC-302
ON CONFLICT (course_id, student_id) DO NOTHING;
