/**
 * CloudClass Mock Database Client for Unit/Integration Testing
 * Simulates PostgreSQL relational store and constraints in-memory
 */

import { DatabaseClient, QueryResult } from './db.js';
import { User, Course, Enrollment, Assignment, Submission, SubmissionVersion, Evaluation, AuditLog, StudentResultItem } from './types.js';

export class MockDatabaseClient implements DatabaseClient {
  public users: Map<string, User> = new Map();
  public courses: Map<string, Course> = new Map();
  public enrollments: Array<Enrollment> = [];
  public assignments: Map<string, Assignment> = new Map();
  public submissions: Map<string, Submission> = new Map();
  public submissionVersions: Array<SubmissionVersion> = [];
  public evaluations: Map<string, Evaluation> = new Map();
  public auditLogs: Array<AuditLog> = [];

  constructor() {
    this.seed();
  }

  public seed(): void {
    this.users.clear();
    this.courses.clear();
    this.enrollments = [];
    this.assignments.clear();
    this.submissions.clear();
    this.submissionVersions = [];
    this.evaluations.clear();
    this.auditLogs = [];

    // Seed users
    const admin: User = {
      id: 'a0000000-0000-0000-0000-000000000001',
      cognito_sub: 'sub-admin-1000',
      email: 'admin@cloudclass.edu',
      full_name: 'System Administrator',
      role: 'admin',
      is_active: true,
      created_at: new Date().toISOString(),
    };
    const teacher1: User = {
      id: 'b0000000-0000-0000-0000-000000000001',
      cognito_sub: 'sub-teacher-1001',
      email: 'pratham@cloudclass.edu',
      full_name: 'Prof. Pratham Goyal',
      role: 'teacher',
      is_active: true,
      created_at: new Date().toISOString(),
    };
    const teacher2: User = {
      id: 'b0000000-0000-0000-0000-000000000002',
      cognito_sub: 'sub-teacher-1002',
      email: 'other.teacher@cloudclass.edu',
      full_name: 'Prof. Other Instructor',
      role: 'teacher',
      is_active: true,
      created_at: new Date().toISOString(),
    };
    const student1: User = {
      id: 'c0000000-0000-0000-0000-000000000001',
      cognito_sub: 'sub-student-1001',
      email: 'vasundhara@cloudclass.edu',
      full_name: 'Vasundhara Dixit',
      role: 'student',
      is_active: true,
      created_at: new Date().toISOString(),
    };
    const student2: User = {
      id: 'c0000000-0000-0000-0000-000000000002',
      cognito_sub: 'sub-student-1002',
      email: 'aarav@cloudclass.edu',
      full_name: 'Aarav Sharma',
      role: 'student',
      is_active: true,
      created_at: new Date().toISOString(),
    };

    this.users.set(admin.id, admin);
    this.users.set(teacher1.id, teacher1);
    this.users.set(teacher2.id, teacher2);
    this.users.set(student1.id, student1);
    this.users.set(student2.id, student2);

    // Seed courses
    const course1: Course = {
      id: 'd0000000-0000-0000-0000-000000000001',
      code: 'CCP-401',
      title: 'Cloud Computing Practitioner',
      teacher_id: teacher1.id,
      created_at: new Date().toISOString(),
    };
    const course2: Course = {
      id: 'd0000000-0000-0000-0000-000000000002',
      code: 'SEC-302',
      title: 'Cloud Security & IAM Governance',
      teacher_id: teacher1.id,
      created_at: new Date().toISOString(),
    };

    this.courses.set(course1.id, course1);
    this.courses.set(course2.id, course2);

    // Seed enrollments
    this.enrollments.push(
      { course_id: course1.id, student_id: student1.id, created_at: new Date().toISOString() },
      { course_id: course1.id, student_id: student2.id, created_at: new Date().toISOString() },
      { course_id: course2.id, student_id: student1.id, created_at: new Date().toISOString() }
    );
  }

