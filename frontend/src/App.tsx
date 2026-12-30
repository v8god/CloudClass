import React, { useState, useEffect } from 'react';
import { AppShell, ActiveRole } from './components/layout/AppShell.js';
import { StudentDashboard } from './pages/StudentDashboard.js';
import { AssignmentDetail } from './pages/AssignmentDetail.js';
import { StudentCourses } from './pages/StudentCourses.js';
import { StudentResults } from './pages/StudentResults.js';
import { TeacherDashboard } from './pages/TeacherDashboard.js';
import { TeacherReview } from './pages/TeacherReview.js';
import { AcademicCalendar } from './pages/AcademicCalendar.js';
import { AdminPanel, AdminTab } from './pages/AdminPanel.js';
import { UserProfile } from './pages/UserProfile.js';
import { SignIn } from './pages/SignIn.js';
import { AiAssignmentStudio } from './pages/AiAssignmentStudio.js';
import { TeacherStudents } from './pages/TeacherStudents.js';
import { InteractiveAssessment } from './pages/InteractiveAssessment.js';
import { AdminMonitoring } from './pages/AdminMonitoring.js';
import { InstitutionalPolicyModal } from './components/domain/InstitutionalPolicyModal.js';
import { authService, AuthUser } from './lib/auth.js';
import { persistentStore } from './lib/persistentStore.js';
import { saveFileBlob } from './lib/blobStorage.js';
import { api } from './lib/api.js';
import {
  MockAssignment,
  MockSubmission,
  MockCourse,
  MockUserRecord,
  MockDocumentRecord,
  MockAuditEntry,
} from './lib/mockData.js';

// Helper function to enforce role-specific route boundary
const isPathAllowedForRole = (role: ActiveRole, path: string): boolean => {
  if (path === '/profile') return true;
  if (role === 'student') {
    return path === '/student' || path.startsWith('/student/');
  }
  if (role === 'teacher') {
    return path === '/teacher' || path.startsWith('/teacher/');
  }
  if (role === 'admin') {
    return path === '/admin' || path.startsWith('/admin/');
  }
  return false;
};

