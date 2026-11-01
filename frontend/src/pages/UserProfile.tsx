import React from 'react';
import { AuthUser } from '../lib/auth.js';
import { MockCourse, MockSubmission, MockAssignment } from '../lib/mockData.js';
import { Button } from '../components/ui/Button.js';
import {
  Award,
  CheckCircle,
  Key,
  LogOut,
} from 'lucide-react';
import { clsx } from 'clsx';

interface UserProfileProps {
  user: AuthUser;
  courses: MockCourse[];
  assignments: MockAssignment[];
  submissions: MockSubmission[];
  onSignOut: () => void;
  onNavigateCourses: () => void;
}

export const UserProfile: React.FC<UserProfileProps> = ({
  user,
  courses,
  assignments,
  submissions,
  onSignOut,
  onNavigateCourses,
}) => {
  const isStudent = user.role === 'student';
  const isTeacher = user.role === 'teacher';
  const isAdmin = user.role === 'admin';

  // Stats calculation
  const studentSubmissions = submissions.filter((s) => s.studentId === user.id);
  const gradedSubmissions = studentSubmissions.filter((s) => s.evaluation?.publishedAt);
  const userCourses = courses.filter((c) =>
    isTeacher
      ? c.teacherId === user.id || c.teacherEmail === user.email
      : c.enrolledStudentIds.includes(user.id) || c.enrolledStudentIds.length === 0
  );

  return (
    <div className="space-y-8 max-w-4xl mx-auto animate-seal-card">
      {/* Top Banner Card */}
      <div className="glass-panel p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 bg-lavender/15 rounded-full blur-3xl pointer-events-none -mr-16 -mt-16" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-2xl bg-forest text-cream dark:bg-lavender dark:text-forest flex items-center justify-center text-2xl font-serif font-bold shadow-md">
              {user.fullName.charAt(0)}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-serif font-semibold text-text-primary">
                  {user.fullName}
                </h1>
                <span
                  className={clsx(
                    'px-2.5 py-0.5 rounded-full text-xs font-mono font-bold uppercase border',
                    isAdmin
                      ? 'bg-danger/10 text-danger border-danger/30'
                      : isTeacher
                      ? 'bg-forest/10 text-forest dark:bg-lavender/15 dark:text-lavender border-forest/30'
                      : 'bg-lavender/15 text-signal border-lavender/30'
                  )}
                >
                  {user.role}
                </span>
              </div>

              <p className="text-xs text-text-muted font-mono">
                {user.email}
              </p>
              <p className="text-xs text-text-secondary">
                Department of Computer Science & Cloud Distributed Systems
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<LogOut className="w-4 h-4 text-danger" />}
              onClick={onSignOut}
            >
              Sign Out
            </Button>
          </div>
        </div>
      </div>

      {/* Grid of Profile Details */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Academic Identity Details */}
        <div className="glass-panel p-5 space-y-4 md:col-span-1">
          <h2 className="text-sm font-serif font-semibold text-text-primary flex items-center gap-2 border-b border-border pb-2.5">
            <Key className="w-4 h-4 text-signal" />
            <span>Identity & IAM Token</span>
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <p className="text-text-muted text-[11px]">System UUID</p>
              <p className="font-mono text-text-primary text-[11px] truncate" title={user.id}>
                {user.id}
              </p>
            </div>

            <div>
              <p className="text-text-muted text-[11px]">Cognito Subject (Sub)</p>
              <p className="font-mono text-text-primary text-[11px] truncate" title={user.cognitoSub}>
                {user.cognitoSub}
              </p>
            </div>

            <div>
              <p className="text-text-muted text-[11px]">Account Status</p>
              <span className="inline-flex items-center gap-1 text-success font-medium">
                <CheckCircle className="w-3.5 h-3.5" /> Active (Good Standing)
              </span>
            </div>

            <div>
              <p className="text-text-muted text-[11px]">S3 Presigned URL Privileges</p>
              <span className="inline-flex items-center gap-1 text-forest dark:text-lavender font-mono text-[11px]">
                Origin Access Control (OAC) Verified
              </span>
            </div>
          </div>
        </div>

        {/* Academic Standing & Stats */}
        <div className="glass-panel p-5 space-y-4 md:col-span-2">
          <h2 className="text-sm font-serif font-semibold text-text-primary flex items-center gap-2 border-b border-border pb-2.5">
            <Award className="w-4 h-4 text-signal" />
            <span>Academic Overview & Activity</span>
          </h2>

          {isStudent && (
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-4 rounded-xl bg-surface/70 border border-border">
                <p className="text-2xl font-serif font-bold text-forest dark:text-lavender">
                  {studentSubmissions.length}
                </p>
                <p className="text-xs text-text-muted mt-1">Submitted Files</p>
              </div>

              <div className="p-4 rounded-xl bg-surface/70 border border-border">
                <p className="text-2xl font-serif font-bold text-signal">
                  {gradedSubmissions.length}
                </p>
                <p className="text-xs text-text-muted mt-1">Graded Results</p>
              </div>

              <div className="p-4 rounded-xl bg-surface/70 border border-border">
                <p className="text-2xl font-serif font-bold text-success">
                  {userCourses.length}
                </p>
                <p className="text-xs text-text-muted mt-1">Enrolled Courses</p>
              </div>
            </div>
          )}

          {isTeacher && (
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-4 rounded-xl bg-surface/70 border border-border">
                <p className="text-2xl font-serif font-bold text-forest dark:text-lavender">
                  {assignments.length}
                </p>
                <p className="text-xs text-text-muted mt-1">Assignments Authored</p>
              </div>

              <div className="p-4 rounded-xl bg-surface/70 border border-border">
                <p className="text-2xl font-serif font-bold text-signal">
                  {submissions.length}
                </p>
                <p className="text-xs text-text-muted mt-1">Submissions Received</p>
              </div>

              <div className="p-4 rounded-xl bg-surface/70 border border-border">
                <p className="text-2xl font-serif font-bold text-success">
                  {userCourses.length}
                </p>
                <p className="text-xs text-text-muted mt-1">Instructed Courses</p>
              </div>
            </div>
          )}

          {isAdmin && (
            <div className="p-4 rounded-xl bg-surface/70 border border-border space-y-2 text-xs">
              <p className="font-semibold text-text-primary">System Administrator Governance</p>
              <p className="text-text-secondary">
                Full supervisory privilege over institutional IAM credentials, PostgreSQL relational schemas, private Amazon S3 buckets, and immutable audit logs.
              </p>
            </div>
          )}

          {/* Assigned Courses Roster */}
          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-text-secondary">
                {isTeacher ? 'Instructed Courses' : 'Enrolled Coursework'}
              </span>
              <button
                onClick={onNavigateCourses}
                className="text-signal hover:underline text-xs font-mono font-medium"
              >
                View Details →
              </button>
            </div>

            <div className="space-y-2">
              {userCourses.map((c) => (
                <div
                  key={c.code}
                  className="p-3 rounded-lg bg-surface/60 border border-border flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-forest dark:text-lavender mr-2">
                      {c.code}
                    </span>
                    <span className="font-medium text-text-primary">{c.title}</span>
                  </div>
                  <span className="text-text-muted font-mono">{c.credits} Credits</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