  async query<T = unknown>(
    text: string,
    params: unknown[] = []
  ): Promise<QueryResult<T>> {
    const normalized = text.trim().toLowerCase();

    // 1. SELECT user by cognito_sub
    if (normalized.includes('from users') && normalized.includes('cognito_sub = $1')) {
      const sub = params[0] as string;
      const user = Array.from(this.users.values()).find((u) => u.cognito_sub === sub);
      return { rows: (user ? [user] : []) as unknown as T[], rowCount: user ? 1 : 0 };
    }

    // 2. SELECT user by id
    if (normalized.includes('from users') && normalized.includes('id = $1')) {
      const id = params[0] as string;
      const user = this.users.get(id);
      return { rows: (user ? [user] : []) as unknown as T[], rowCount: user ? 1 : 0 };
    }

    // 3. SELECT all users
    if (normalized.includes('from users') && !normalized.includes('where')) {
      const allUsers = Array.from(this.users.values());
      return { rows: allUsers as unknown as T[], rowCount: allUsers.length };
    }

    // 4. INSERT into users
    if (normalized.startsWith('insert into users')) {
      const id = (params[0] as string) || crypto.randomUUID();
      const user: User = {
        id,
        cognito_sub: params[1] as string,
        email: params[2] as string,
        full_name: params[3] as string,
        role: params[4] as User['role'],
        is_active: params[5] !== undefined ? Boolean(params[5]) : true,
        created_at: new Date().toISOString(),
      };
      this.users.set(user.id, user);
      return { rows: [user] as unknown as T[], rowCount: 1 };
    }

    // 5. UPDATE users
    if (normalized.startsWith('update users')) {
      const id = params[params.length - 1] as string;
      const user = this.users.get(id);
      if (user) {
        if (params[0] !== undefined) user.role = params[0] as User['role'];
        if (params[1] !== undefined) user.is_active = Boolean(params[1]);
        return { rows: [user] as unknown as T[], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }

    // 6. SELECT courses
    if (normalized.includes('from courses') && normalized.includes('teacher_id = $1')) {
      const teacherId = params[0] as string;
      const courses = Array.from(this.courses.values()).filter((c) => c.teacher_id === teacherId);
      return { rows: courses as unknown as T[], rowCount: courses.length };
    }

    if (normalized.includes('from courses') && normalized.includes('join enrollments')) {
      const studentId = params[0] as string;
      const enrolledCourseIds = this.enrollments
        .filter((e) => e.student_id === studentId)
        .map((e) => e.course_id);
      const courses = Array.from(this.courses.values()).filter((c) =>
        enrolledCourseIds.includes(c.id)
      );
      return { rows: courses as unknown as T[], rowCount: courses.length };
    }

    if (normalized.includes('from courses') && normalized.includes('id = $1')) {
      const id = params[0] as string;
      const course = this.courses.get(id);
      return { rows: (course ? [course] : []) as unknown as T[], rowCount: course ? 1 : 0 };
    }

    if (normalized.includes('from courses') && !normalized.includes('where')) {
      const courses = Array.from(this.courses.values());
      return { rows: courses as unknown as T[], rowCount: courses.length };
    }

    // 7. INSERT into courses
    if (normalized.startsWith('insert into courses')) {
      const course: Course = {
        id: (params[0] as string) || crypto.randomUUID(),
        code: params[1] as string,
        title: params[2] as string,
        teacher_id: params[3] as string,
        created_at: new Date().toISOString(),
      };
      this.courses.set(course.id, course);
      return { rows: [course] as unknown as T[], rowCount: 1 };
    }

    // 8. Enrollments check
    if (normalized.includes('from enrollments') && normalized.includes('course_id = $1 and student_id = $2')) {
      const courseId = params[0] as string;
      const studentId = params[1] as string;
      const enrollment = this.enrollments.find(
        (e) => e.course_id === courseId && e.student_id === studentId
      );
      return { rows: (enrollment ? [enrollment] : []) as unknown as T[], rowCount: enrollment ? 1 : 0 };
    }

    // 9. INSERT into enrollments
    if (normalized.startsWith('insert into enrollments')) {
      const enrollment: Enrollment = {
        course_id: params[0] as string,
        student_id: params[1] as string,
        created_at: new Date().toISOString(),
      };
      this.enrollments.push(enrollment);
      return { rows: [enrollment] as unknown as T[], rowCount: 1 };
    }

    // 10. Assignments
    if (normalized.startsWith('insert into assignments')) {
      const asg: Assignment = {
        id: (params[0] as string) || crypto.randomUUID(),
        course_id: params[1] as string,
        title: params[2] as string,
        description: (params[3] as string) || null,
        deadline_at: params[4] as string,
        max_marks: Number(params[5]),
        late_policy: params[6] as Assignment['late_policy'],
        allowed_types: params[7] as string[],
        max_size_bytes: Number(params[8]),
        status: (params[9] as Assignment['status']) || 'draft',
        published_at: params[10] ? (params[10] as string) : null,
        created_by: params[11] as string,
        created_at: new Date().toISOString(),
      };
      this.assignments.set(asg.id, asg);
      return { rows: [asg] as unknown as T[], rowCount: 1 };
    }

    if (normalized.includes('from assignments') && normalized.includes('where course_id = $1')) {
      const courseId = params[0] as string;
      let asgs = Array.from(this.assignments.values()).filter((a) => a.course_id === courseId);
      if (normalized.includes("status = 'published'")) {
        asgs = asgs.filter((a) => a.status === 'published');
      }
      return { rows: asgs as unknown as T[], rowCount: asgs.length };
    }

    if (
      normalized.includes('from assignments') &&
      !normalized.includes('join enrollments') &&
      (normalized.includes('where id = $1') || normalized.includes('where a.id = $1'))
    ) {
      const id = params[0] as string;
      const asg = this.assignments.get(id);
      if (asg) {
        const course = this.courses.get(asg.course_id);
        const row = {
          ...asg,
          teacher_id: course?.teacher_id,
        };
        return { rows: [row] as unknown as T[], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }

    if (normalized.startsWith('update assignments')) {
      const id = params[params.length - 1] as string;
      const asg = this.assignments.get(id);
      if (asg) {
        if (normalized.includes("status = 'published'")) {
          asg.status = 'published';
          asg.published_at = new Date().toISOString();
        } else if (normalized.includes('status = $1')) {
          asg.status = params[0] as Assignment['status'];
          if (asg.status === 'published') {
            asg.published_at = new Date().toISOString();
          }
        }
        return { rows: [asg] as unknown as T[], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }

    // 11. Submissions & Versions
    if (normalized.startsWith('insert into submissions')) {
      const id = (params[0] as string) || crypto.randomUUID();
      const assignmentId = params[1] as string;
      const studentId = params[2] as string;
      const latestVersion = Number(params[3]);
      const isLate = Boolean(params[4]);

      // Check if exists
      const existing = Array.from(this.submissions.values()).find(
        (s) => s.assignment_id === assignmentId && s.student_id === studentId
      );

      const sub: Submission = existing
        ? { ...existing, latest_version: latestVersion, is_late: isLate }
        : {
            id,
            assignment_id: assignmentId,
            student_id: studentId,
            latest_version: latestVersion,
            is_late: isLate,
            created_at: new Date().toISOString(),
          };

      this.submissions.set(sub.id, sub);
      return { rows: [sub] as unknown as T[], rowCount: 1 };
    }

    if (normalized.includes('from submissions') && normalized.includes('where assignment_id = $1 and student_id = $2')) {
      const asgId = params[0] as string;
      const studentId = params[1] as string;
      const sub = Array.from(this.submissions.values()).find(
        (s) => s.assignment_id === asgId && s.student_id === studentId
      );
      return { rows: (sub ? [sub] : []) as unknown as T[], rowCount: sub ? 1 : 0 };
    }

    if (normalized.includes('from submissions') && normalized.includes('where s.id = $1')) {
      const id = params[0] as string;
      const sub = this.submissions.get(id);
      if (sub) {
        const asg = this.assignments.get(sub.assignment_id);
        const course = asg ? this.courses.get(asg.course_id) : undefined;
        const row = {
          ...sub,
          course_id: asg?.course_id,
          max_marks: asg?.max_marks,
          teacher_id: course?.teacher_id,
        };
        return { rows: [row] as unknown as T[], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }

    if (normalized.includes('from submissions') && normalized.includes('where s.assignment_id = $1')) {
      const asgId = params[0] as string;
      const subs = Array.from(this.submissions.values())
        .filter((s) => s.assignment_id === asgId)
        .map((s) => {
          const user = this.users.get(s.student_id);
          return {
            ...s,
            student_name: user?.full_name,
            student_email: user?.email,
          };
        });
      return { rows: subs as unknown as T[], rowCount: subs.length };
    }

    if (normalized.startsWith('insert into submission_versions')) {
      const versionObj: SubmissionVersion = {
        id: (params[0] as string) || crypto.randomUUID(),
        submission_id: params[1] as string,
        version: Number(params[2]),
        s3_key: params[3] as string,
        original_filename: params[4] as string,
        content_type: params[5] as string,
        size_bytes: Number(params[6]),
        submitted_at: new Date().toISOString(),
      };
      this.submissionVersions.push(versionObj);
      return { rows: [versionObj] as unknown as T[], rowCount: 1 };
    }

    if (normalized.includes('from submission_versions') && normalized.includes('where submission_id = $1 and version = $2')) {
      const subId = params[0] as string;
      const ver = Number(params[1]);
      const versionObj = this.submissionVersions.find(
        (v) => v.submission_id === subId && v.version === ver
      );
      return { rows: (versionObj ? [versionObj] : []) as unknown as T[], rowCount: versionObj ? 1 : 0 };
    }

    if (normalized.includes('from submission_versions') && normalized.includes('where submission_id = $1')) {
      const subId = params[0] as string;
      const versions = this.submissionVersions
        .filter((v) => v.submission_id === subId)
        .sort((a, b) => b.version - a.version);
      return { rows: versions as unknown as T[], rowCount: versions.length };
    }

    // 11. Evaluations
    if (normalized.startsWith('insert into evaluations')) {
      const subId = params[0] as string;
      const marks = Number(params[1]);
      const feedback = (params[2] as string) || null;
      const gradedBy = params[3] as string;
      const publishedAt = (params[4] as string) || null;
      const existing = this.evaluations.get(subId);
      const evalObj: Evaluation = {
        id: existing ? existing.id : crypto.randomUUID(),
        submission_id: subId,
        marks,
        feedback,
        graded_by: gradedBy,
        published_at: publishedAt || (existing ? existing.published_at : null),
        updated_at: new Date().toISOString(),
      };
      this.evaluations.set(subId, evalObj);
      return { rows: [evalObj] as unknown as T[], rowCount: 1 };
    }

    if (normalized.startsWith('update evaluations') && normalized.includes('published_at')) {
      const publishedAt = (params[0] as string) || new Date().toISOString();
      const updated: Evaluation[] = [];
      if (normalized.includes('where submission_id = any') || normalized.includes('where submission_id in ($2)')) {
        const subIds = (Array.isArray(params[1]) ? params[1] : [params[1]]) as string[];
        for (const subId of subIds) {
          const ev = this.evaluations.get(subId);
          if (ev && !ev.published_at) {
            ev.published_at = publishedAt;
            ev.updated_at = new Date().toISOString();
            updated.push(ev);
          }
        }
      } else {
        // All evaluations for assignment
        const asgId = (params[1] || params[0]) as string;
        const subIds = Array.from(this.submissions.values())
          .filter((s) => s.assignment_id === asgId)
          .map((s) => s.id);
        for (const subId of subIds) {
          const ev = this.evaluations.get(subId);
          if (ev && !ev.published_at) {
            ev.published_at = publishedAt;
            ev.updated_at = new Date().toISOString();
            updated.push(ev);
          }
        }
      }
      return { rows: updated as unknown as T[], rowCount: updated.length };
    }

    if (normalized.includes('from evaluations') && normalized.includes('where submission_id = $1')) {
      const subId = params[0] as string;
      const evalObj = this.evaluations.get(subId);
      if (evalObj) {
        const grader = this.users.get(evalObj.graded_by);
        const row = { ...evalObj, grader_name: grader?.full_name };
        return { rows: [row] as unknown as T[], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }

    // 12. Student Results Query (joining assignments, courses, enrollments, submissions, evaluations)
    if (normalized.includes('from assignments a') && normalized.includes('join enrollments en')) {
      const studentId = params[0] as string;
      const enrolledCourseIds = this.enrollments
        .filter((e) => e.student_id === studentId)
        .map((e) => e.course_id);

      let assignments = Array.from(this.assignments.values()).filter(
        (a) => enrolledCourseIds.includes(a.course_id) && a.status === 'published'
      );
      if (params[1]) {
        const courseIdFilter = params[1] as string;
        assignments = assignments.filter((a) => a.course_id === courseIdFilter);
      }

      const results: StudentResultItem[] = assignments.map((a) => {
        const course = this.courses.get(a.course_id);
        const sub = Array.from(this.submissions.values()).find(
          (s) => s.assignment_id === a.id && s.student_id === studentId
        );
        const ev = sub ? this.evaluations.get(sub.id) : undefined;
        const isPublished = ev && ev.published_at !== null && ev.published_at !== undefined;
        const grader = isPublished && ev ? this.users.get(ev.graded_by) : undefined;

        return {
          assignment_id: a.id,
          assignment_title: a.title,
          max_marks: a.max_marks,
          deadline_at: a.deadline_at,
          course_id: course?.id || a.course_id,
          course_code: course?.code || '',
          course_title: course?.title || '',
          submission_id: sub ? sub.id : null,
          latest_version: sub ? sub.latest_version : null,
          is_late: sub ? sub.is_late : null,
          submitted_at: sub ? sub.created_at : null,
          marks: isPublished && ev ? ev.marks : null,
          feedback: isPublished && ev ? ev.feedback : null,
          published_at: isPublished && ev ? ev.published_at : null,
          grader_name: grader ? grader.full_name : null,
        };
      });

      return { rows: results as unknown as T[], rowCount: results.length };
    }

    // 11. Audit logs
    if (normalized.startsWith('insert into audit_logs')) {
      const audit: AuditLog = {
        id: this.auditLogs.length + 1,
        actor_id: (params[0] as string) || null,
        action: params[1] as string,
        target_type: params[2] as string,
        target_id: params[3] as string,
        details: (params[4] as Record<string, unknown>) || null,
        created_at: new Date().toISOString(),
      };
      this.auditLogs.unshift(audit);
      return { rows: [audit] as unknown as T[], rowCount: 1 };
    }

    if (normalized.includes('from audit_logs')) {
      return { rows: this.auditLogs as unknown as T[], rowCount: this.auditLogs.length };
    }

    return { rows: [], rowCount: 0 };
  }
}