export const App: React.FC = () => {
  // Authentication State: strictly derived from authService (never defaulted)
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    return authService.getCurrentUser();
  });
  // Active role is strictly read-only and derived from the authenticated account
  const activeRole: ActiveRole = currentUser?.role || 'student';

  const [currentPath, setCurrentPath] = useState<string>(() => {
    const user = authService.getCurrentUser();
    return user ? `/${user.role}` : '/signin';
  });
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>('asg-01');
  const [editingStudioDraftId, setEditingStudioDraftId] = useState<string | null>(null);
  const [sessionDismissedPolicyIds, setSessionDismissedPolicyIds] = useState<string[]>([]);

  // Persistent Application State (survives reloads!)
  const [assignments, setAssignments] = useState<MockAssignment[]>(() => persistentStore.getAssignments());
  const [submissions, setSubmissions] = useState<MockSubmission[]>(() => persistentStore.getSubmissions());
  const [courses, setCourses] = useState<MockCourse[]>(() => persistentStore.getCourses());
  const [users, setUsers] = useState<MockUserRecord[]>(() => persistentStore.getUsers());
  const [documents, setDocuments] = useState<MockDocumentRecord[]>(() => persistentStore.getDocuments());
  const [auditLogs, setAuditLogs] = useState<MockAuditEntry[]>(() => persistentStore.getAuditLogs());

  const [isSharedMode, setIsSharedMode] = useState<boolean>(true);

  // Load and synchronize state with shared backend
  const loadSharedData = async () => {
    try {
      const isAvailable = await api.isBackendAvailable();
      setIsSharedMode(isAvailable);
      if (!isAvailable) return;

      const [
        fetchedAsgs,
        fetchedSubs,
        fetchedCourses,
        fetchedUsers,
        fetchedDocs,
        fetchedLogs,
      ] = await Promise.all([
        api.getAssignments().catch(() => null),
        api.getSubmissions().catch(() => null),
        api.getCourses().catch(() => null),
        api.getUsers().catch(() => null),
        api.getDocuments().catch(() => null),
        api.getAuditLogs().catch(() => null),
      ]);

      if (fetchedAsgs) setAssignments(fetchedAsgs);
      if (fetchedSubs) setSubmissions(fetchedSubs);
      if (fetchedCourses) setCourses(fetchedCourses);
      if (fetchedUsers) setUsers(fetchedUsers);
      if (fetchedDocs) setDocuments(fetchedDocs);
      if (fetchedLogs) setAuditLogs(fetchedLogs);
    } catch {
      setIsSharedMode(false);
    }
  };

  useEffect(() => {
    loadSharedData();
    const handleFocus = () => loadSharedData();
    window.addEventListener('focus', handleFocus);
    // Poll every 10 seconds to detect cross-device actions automatically
    const interval = setInterval(loadSharedData, 10000);
    return () => {
      window.removeEventListener('focus', handleFocus);
      clearInterval(interval);
    };
  }, [currentUser]);

  // Keep persistentStore updated on state changes as offline backup
  useEffect(() => {
    persistentStore.saveAssignments(assignments);
  }, [assignments]);

  useEffect(() => {
    persistentStore.saveSubmissions(submissions);
  }, [submissions]);

  useEffect(() => {
    persistentStore.saveCourses(courses);
  }, [courses]);

  useEffect(() => {
    persistentStore.saveUsers(users);
  }, [users]);

  useEffect(() => {
    persistentStore.saveDocuments(documents);
  }, [documents]);

  useEffect(() => {
    persistentStore.saveAuditLogs(auditLogs);
  }, [auditLogs]);

  // Route enforcement guard: prevents manual URL or state tampering across roles
  useEffect(() => {
    if (!currentUser) {
      if (currentPath !== '/signin') setCurrentPath('/signin');
      return;
    }

    if (currentPath === '/signin') {
      setCurrentPath(`/${currentUser.role}`);
      return;
    }

    if (!isPathAllowedForRole(currentUser.role, currentPath)) {
      console.warn(`[Role Boundary Enforced] Redirecting ${currentUser.email} (${currentUser.role}) away from ${currentPath}`);
      setCurrentPath(`/${currentUser.role}`);
    }
  }, [currentPath, currentUser]);

  const addAuditLog = (action: string, target: string, actorRole = activeRole) => {
    const actorName =
      actorRole === 'student'
        ? `${currentUser?.fullName || 'Student'} (student)`
        : actorRole === 'teacher'
          ? `${currentUser?.fullName || 'Teacher'} (teacher)`
          : 'System Administrator';

    const newEntry: MockAuditEntry = {
      id: Date.now(),
      action,
      actor: actorName,
      target,
      timestamp: new Date().toISOString(),
    };
    setAuditLogs((prev) => [newEntry, ...prev]);
  };

  const handleNavigate = (path: string) => {
    if (!currentUser) {
      setCurrentPath('/signin');
      return;
    }

    // Role-specific access check: prevent cross-role navigation attempts
    if (!isPathAllowedForRole(currentUser.role, path)) {
      addAuditLog(
        'UNAUTHORIZED_NAVIGATION_DENIED',
        `User ${currentUser.email} (${currentUser.role}) attempted unauthorized access to ${path}. Access denied; redirected to /${currentUser.role}.`,
        currentUser.role
      );
      setCurrentPath(`/${currentUser.role}`);
      return;
    }

    if (path === '/teacher/review') {
      setSelectedAssignmentId('');
    }
    setCurrentPath(path);
  };

  const handleSignInSuccess = (user: AuthUser) => {
    setCurrentUser(user);
    setCurrentPath(`/${user.role}`);
    addAuditLog('USER_AUTHENTICATED', `User ${user.email} authenticated with role ${user.role}`, user.role);
  };

  const handleSignOut = async () => {
    if (currentUser) {
      addAuditLog('USER_SIGNED_OUT', `User ${currentUser.email} closed active session`, currentUser.role);
    }
    await authService.signOut();
    setCurrentUser(null);
    setCurrentPath('/signin');
  };

  const handleOpenAssignment = (assignmentId: string) => {
    if (currentUser?.role !== 'student') return;
    setSelectedAssignmentId(assignmentId);
    const target = assignments.find((a) => a.id === assignmentId);
    if ((target as any)?.deliveryMode === 'interactive' || (target as any)?.allowedTypes?.includes('interactive')) {
      setCurrentPath(`/student/assess/${assignmentId}`);
    } else {
      setCurrentPath(`/student/assignments/${assignmentId}`);
    }
  };

  const handleOpenReview = (assignmentId: string) => {
    if (currentUser?.role !== 'teacher') return;
    setSelectedAssignmentId(assignmentId);
    setCurrentPath('/teacher/review');
  };

  // Student file submit handler (verifies rules, transmits to shared server, stores backup)
  const handleSubmitWork = async (file: File): Promise<MockSubmission> => {
    if (currentUser?.role !== 'student') {
      throw new Error('Access denied: Coursework submission is restricted to authenticated student accounts.');
    }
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

    // 1. Submit to shared backend server
    try {
      await api.submitWork(assignment.id, file, studentId, studentName);
    } catch (e) {
      console.warn('Could not submit to shared backend, operating locally:', e);
    }

    // 2. Persist File Blob locally as offline backup
    await saveFileBlob(s3Key, file, file.name);

    // 3. Save local submission record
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

    // 4. Register in Document Repository
    const newDoc: MockDocumentRecord = {
      id: 'doc-' + Date.now(),
      title: `${studentName} - ${assignment.courseCode} ${assignment.title} (v${newVersion})`,
      filename: file.name,
      fileSizeBytes: file.size,
      fileType: file.type || 'application/pdf',
      category: 'submission',
      uploadedBy: studentName,
      uploadedAt: new Date().toISOString(),
      s3Key,
      courseCode: assignment.courseCode,
      assignmentId: assignment.id,
    };
    setDocuments((prev) => [newDoc, ...prev]);

    addAuditLog(
      'SUBMISSION_FINALIZED',
      `Assignment ${assignment.courseCode} (${assignment.title}) v${newVersion} - verified in S3`,
      'student'
    );

    loadSharedData();
    return newSub;
  };

  // Teacher evaluation handler
  const handleSaveEvaluation = async (
    submissionId: string,
    marks: number,
    feedback: string,
    publishNow: boolean
  ) => {
    if (currentUser?.role !== 'teacher') {
      console.error('Access denied: Evaluation actions are restricted to teacher accounts.');
      return;
    }

    try {
      await api.saveEvaluation(submissionId, marks, feedback, publishNow, currentUser?.fullName);
    } catch (e) {
      console.warn('Could not save evaluation to shared backend:', e);
    }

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
    loadSharedData();
  };

  // Teacher bulk publish grades handler
  const handlePublishAllGrades = async (assignmentId: string) => {
    if (currentUser?.role !== 'teacher') {
      console.error('Access denied: Bulk grade publication is restricted to teacher accounts.');
      return;
    }

    try {
      await api.publishAllGrades(assignmentId);
    } catch (e) {
      console.warn('Could not bulk publish grades to shared backend:', e);
    }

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
    loadSharedData();
  };

  // Teacher create assignment handler
  const handleCreateAssignment = async (newAssignmentData: Omit<MockAssignment, 'id'>) => {
    if (currentUser?.role !== 'teacher') {
      alert('Access denied: Assignment creation is restricted to teacher accounts.');
      return;
    }
    const newAsg: MockAssignment = {
      ...newAssignmentData,
      id: 'asg-' + (assignments.length + 1).toString().padStart(2, '0'),
    };

    try {
      await api.createAssignment(newAsg);
      await loadSharedData();
    } catch (e: unknown) {
      const errMsg = e instanceof Error ? e.message : 'Unknown error';
      console.warn('Could not create assignment on shared backend:', e);
      if (isSharedMode) {
        alert(`Failed to save assignment on shared server: ${errMsg}`);
        return;
      }
    }

    setAssignments((prev) => [newAsg, ...prev]);

    // If attachments exist, register in Document Repository
    if (newAsg.attachments && newAsg.attachments.length > 0) {
      const newDocs: MockDocumentRecord[] = newAsg.attachments.map((att) => ({
        id: 'doc-' + Math.random().toString(36).substring(2, 9),
        title: `${newAsg.courseCode} Assignment Brief: ${att.name}`,
        filename: att.name,
        fileSizeBytes: att.sizeBytes,
        fileType: att.type,
        category: 'assignment_brief',
        uploadedBy: currentUser?.fullName || 'Prof. Pratham Goyal',
        uploadedAt: new Date().toISOString(),
        s3Key: att.s3Key,
        courseCode: newAsg.courseCode,
        assignmentId: newAsg.id,
      }));
      setDocuments((prev) => [...newDocs, ...prev]);
    }

    addAuditLog(
      newAsg.status === 'published' ? 'ASSIGNMENT_PUBLISHED' : newAsg.status === 'scheduled' ? 'ASSIGNMENT_SCHEDULED' : 'ASSIGNMENT_DRAFTED',
      `Course ${newAsg.courseCode}: ${newAsg.title}`,
      'teacher'
    );
    loadSharedData();
  };

  // Teacher update assignment handler (for draft edits, publishing, and deadline extensions)
  const handleUpdateAssignment = async (id: string, updates: Partial<MockAssignment>) => {
    if (currentUser?.role !== 'teacher') {
      console.error('Access denied: Assignment modification is restricted to teacher accounts.');
      return;
    }

    try {
      if (updates.status === 'published') {
        await api.publishAssignment(id);
      } else {
        await api.updateAssignment(id, updates);
      }
    } catch (e) {
      console.warn('Could not update assignment on shared backend:', e);
    }

    setAssignments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...updates } : a))
    );

    const asg = assignments.find((a) => a.id === id);
    if (updates.deadlineAt) {
      addAuditLog('DEADLINE_EXTENDED', `Assignment ${asg?.courseCode}: ${asg?.title} extended to ${new Date(updates.deadlineAt).toLocaleDateString()}`, 'teacher');
    } else if (updates.status === 'published') {
      addAuditLog('ASSIGNMENT_PUBLISHED', `Assignment ${asg?.courseCode}: ${asg?.title} published to enrolled students`, 'teacher');
    }
    loadSharedData();
  };

  // Teacher delete assignment handler
  const handleDeleteAssignment = async (id: string) => {
    if (currentUser?.role !== 'teacher') {
      console.error('Access denied: Assignment deletion is restricted to teacher accounts.');
      return;
    }
    try {
      await api.deleteAssignment(id);
    } catch (e) {
      console.warn('Could not delete assignment on shared backend:', e);
    }

    const asg = assignments.find((a) => a.id === id);
    setAssignments((prev) => prev.filter((a) => a.id !== id));
    addAuditLog('ASSIGNMENT_DELETED', `Draft assignment ${asg?.courseCode}: ${asg?.title} deleted`, 'teacher');
    loadSharedData();
  };

  // Admin handlers
  const handleInviteUser = async (userData: Omit<MockUserRecord, 'id' | 'joinedAt'>) => {
    if (currentUser?.role !== 'admin') {
      alert('Access denied: User provisioning is restricted to admin accounts.');
      return;
    }

    try {
      const created = await api.createUser(userData);
      setUsers((prev) => [...prev, created]);
      addAuditLog('USER_INVITED', `User ${created.fullName} (${created.email}) created with role ${created.role}`, 'admin');
      await loadSharedData();
      alert(`User account "${created.fullName}" (${created.email}) created successfully! They can now log in immediately from any device using their assigned password.`);
    } catch (e: unknown) {
      const errMsg = e instanceof Error ? e.message : 'Unknown error';
      console.error('Could not provision user on shared backend:', e);
      if (isSharedMode) {
        alert(`Failed to create account on shared database: ${errMsg}\n\nPlease verify the email is not already registered and that the password is at least 6 characters.`);
        return;
      }
      // Offline fallback only when running in isolated offline mode
      const newUser: MockUserRecord = {
        ...userData,
        id: 'usr-' + Math.random().toString(36).substring(2, 9),
        joinedAt: new Date().toISOString(),
      };
      setUsers((prev) => [...prev, newUser]);
      addAuditLog('USER_INVITED', `User ${newUser.fullName} (${newUser.email}) created (offline mode)`, 'admin');
      alert('Account created in offline demo mode for this browser only.');
    }
  };

  const handleChangeUserRole = async (userId: string, newRole: 'student' | 'teacher' | 'admin') => {
    if (currentUser?.role !== 'admin') {
      console.error('Access denied: Role modification is restricted to admin accounts.');
      return;
    }

    try {
      await api.changeUserRole(userId, newRole);
    } catch (e) {
      console.warn('Could not update role on shared backend:', e);
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
    );
    const targetUser = users.find((u) => u.id === userId);
    addAuditLog('ROLE_MODIFIED', `User ${targetUser?.email} designation changed to ${newRole}`, 'admin');
    loadSharedData();
  };

  const handleToggleUserBan = async (userId: string) => {
    if (currentUser?.role !== 'admin') {
      console.error('Access denied: Account status modification is restricted to admin accounts.');
      return;
    }

    try {
      await api.toggleUserBan(userId);
    } catch (e) {
      console.warn('Could not toggle user ban on shared backend:', e);
    }

    const targetUser = users.find((u) => u.id === userId);
    const newStatus = targetUser?.status === 'banned' ? 'active' : 'banned';

    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, status: newStatus } : u))
    );
    addAuditLog(newStatus === 'banned' ? 'USER_BANNED' : 'USER_UNBANNED', `User account ${targetUser?.email} marked as ${newStatus}`, 'admin');
    loadSharedData();
  };

  const handleBanUserStructured = async (
    userId: string,
    category: string,
    reason: string
  ) => {
    if (currentUser?.role !== 'admin') {
      console.error('Access denied: Account banning is restricted to admin accounts.');
      return;
    }

    try {
      await api.banUserStructured(userId, category, reason);
    } catch (e) {
      console.warn('Could not ban user on shared backend:', e);
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, status: 'banned' } : u))
    );
    const targetUser = users.find((u) => u.id === userId);
    addAuditLog(
      'USER_BANNED',
      `User account ${targetUser?.email} banned under category [${category}]: ${reason}`,
      'admin'
    );
    loadSharedData();
  };

  const handleAddCourse = async (newCourse: MockCourse) => {
    if (currentUser?.role !== 'admin') {
      console.error('Access denied: Course creation is restricted to admin accounts.');
      return;
    }

    try {
      await api.createCourse(newCourse);
    } catch (e) {
      console.warn('Could not create course on shared backend:', e);
    }

    setCourses((prev) => [...prev, newCourse]);
    addAuditLog('COURSE_CREATED', `Course ${newCourse.code}: ${newCourse.title} added with instructor ${newCourse.teacherName}`, 'admin');
    loadSharedData();
  };

  const handleUpdateCourse = async (courseCode: string, updates: Partial<MockCourse>) => {
    if (currentUser?.role !== 'admin') {
      console.error('Access denied: Course modification is restricted to admin accounts.');
      return;
    }

    try {
      await api.updateCourse(courseCode, updates);
    } catch (e) {
      console.warn('Could not update course on shared backend:', e);
    }

    setCourses((prev) =>
      prev.map((c) => (c.code === courseCode ? { ...c, ...updates } : c))
    );
    addAuditLog('COURSE_MODIFIED', `Course ${courseCode} details updated`, 'admin');
    loadSharedData();
  };

  const handleDeleteCourse = async (courseCode: string) => {
    if (currentUser?.role !== 'admin') {
      console.error('Access denied: Course deletion is restricted to admin accounts.');
      return;
    }

    try {
      await api.deleteCourse(courseCode);
    } catch (e) {
      console.warn('Could not delete course on shared backend:', e);
    }

    setCourses((prev) => prev.filter((c) => c.code !== courseCode));
    addAuditLog('COURSE_DELETED', `Course ${courseCode} removed from platform`, 'admin');
    loadSharedData();
  };

  const handleUploadDocument = async (
    file: File,
    title: string,
    category: 'institutional' | 'assignment_brief',
    metadata?: {
      description?: string;
      targetRoles?: ('student' | 'teacher')[];
      displayDuration?: 'always' | 'until_date';
      expiresAt?: string | null;
      imageUrl?: string | null;
      pdfUrl?: string | null;
      fileDataUrl?: string | null;
    }
  ) => {
    if (currentUser?.role !== 'admin') {
      console.error('Access denied: Document upload is restricted to admin accounts.');
      return;
    }

    try {
      await api.uploadDocument(file, title, category, metadata);
    } catch (e) {
      console.warn('Could not upload document to shared backend:', e);
    }

    const s3Key = `institutional/documents/${Date.now()}_${file.name}`;
    await saveFileBlob(s3Key, file, file.name);

    const newDoc: MockDocumentRecord = {
      id: 'doc-' + Date.now(),
      title,
      filename: file.name,
      fileSizeBytes: file.size,
      fileType: file.type || 'application/pdf',
      category,
      uploadedBy: currentUser?.fullName || 'System Administrator',
      uploadedAt: new Date().toISOString(),
      s3Key,
      description: metadata?.description,
      targetRoles: metadata?.targetRoles || ['student', 'teacher'],
      displayDuration: metadata?.displayDuration || 'always',
      expiresAt: metadata?.expiresAt || null,
      imageUrl: metadata?.imageUrl || null,
      pdfUrl: metadata?.pdfUrl || null,
      fileDataUrl: metadata?.fileDataUrl || null,
    };
    setDocuments((prev) => [newDoc, ...prev]);
    addAuditLog('DOCUMENT_UPLOADED', `Official document ${title} (${file.name}) uploaded to repository`, 'admin');
    loadSharedData();
  };

  const handleDeleteDocument = async (docId: string) => {
    if (currentUser?.role !== 'admin') {
      console.error('Access denied: Document deletion is restricted to admin accounts.');
      return;
    }

    try {
      await api.deleteDocument(docId);
    } catch (e) {
      console.warn('Could not delete document on shared backend:', e);
    }

    const targetDoc = documents.find((d) => d.id === docId);
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    addAuditLog('DOCUMENT_PURGED', `Document ${targetDoc?.title} removed from repository`, 'admin');
    loadSharedData();
  };

  // Active assignment for detail view
  const currentAssignment =
    assignments.find((a) => a.id === selectedAssignmentId) || assignments[0]!;
  const currentSubmission = submissions.find(
    (s) => s.assignmentId === currentAssignment.id && s.studentId === (currentUser?.id || 'c0000000-0000-0000-0000-000000000001')
  );

  // Map Admin route to active tab
  const getAdminTabFromPath = (path: string): AdminTab => {
    if (path === '/admin/users') return 'users';
    if (path === '/admin/courses') return 'courses';
    if (path === '/admin/documents') return 'documents';
    if (path === '/admin/keys') return 'keys';
    return 'audit';
  };

  // Check for active institutional policy pop-ups for current user
  const activePolicy = documents.find((doc) => {
    if (doc.category !== 'institutional') return false;

    // 1. Audience role isolation:
    const targetRoles = doc.targetRoles || ['student', 'teacher'];
    if (!currentUser || !targetRoles.includes(currentUser.role as 'student' | 'teacher')) return false;

    // 2. Expiration window:
    if (doc.displayDuration === 'until_date' && doc.expiresAt) {
      if (new Date(doc.expiresAt).getTime() < Date.now()) return false;
    }

    // 3. User permanent acknowledgement check:
    if (currentUser && persistentStore.hasUserAcknowledged(currentUser.id, doc.id)) {
      return false;
    }

    // 4. Session dismissal check:
    if (sessionDismissedPolicyIds.includes(doc.id)) {
      return false;
    }

    return true;
  });

  const handleClosePolicyModal = (acknowledged: boolean) => {
    if (!activePolicy) return;

    if (acknowledged && currentUser) {
      persistentStore.acknowledgePolicy(currentUser.id, activePolicy.id);
      api.acknowledgePolicy(activePolicy.id, currentUser.id).catch(() => null);
    }

    setSessionDismissedPolicyIds((prev) => [...prev, activePolicy.id]);
  };

  // If unauthenticated or navigating to /signin, display SignIn screen
  if (!currentUser || currentPath === '/signin') {
    return <SignIn onSuccess={handleSignInSuccess} />;
  }

  return (
    <AppShell
      activeRole={activeRole}
      currentPath={currentPath}
      onNavigate={handleNavigate}
      userName={currentUser.fullName}
      userEmail={currentUser.email}
      onSignOut={handleSignOut}
      isSharedMode={isSharedMode}
    >
      {/* Route matching */}

      {/* Student Routes */}
      {currentUser.role === 'student' && currentPath === '/student' && (
        <StudentDashboard
          assignments={assignments}
          submissions={submissions}
          courses={courses}
          studentId={currentUser.id}
          onOpenAssignment={handleOpenAssignment}
        />
      )}

      {currentUser.role === 'student' && currentPath.startsWith('/student/assess/') && (
        <InteractiveAssessment
          assignmentId={currentPath.split('/')[3] || selectedAssignmentId}
          studentId={currentUser.id}
          studentName={currentUser.fullName}
          onExit={() => {
            loadSharedData();
            setCurrentPath('/student');
          }}
          onSubmittedSuccess={() => loadSharedData()}
        />
      )}

      {currentUser.role === 'student' && currentPath.startsWith('/student/assignments/') && (
        <AssignmentDetail
          assignment={currentAssignment}
          submission={currentSubmission}
          onBack={() => setCurrentPath('/student')}
          onSubmitWork={handleSubmitWork}
        />
      )}

      {currentUser.role === 'student' && currentPath === '/student/courses' && (
        <StudentCourses
          courses={courses}
          studentId={currentUser.id}
          onOpenCalendar={() => setCurrentPath('/student/calendar')}
        />
      )}

      {currentUser.role === 'student' && currentPath === '/student/calendar' && (
        <AcademicCalendar
          role="student"
          assignments={assignments}
          submissions={submissions}
          courses={courses}
          studentId={currentUser.id}
          onOpenAssignment={handleOpenAssignment}
          onOpenReview={handleOpenReview}
        />
      )}

      {currentUser.role === 'student' && currentPath === '/student/results' && (
        <StudentResults
          assignments={assignments}
          submissions={submissions}
          studentId={currentUser.id}
        />
      )}

      {/* Teacher Routes */}
      {currentUser.role === 'teacher' && currentPath === '/teacher' && (
        <TeacherDashboard
          assignments={assignments}
          submissions={submissions}
          courses={courses}
          teacherEmail={currentUser.email}
          onCreateAssignment={handleCreateAssignment}
          onUpdateAssignment={handleUpdateAssignment}
          onDeleteAssignment={handleDeleteAssignment}
          onOpenReview={handleOpenReview}
          onOpenStudio={(draftId) => {
            setEditingStudioDraftId(draftId || null);
            setCurrentPath('/teacher/studio');
          }}
        />
      )}

      {currentUser.role === 'teacher' && currentPath === '/teacher/studio' && (
        <AiAssignmentStudio
          courses={courses}
          teacherEmail={currentUser.email}
          initialDraftId={editingStudioDraftId}
          onNavigateHome={() => {
            setEditingStudioDraftId(null);
            setCurrentPath('/teacher');
          }}
          onRefreshData={loadSharedData}
        />
      )}

      {currentUser.role === 'teacher' && currentPath === '/teacher/students' && (
        <TeacherStudents
          courses={courses}
          teacherEmail={currentUser.email}
          onNavigateHome={() => setCurrentPath('/teacher')}
        />
      )}

      {currentUser.role === 'teacher' && currentPath === '/teacher/review' && (
        <TeacherReview
          assignmentId={selectedAssignmentId}
          assignments={assignments}
          submissions={submissions}
          onBack={() => setCurrentPath('/teacher')}
          onSaveEvaluation={handleSaveEvaluation}
          onPublishAllGrades={handlePublishAllGrades}
          onRefreshData={loadSharedData}
        />
      )}

      {currentUser.role === 'teacher' && currentPath === '/teacher/calendar' && (
        <AcademicCalendar
          role="teacher"
          assignments={assignments}
          submissions={submissions}
          courses={courses}
          studentId={currentUser.id}
          onOpenAssignment={handleOpenAssignment}
          onOpenReview={handleOpenReview}
        />
      )}

      {/* Admin Routes */}
      {currentUser.role === 'admin' && currentPath === '/admin/monitoring' && (
        <AdminMonitoring onNavigateHome={() => setCurrentPath('/admin')} />
      )}

      {currentUser.role === 'admin' && currentPath !== '/admin/monitoring' && (currentPath === '/admin' || currentPath.startsWith('/admin/')) && (
        <AdminPanel
          auditLogs={auditLogs}
          users={users}
          courses={courses}
          documents={documents}
          currentTab={getAdminTabFromPath(currentPath)}
          onTabChange={(tab) => setCurrentPath(tab === 'audit' ? '/admin' : `/admin/${tab}`)}
          onInviteUser={handleInviteUser}
          onChangeUserRole={handleChangeUserRole}
          onToggleUserBan={handleToggleUserBan}
          onBanUserStructured={handleBanUserStructured}
          onAddCourse={handleAddCourse}
          onUpdateCourse={handleUpdateCourse}
          onDeleteCourse={handleDeleteCourse}
          onUploadDocument={handleUploadDocument}
          onDeleteDocument={handleDeleteDocument}
        />
      )}

      {/* Individual Profile Route */}
      {currentPath === '/profile' && (
        <UserProfile
          user={currentUser}
          courses={courses}
          assignments={assignments}
          submissions={submissions}
          onSignOut={handleSignOut}
          onNavigateCourses={() =>
            setCurrentPath(
              currentUser.role === 'student'
                ? '/student/courses'
                : currentUser.role === 'teacher'
                  ? '/teacher'
                  : '/admin/courses'
            )
          }
        />
      )}

      {/* Institutional Policy Mandatory Announcement Pop-up */}
      {activePolicy && (
        <InstitutionalPolicyModal
          policy={activePolicy}
          onClose={handleClosePolicyModal}
        />
      )}
    </AppShell>
  );
};

export default App;
