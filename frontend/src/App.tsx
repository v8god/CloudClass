import React, { useState } from 'react';
import { AppShell, ActiveRole } from './components/layout/AppShell.js';
import { StudentDashboard } from './pages/StudentDashboard.js';
import { AssignmentDetail } from './pages/AssignmentDetail.js';
import { StudentResults } from './pages/StudentResults.js';
import { TeacherDashboard } from './pages/TeacherDashboard.js';
import { TeacherReview } from './pages/TeacherReview.js';
import { AdminPanel } from './pages/AdminPanel.js';
import { SignIn } from './pages/SignIn.js';
import { authService, AuthUser, DEMO_CREDENTIALS } from './lib/auth.js';
import {
  INITIAL_ASSIGNMENTS,
  INITIAL_SUBMISSIONS,
  INITIAL_AUDIT_LOGS,
  MockAssignment,
  MockSubmission,
  MockAuditEntry,
} from './lib/mockData.js';

export const App: React.FC = () => {
  // Authentication State (Cognito session simulation per Architecture.md §4.2)
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(
    authService.getCurrentUser() || DEMO_CREDENTIALS['vasundhara@cloudclass.edu']!
  );
  const [activeRole, setActiveRole] = useState<ActiveRole>(currentUser?.role || 'student');
  const [currentPath, setCurrentPath] = useState<string>('/student');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>('asg-01');

  // Application Data State
  const [assignments, setAssignments] = useState<MockAssignment[]>(INITIAL_ASSIGNMENTS);
  const [submissions, setSubmissions] = useState<MockSubmission[]>(INITIAL_SUBMISSIONS);
  const [auditLogs, setAuditLogs] = useState<MockAuditEntry[]>(INITIAL_AUDIT_LOGS);

  const addAuditLog = (action: string, target: string, actorRole = activeRole) => {
    const actorName =
      actorRole === 'student'
        ? `${currentUser?.fullName || 'Student'} (student)`
        : actorRole === 'teacher'
        ? 'Prof. Pratham Goyal (teacher)'
        : 'System Admin';

    const newEntry: MockAuditEntry = {
      id: Date.now(),
      action,
      actor: actorName,
      target,
      timestamp: new Date().toISOString(),
    };
    setAuditLogs((prev) => [newEntry, ...prev]);
  };

  const handleRoleChange = (newRole: ActiveRole) => {
    setActiveRole(newRole);
    // Sync current user with role preset for consistent session
    const roleEmails: Record<ActiveRole, string> = {
      student: 'vasundhara@cloudclass.edu',
      teacher: 'pratham@cloudclass.edu',
      admin: 'admin@cloudclass.edu',
    };
    const userForRole = DEMO_CREDENTIALS[roleEmails[newRole]];
    if (userForRole) setCurrentUser(userForRole);
    setCurrentPath(`/${newRole}`);
  };

  const handleNavigate = (path: string) => {
    setCurrentPath(path);
  };

  const handleSignInSuccess = (user: AuthUser) => {
    setCurrentUser(user);
    setActiveRole(user.role);
    setCurrentPath(`/${user.role}`);
    addAuditLog('USER_AUTHENTICATED', `User ${user.email} signed in via Cognito`, user.role);
  };

  const handleSignOut = async () => {
    if (currentUser) {
      addAuditLog('USER_SIGNED_OUT', `User ${currentUser.email} ended session`, currentUser.role);
    }
    await authService.signOut();
    setCurrentUser(null);
    setCurrentPath('/signin');
  };

  const handleOpenAssignment = (assignmentId: string) => {
    setSelectedAssignmentId(assignmentId);
    setCurrentPath(`/student/assignments/${assignmentId}`);
  };

  const handleOpenReview = (assignmentId: string) => {
    setSelectedAssignmentId(assignmentId);
    setCurrentPath('/teacher/review');
  };

  // Student file submit handler (verifies rules, generates receipt & audit log)
  const handleSubmitWork = async (file: File): Promise<MockSubmission> => {
    const assignment = assignments.find((a) => a.id === selectedAssignmentId);
    if (!assignment) throw new Error('Assignment not found');

    const isLate = new Date(assignment.deadlineAt).getTime() < Date.now();
    if (isLate && assignment.latePolicy === 'block') {
      throw new Error('Late submissions are blocked for this assignment.');
    }

    const studentId = currentUser?.id || 'c0000000-0000-0000-0000-000000000001';
    const studentName = currentUser?.fullName || 'Vasundhara Dixit';

    const existingSub = submissions.find(
      (s) => s.assignmentId === assignment.id && s.studentId === studentId
    );
    const newVersion = existingSub ? existingSub.latestVersion + 1 : 1;
    const submissionId = existingSub ? existingSub.id : 'sub-' + Math.random().toString(36).substring(2, 8);
    const s3Key = `submissions/${assignment.courseCode.toLowerCase()}/${assignment.id}/${studentId}/${submissionId}/v${newVersion}/${file.name}`;

    const newSub: MockSubmission = {
      id: submissionId,
      assignmentId: assignment.id,
      studentId,
      studentName,
      latestVersion: newVersion,
      isLate,
      filename: file.name,
      sizeBytes: file.size,
      submittedAt: new Date().toISOString(),
      s3Key,
      status: isLate ? 'late' : 'submitted',
    };

    setSubmissions((prev) => [
      newSub,
      ...prev.filter((s) => !(s.assignmentId === assignment.id && s.studentId === studentId)),
    ]);

    addAuditLog(
      'SUBMISSION_FINALIZED',
      `Assignment ${assignment.courseCode} (${assignment.title}) v${newVersion}`,
      'student'
    );

    return newSub;
  };

  // Teacher grading save handler
  const handleSaveEvaluation = (
    submissionId: string,
    marks: number,
    feedback: string,
    publishNow: boolean
  ) => {
    setSubmissions((prev) =>
      prev.map((sub) => {
        if (sub.id !== submissionId) return sub;
        return {
          ...sub,
          evaluation: {
            marks,
            feedback,
            gradedBy: currentUser?.fullName || 'Prof. Pratham Goyal',
            publishedAt: publishNow ? new Date().toISOString() : null,
          },
        };
      })
    );

    const targetSub = submissions.find((s) => s.id === submissionId);
    addAuditLog(
      publishNow ? 'GRADE_PUBLISHED' : 'GRADE_DRAFT_SAVED',
      `Submission ${submissionId} (${targetSub?.studentName || 'Student'}) - ${marks} marks`,
      'teacher'
    );
  };

  // Teacher bulk publish grades handler
  const handlePublishAllGrades = (assignmentId: string) => {
    setSubmissions((prev) =>
      prev.map((sub) => {
        if (sub.assignmentId !== assignmentId || !sub.evaluation) return sub;
        return {
          ...sub,
          evaluation: {
            ...sub.evaluation,
            publishedAt: sub.evaluation.publishedAt || new Date().toISOString(),
          },
        };
      })
    );

    const assignment = assignments.find((a) => a.id === assignmentId);
    addAuditLog(
      'GRADES_BULK_PUBLISHED',
      `All pending draft grades published for assignment ${assignment?.title}`,
      'teacher'
    );
  };

  // Teacher create assignment handler
  const handleCreateAssignment = (newAssignmentData: Omit<MockAssignment, 'id'>) => {
    const newAsg: MockAssignment = {
      ...newAssignmentData,
      id: 'asg-' + (assignments.length + 1).toString().padStart(2, '0'),
    };
    setAssignments((prev) => [newAsg, ...prev]);

    addAuditLog(
      newAsg.status === 'published' ? 'ASSIGNMENT_PUBLISHED' : 'ASSIGNMENT_DRAFTED',
      `Course ${newAsg.courseCode}: ${newAsg.title}`,
      'teacher'
    );
  };

  // Active assignment for detail view
  const currentAssignment =
    assignments.find((a) => a.id === selectedAssignmentId) || assignments[0]!;
  const currentSubmission = submissions.find(
    (s) => s.assignmentId === currentAssignment.id && s.studentId === (currentUser?.id || 'student-01')
  );

  // If unauthenticated or navigating to /signin, display SignIn screen
  if (!currentUser || currentPath === '/signin') {
    return <SignIn onSuccess={handleSignInSuccess} />;
  }

  return (
    <AppShell
      activeRole={activeRole}
      onRoleChange={handleRoleChange}
      currentPath={currentPath}
      onNavigate={handleNavigate}
      userName={currentUser.fullName}
      userEmail={currentUser.email}
      onSignOut={handleSignOut}
    >
      {/* Route matching */}
      {currentPath === '/student' && (
        <StudentDashboard
          assignments={assignments}
          submissions={submissions}
          studentId={currentUser.id}
          onOpenAssignment={handleOpenAssignment}
        />
      )}

      {currentPath.startsWith('/student/assignments/') && (
        <AssignmentDetail
          assignment={currentAssignment}
          submission={currentSubmission}
          onBack={() => setCurrentPath('/student')}
          onSubmitWork={handleSubmitWork}
        />
      )}

      {currentPath === '/student/results' && (
        <StudentResults
          assignments={assignments}
          submissions={submissions}
          studentId={currentUser.id}
        />
      )}

      {currentPath === '/teacher' && (
        <TeacherDashboard
          assignments={assignments}
          submissions={submissions}
          onCreateAssignment={handleCreateAssignment}
          onOpenReview={handleOpenReview}
        />
      )}

      {currentPath === '/teacher/review' && (
        <TeacherReview
          assignmentId={selectedAssignmentId}
          assignments={assignments}
          submissions={submissions}
          onBack={() => setCurrentPath('/teacher')}
          onSaveEvaluation={handleSaveEvaluation}
          onPublishAllGrades={handlePublishAllGrades}
        />
      )}

      {(currentPath === '/admin' || currentPath.startsWith('/admin/')) && (
        <AdminPanel auditLogs={auditLogs} />
      )}
    </AppShell>
  );
};

export default App;
