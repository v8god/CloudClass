import React, { useState } from 'react';
import {
  MockAuditEntry,
  MockUserRecord,
  MockCourse,
  MockDocumentRecord,
} from '../lib/mockData.js';
import { Button } from '../components/ui/Button.js';
import { triggerBrowserDownload } from '../lib/blobStorage.js';
import { AdminAiKeysManager } from '../components/domain/AdminAiKeysManager.js';
import {
  Users,
  BookOpen,
  Plus,
  Filter,
  Shield,
  Download,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  Edit3,
  CheckSquare,
  Square,
  Eye,
  EyeOff,
} from 'lucide-react';
import { clsx } from 'clsx';

export type AdminTab = 'audit' | 'users' | 'courses' | 'documents' | 'keys';

interface AdminPanelProps {
  auditLogs: MockAuditEntry[];
  users: MockUserRecord[];
  courses: MockCourse[];
  documents: MockDocumentRecord[];
  currentTab?: AdminTab;
  onTabChange?: (tab: AdminTab) => void;
  onInviteUser: (userData: Omit<MockUserRecord, 'id' | 'joinedAt'>) => void;
  onChangeUserRole: (userId: string, newRole: 'student' | 'teacher' | 'admin') => void;
  onToggleUserBan: (userId: string) => void;
  onBanUserStructured?: (userId: string, category: string, reason: string) => void;
  onAddCourse: (course: MockCourse) => void;
  onUpdateCourse?: (courseCode: string, updates: Partial<MockCourse>) => void;
  onDeleteCourse?: (courseCode: string) => void;
  onUploadDocument: (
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
  ) => Promise<void>;
  onDeleteDocument: (docId: string) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  auditLogs,
  users,
  courses,
  documents,
  currentTab = 'audit',
  onTabChange: _onTabChange,
  onInviteUser,
  onChangeUserRole,
  onToggleUserBan,
  onBanUserStructured,
  onAddCourse,
  onUpdateCourse,
  onDeleteCourse,
  onUploadDocument,
  onDeleteDocument,
}) => {
  const activeTab = currentTab;

  const [actionFilter, setActionFilter] = useState<string>('all');

  // Structured Account Banning Modal State
  const [banningUser, setBanningUser] = useState<MockUserRecord | null>(null);
  const [banCategory, setBanCategory] = useState<string>('policy_violation');
  const [banReason, setBanReason] = useState<string>('');

  // Modals state
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<'student' | 'teacher' | 'admin'>('student');
  const [newUserDept, setNewUserDept] = useState('Computer Science & Engineering');
  const [newUserId, setNewUserId] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('Passcode123!');
  const [showInvitePassword, setShowInvitePassword] = useState(false);

  const [isAddCourseModalOpen, setIsAddCourseModalOpen] = useState(false);
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [newCourseDept, setNewCourseDept] = useState('School of Engineering & Technology');
  const [newCourseCredits, setNewCourseCredits] = useState(4);
  const [newCourseTeacherEmail, setNewCourseTeacherEmail] = useState('pratham@cloudclass.edu');
  const [newCourseSchedule, setNewCourseSchedule] = useState('Mon & Thu 10:00 AM');

  // Edit Course Modal state
  const [editingCourse, setEditingCourse] = useState<MockCourse | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editCredits, setEditCredits] = useState(4);
  const [editTeacherEmail, setEditTeacherEmail] = useState('');
  const [editSchedule, setEditSchedule] = useState('');

  // Enrollments Modal state
  const [enrollmentCourse, setEnrollmentCourse] = useState<MockCourse | null>(null);
  const [tempEnrolledStudentIds, setTempEnrolledStudentIds] = useState<string[]>([]);

  const [isUploadDocModalOpen, setIsUploadDocModalOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocCategory, setNewDocCategory] = useState<'institutional' | 'assignment_brief'>('institutional');
  const [newDocDescription, setNewDocDescription] = useState('');
  const [targetStudents, setTargetStudents] = useState(true);
  const [targetTeachers, setTargetTeachers] = useState(true);
  const [displayDuration, setDisplayDuration] = useState<'always' | 'until_date'>('always');
  const [newDocExpiresAt, setNewDocExpiresAt] = useState(
    new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
  );
  const [docFile, setDocFile] = useState<File | null>(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);

  const filteredLogs = actionFilter === 'all'
    ? auditLogs
    : auditLogs.filter((log) => log.action.toLowerCase().includes(actionFilter.toLowerCase()));

  const handleOpenEditCourse = (course: MockCourse) => {
    setEditingCourse(course);
    setEditTitle(course.title);
    setEditDept(course.department);
    setEditCredits(course.credits);
    setEditTeacherEmail(course.teacherEmail);
    setEditSchedule(course.scheduleDay);
  };

  const handleSaveEditCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse || !onUpdateCourse) return;
    const teacher = users.find((u) => u.email === editTeacherEmail && u.role === 'teacher');
    onUpdateCourse(editingCourse.code, {
      title: editTitle,
      department: editDept,
      credits: Number(editCredits),
      teacherId: teacher?.id || editingCourse.teacherId,
      teacherName: teacher?.fullName || editingCourse.teacherName,
      teacherEmail: teacher?.email || editingCourse.teacherEmail,
      scheduleDay: editSchedule,
    });
    setEditingCourse(null);
  };

  const handleDeleteCourseConfirm = (code: string) => {
    if (window.confirm(`Are you sure you want to delete course ${code}? This will remove it from the curriculum.`)) {
      if (onDeleteCourse) onDeleteCourse(code);
    }
  };

  const handleOpenEnrollmentModal = (course: MockCourse) => {
    setEnrollmentCourse(course);
    setTempEnrolledStudentIds(course.enrolledStudentIds || []);
  };

  const handleToggleStudent = (studentId: string) => {
    setTempEnrolledStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleSaveEnrollments = () => {
    if (!enrollmentCourse || !onUpdateCourse) return;
    onUpdateCourse(enrollmentCourse.code, {
      enrolledStudentIds: tempEnrolledStudentIds,
      enrolledCount: tempEnrolledStudentIds.length,
    });
    setEnrollmentCourse(null);
  };

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) return;

    onInviteUser({
      fullName: newUserName,
      email: newUserEmail,
      role: newUserRole,
      cognitoSub: 'sub-' + newUserRole + '-' + Math.floor(1000 + Math.random() * 9000),
      status: 'active',
      department: newUserDept,
      studentOrFacultyId: newUserId || 'ID-' + Math.floor(100000 + Math.random() * 900000),
      password: newUserPassword.trim() || 'Passcode123!',
    });

    setIsInviteModalOpen(false);
    setNewUserName('');
    setNewUserEmail('');
    setNewUserId('');
    setNewUserPassword('Passcode123!');
  };

  const handleAddCourseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseCode.trim() || !newCourseTitle.trim()) return;

    const teacher = users.find((u) => u.email === newCourseTeacherEmail && u.role === 'teacher') || users[1];

    onAddCourse({
      code: newCourseCode.toUpperCase().trim(),
      title: newCourseTitle,
      department: newCourseDept,
      credits: Number(newCourseCredits),
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      teacherEmail: teacher.email,
      enrolledCount: 0,
      enrolledStudentIds: [],
      scheduleDay: newCourseSchedule,
      scheduleTime: '10:00 AM - 11:30 AM',
    });

    setIsAddCourseModalOpen(false);
    setNewCourseCode('');
    setNewCourseTitle('');
  };

  const handleUploadDocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile || !newDocTitle.trim()) return;

    const targetRoles: ('student' | 'teacher')[] = [];
    if (targetStudents) targetRoles.push('student');
    if (targetTeachers) targetRoles.push('teacher');

    if (newDocCategory === 'institutional' && targetRoles.length === 0) {
      alert('Please select at least one target audience (Students or Teachers).');
      return;
    }

    setIsUploadingDoc(true);
    try {
      let imageUrl: string | null = null;
      let fileDataUrl: string | null = null;

      if (docFile.type.startsWith('image/') || /\.(png|jpg|jpeg|webp)$/i.test(docFile.name)) {
        imageUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(docFile);
        });
      } else if (docFile.type === 'application/pdf' || /\.pdf$/i.test(docFile.name)) {
        fileDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(docFile);
        });
      }

      await onUploadDocument(docFile, newDocTitle, newDocCategory, {
        description: newDocDescription,
        targetRoles: targetRoles.length > 0 ? targetRoles : ['student', 'teacher'],
        displayDuration,
        expiresAt: displayDuration === 'until_date' ? new Date(newDocExpiresAt).toISOString() : null,
        imageUrl,
        pdfUrl: fileDataUrl,
        fileDataUrl,
      });

      setIsUploadDocModalOpen(false);
      setNewDocTitle('');
      setNewDocDescription('');
      setDocFile(null);
      setTargetStudents(true);
      setTargetTeachers(true);
      setDisplayDuration('always');
    } catch (err) {
      alert('Upload failed: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsUploadingDoc(false);
    }
  };

  return (
    <div className="space-y-6 animate-seal-card">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-forest/10 text-forest dark:bg-lavender/15 dark:text-lavender text-xs font-mono font-medium mb-2 border border-forest/20 dark:border-lavender/30">
            <Shield className="w-3.5 h-3.5" />
            <span>Superuser Governance · AWS CloudTrail & Database Records</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-text-primary">
            System Administration & Governance
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Manage system identities, RBAC roles, course enrollments, institutional documents, and immutable audit logs.
          </p>
        </div>
      </div>

      {/* 1. Audit Log Tab */}
      {activeTab === 'audit' && (
        <section className="glass-panel overflow-hidden space-y-4 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-text-muted" />
              <span className="font-semibold text-text-secondary">Filter by Action:</span>
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-surface border border-border rounded-lg text-text-primary"
              >
                <option value="all">All Events</option>
                <option value="GRADE">Grade Operations</option>
                <option value="SUBMISSION">Submissions</option>
                <option value="ASSIGNMENT">Assignments</option>
                <option value="USER">User & IAM</option>
                <option value="DOCUMENT">Document Operations</option>
                <option value="DEADLINE">Deadline Modifications</option>
              </select>
            </div>

            <span className="text-text-muted font-mono">
              Displaying {filteredLogs.length} verified records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface/50 border-y border-border text-text-secondary font-semibold uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-4 py-3">Timestamp (UTC)</th>
                  <th scope="col" className="px-4 py-3">Action</th>
                  <th scope="col" className="px-4 py-3">Actor</th>
                  <th scope="col" className="px-4 py-3">Target Resource</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-surface/60 transition-colors">
                    <td className="px-4 py-3 text-text-muted whitespace-nowrap text-[11px]">
                      {new Date(log.timestamp).toISOString()}
                    </td>
                    <td className="px-4 py-3 font-semibold text-forest dark:text-lavender whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 text-text-primary font-sans font-medium whitespace-nowrap">
                      {log.actor}
                    </td>
                    <td className="px-4 py-3 text-text-secondary font-sans truncate max-w-sm">
                      {log.target}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 2. Users & RBAC Roles Tab (Image 4 Fix) */}
      {activeTab === 'users' && (
        <section className="glass-panel p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
            <div>
              <h2 className="text-base font-serif font-semibold text-text-primary">
                Registered System Accounts & IAM Directory
              </h2>
              <p className="text-xs text-text-secondary mt-0.5">
                Manage user designations, promote or demote permissions, and ban or reinstate accounts.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setIsInviteModalOpen(true)}
            >
              Invite New User
            </Button>
          </div>

          <div className="divide-y divide-border text-xs">
            {users.map((u) => {
              const isBanned = u.status === 'banned';

              return (
                <div key={u.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-text-primary text-sm font-serif">
                        {u.fullName}
                      </p>
                      {isBanned ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-danger-tint text-danger font-bold border border-danger/30">
                          BANNED
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-success-tint text-success font-medium">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-text-muted font-mono text-[11px] truncate">
                      {u.email} · {u.cognitoSub} · ID: {u.studentOrFacultyId}
                    </p>
                    <p className="text-text-secondary text-[11px]">
                      Dept: {u.department}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {/* Role Designation Change Dropdown */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-text-muted">Designation:</span>
                      <select
                        value={u.role}
                        onChange={(e) =>
                          onChangeUserRole(u.id, e.target.value as 'student' | 'teacher' | 'admin')
                        }
                        className={clsx(
                          'px-2 py-1 rounded-md text-xs font-mono font-medium border outline-none cursor-pointer',
                          u.role === 'admin'
                            ? 'bg-danger/10 text-danger border-danger/30'
                            : u.role === 'teacher'
                              ? 'bg-forest/10 text-forest dark:bg-lavender/15 dark:text-lavender border-forest/30'
                              : 'bg-lavender/15 text-signal border-lavender/30'
                        )}
                      >
                        <option value="student">Student</option>
                        <option value="teacher">Teacher</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>

                    {/* Ban / Unban Toggle */}
                    <button
                      onClick={() => {
                        if (isBanned) {
                          onToggleUserBan(u.id);
                        } else {
                          setBanningUser(u);
                          setBanCategory('policy_violation');
                          setBanReason('');
                        }
                      }}
                      className={clsx(
                        'px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 transition-colors border',
                        isBanned
                          ? 'bg-success/10 text-success border-success/30 hover:bg-success/20'
                          : 'bg-danger/10 text-danger border-danger/30 hover:bg-danger/20'
                      )}
                      title={isBanned ? 'Unban account' : 'Ban account'}
                    >
                      {isBanned ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                      <span>{isBanned ? 'Unban' : 'Ban User'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Courses & Enrollments Tab (Image 5 Fix) */}
      {activeTab === 'courses' && (
        <section className="glass-panel p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
            <div>
              <h2 className="text-base font-serif font-semibold text-text-primary">
                Active Courses & Teaching Assignments
              </h2>
              <p className="text-xs text-text-secondary mt-0.5">
                Configure academic curriculum courses, assign faculty instructors, and review class capacities.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setIsAddCourseModalOpen(true)}
            >
              Add Course
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {courses.map((course) => (
              <div
                key={course.code}
                className="p-4 rounded-xl bg-surface/70 border border-border space-y-3 shadow-sm flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-mono font-bold text-forest dark:text-lavender text-sm px-2 py-0.5 rounded bg-forest/10 dark:bg-lavender/15">
                      {course.code}
                    </span>
                    <span className="text-text-muted font-mono text-[11px]">
                      {course.enrolledStudentIds?.length ?? course.enrolledCount} Enrolled · {course.credits} Credits
                    </span>
                  </div>
                  <p className="font-serif font-semibold text-base text-text-primary">
                    {course.title}
                  </p>
                  <p className="text-text-secondary text-[11px]">
                    {course.department}
                  </p>
                  <div className="pt-2 border-t border-border flex items-center justify-between text-[11px] text-text-muted">
                    <span>
                      Faculty: <strong className="text-text-primary">{course.teacherName}</strong>
                    </span>
                    <span className="font-mono">{course.scheduleDay}</span>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-border/60 flex items-center justify-between gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Users className="w-3.5 h-3.5" />}
                    onClick={() => handleOpenEnrollmentModal(course)}
                    className="text-[11px]"
                  >
                    Manage Enrollments ({course.enrolledStudentIds?.length ?? 0})
                  </Button>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                      onClick={() => handleOpenEditCourse(course)}
                      className="text-[11px]"
                    >
                      Edit
                    </Button>
                    <button
                      onClick={() => handleDeleteCourseConfirm(course.code)}
                      className="p-1.5 rounded hover:bg-danger/10 text-danger transition-colors"
                      title={`Remove course ${course.code}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Document Repository Tab (Superuser Privileges) */}
      {activeTab === 'documents' && (
        <section className="glass-panel p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
            <div>
              <h2 className="text-base font-serif font-semibold text-text-primary">
                Central Document Repository & Private S3 Objects
              </h2>
              <p className="text-xs text-text-secondary mt-0.5">
                Admin privilege to view, download, upload, and purge all platform files (submissions, briefs, and institutional guidelines).
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Upload className="w-4 h-4" />}
              onClick={() => setIsUploadDocModalOpen(true)}
            >
              Upload Institutional Document
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface/50 border-y border-border text-text-secondary font-semibold uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-4 py-3">Document Title / File</th>
                  <th scope="col" className="px-4 py-3">Category</th>
                  <th scope="col" className="px-4 py-3">Size</th>
                  <th scope="col" className="px-4 py-3">Uploaded By</th>
                  <th scope="col" className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-surface/60 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-text-primary font-serif">
                        {doc.title}
                      </div>
                      <div className="font-mono text-text-muted text-[11px] truncate max-w-xs">
                        {doc.filename}
                      </div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={clsx(
                          'px-2 py-0.5 rounded text-[10px] font-mono uppercase',
                          doc.category === 'submission'
                            ? 'bg-signal/15 text-signal'
                            : doc.category === 'assignment_brief'
                              ? 'bg-forest/15 text-forest dark:text-lavender'
                              : 'bg-sage/25 text-text-primary'
                        )}
                      >
                        {doc.category.replace('_', ' ')}
                      </span>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-text-muted">
                      {(doc.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-text-primary">
                      {doc.uploadedBy}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-right space-x-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<Download className="w-3.5 h-3.5" />}
                        onClick={() => triggerBrowserDownload(doc.s3Key, doc.filename)}
                      >
                        Download
                      </Button>
                      <button
                        onClick={() => onDeleteDocument(doc.id)}
                        className="p-1.5 rounded hover:bg-danger/10 text-danger transition-colors"
                        title="Delete document"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 5. AI Provider Pool & API Keys Management */}
      {activeTab === 'keys' && (
        <section className="animate-seal-card">
          <AdminAiKeysManager />
        </section>
      )}

      {/* Invite User Modal */}
      {isInviteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <form
            onSubmit={handleInviteSubmit}
            className="glass-panel p-6 max-w-md w-full space-y-4 shadow-modal animate-seal-card"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-serif font-semibold text-text-primary flex items-center gap-2">
                <Users className="w-4 h-4 text-signal" />
                <span>Invite New Academic User</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsInviteModalOpen(false)}
                className="text-text-muted hover:text-text-primary text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary">Full Legal Name</label>
              <input
                type="text"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="e.g. Dr. Jane Smith"
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
                required
              />
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary">Academic Institutional Email</label>
              <input
                type="email"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="e.g. jsmith@cloudclass.edu"
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
                required
              />
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-text-secondary">Initial Account Password</label>
                <button
                  type="button"
                  onClick={() => setNewUserPassword('Passcode' + Math.floor(100 + Math.random() * 900) + '!')}
                  className="text-[10px] text-accent hover:underline font-mono"
                >
                  Generate Password
                </button>
              </div>
              <div className="relative">
                <input
                  type={showInvitePassword ? 'text' : 'password'}
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-3 pr-9 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowInvitePassword(!showInvitePassword)}
                  className="absolute right-2.5 top-2.5 text-text-muted hover:text-text-primary"
                >
                  {showInvitePassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[10px] text-text-muted">
                The user can use this password to log in from any device on the network.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-text-secondary">Assigned Role</label>
                <select
                  value={newUserRole}
                  onChange={(e) =>
                    setNewUserRole(e.target.value as 'student' | 'teacher' | 'admin')
                  }
                  className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-text-secondary">Student / Faculty ID</label>
                <input
                  type="text"
                  value={newUserId}
                  onChange={(e) => setNewUserId(e.target.value)}
                  placeholder="e.g. A2345924099"
                  className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
                />
              </div>
            </div>

            {/* Department field hidden for Administrator (System-level governance) */}
            {newUserRole !== 'admin' && (
              <div className="space-y-1 text-xs">
                <label className="font-semibold text-text-secondary">Academic Department</label>
                <input
                  type="text"
                  value={newUserDept}
                  onChange={(e) => setNewUserDept(e.target.value)}
                  placeholder="e.g. Computer Science & Engineering"
                  className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <Button variant="ghost" size="sm" onClick={() => setIsInviteModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Confirm & Invite
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Add Course Modal */}
      {isAddCourseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <form
            onSubmit={handleAddCourseSubmit}
            className="glass-panel p-6 max-w-md w-full space-y-4 shadow-modal animate-seal-card"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-serif font-semibold text-text-primary flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-signal" />
                <span>Create New Academic Course</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddCourseModalOpen(false)}
                className="text-text-muted hover:text-text-primary text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-text-secondary">Course Code</label>
                <input
                  type="text"
                  value={newCourseCode}
                  onChange={(e) => setNewCourseCode(e.target.value)}
                  placeholder="e.g. CCP-401"
                  className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-text-secondary">Credits</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={newCourseCredits}
                  onChange={(e) => setNewCourseCredits(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
                />
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary">Course Title</label>
              <input
                type="text"
                value={newCourseTitle}
                onChange={(e) => setNewCourseTitle(e.target.value)}
                placeholder="e.g. Distributed Cloud Computing"
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
                required
              />
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary">Assigned Faculty Instructor</label>
              <select
                value={newCourseTeacherEmail}
                onChange={(e) => setNewCourseTeacherEmail(e.target.value)}
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
              >
                {users
                  .filter((u) => u.role === 'teacher')
                  .map((t) => (
                    <option key={t.id} value={t.email}>
                      {t.fullName} ({t.email})
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary">Department</label>
              <input
                type="text"
                value={newCourseDept}
                onChange={(e) => setNewCourseDept(e.target.value)}
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
              />
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary">Lecture Schedule</label>
              <input
                type="text"
                value={newCourseSchedule}
                onChange={(e) => setNewCourseSchedule(e.target.value)}
                placeholder="e.g. Tue & Thu 10:00 AM"
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <Button variant="ghost" size="sm" onClick={() => setIsAddCourseModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Add Course
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Upload Institutional Document Modal */}
      {isUploadDocModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <form
            onSubmit={handleUploadDocSubmit}
            className="glass-panel p-6 max-w-md w-full space-y-4 shadow-modal animate-seal-card"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-serif font-semibold text-text-primary flex items-center gap-2">
                <Upload className="w-4 h-4 text-signal" />
                <span>Upload Institutional Document</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsUploadDocModalOpen(false)}
                className="text-text-muted hover:text-text-primary text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary">Document Title</label>
              <input
                type="text"
                value={newDocTitle}
                onChange={(e) => setNewDocTitle(e.target.value)}
                placeholder="e.g. Academic Integrity Handbook 2026-27"
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
                required
              />
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary">Document Category</label>
              <select
                value={newDocCategory}
                onChange={(e) =>
                  setNewDocCategory(e.target.value as 'institutional' | 'assignment_brief')
                }
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
              >
                <option value="institutional">Institutional Policy / Guideline</option>
                <option value="assignment_brief">Assignment Brief Template</option>
              </select>
            </div>

            {/* Institutional Guidelines Specific Settings */}
            {newDocCategory === 'institutional' && (
              <>
                {/* Target Audience Checkboxes */}
                <div className="space-y-1.5 text-xs">
                  <label className="font-semibold text-text-secondary flex items-center justify-between">
                    <span>Target Audience</span>
                    <span className="text-[11px] text-text-muted">Who receives the pop-up notification</span>
                  </label>
                  <div className="flex items-center gap-5 p-2 rounded-lg bg-surface/60 border border-border">
                    <label className="flex items-center gap-2 cursor-pointer font-medium text-text-primary select-none">
                      <input
                        type="checkbox"
                        checked={targetStudents}
                        onChange={(e) => setTargetStudents(e.target.checked)}
                        className="rounded text-forest dark:text-lavender focus:ring-forest"
                      />
                      <span>Students</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer font-medium text-text-primary select-none">
                      <input
                        type="checkbox"
                        checked={targetTeachers}
                        onChange={(e) => setTargetTeachers(e.target.checked)}
                        className="rounded text-forest dark:text-lavender focus:ring-forest"
                      />
                      <span>Teachers</span>
                    </label>
                  </div>
                  {!targetStudents && !targetTeachers && (
                    <p className="text-[10px] text-danger font-medium">
                      ⚠️ Please select at least one audience role.
                    </p>
                  )}
                </div>

                {/* Description Textarea */}
                <div className="space-y-1 text-xs">
                  <label className="font-semibold text-text-secondary">
                    Policy Description & Directive Body
                  </label>
                  <textarea
                    rows={3}
                    value={newDocDescription}
                    onChange={(e) => setNewDocDescription(e.target.value)}
                    placeholder="Enter instructions, code of conduct directives, or guidance text to appear in student/teacher pop-ups..."
                    className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary text-xs"
                  />
                </div>

                {/* Display Time Period */}
                <div className="space-y-1.5 text-xs">
                  <label className="font-semibold text-text-secondary">Display Time Period</label>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label
                      className={clsx(
                        'p-2 rounded-lg border flex items-center gap-2 cursor-pointer transition-colors',
                        displayDuration === 'always'
                          ? 'bg-forest/10 border-forest dark:bg-lavender/15 dark:border-lavender text-text-primary font-semibold'
                          : 'bg-surface/50 border-border text-text-secondary'
                      )}
                    >
                      <input
                        type="radio"
                        name="displayDuration"
                        value="always"
                        checked={displayDuration === 'always'}
                        onChange={() => setDisplayDuration('always')}
                        className="text-forest dark:text-lavender"
                      />
                      <span>Always Show</span>
                    </label>

                    <label
                      className={clsx(
                        'p-2 rounded-lg border flex items-center gap-2 cursor-pointer transition-colors',
                        displayDuration === 'until_date'
                          ? 'bg-forest/10 border-forest dark:bg-lavender/15 dark:border-lavender text-text-primary font-semibold'
                          : 'bg-surface/50 border-border text-text-secondary'
                      )}
                    >
                      <input
                        type="radio"
                        name="displayDuration"
                        value="until_date"
                        checked={displayDuration === 'until_date'}
                        onChange={() => setDisplayDuration('until_date')}
                        className="text-forest dark:text-lavender"
                      />
                      <span>Until Date</span>
                    </label>
                  </div>

                  {displayDuration === 'until_date' && (
                    <div className="pt-1 space-y-1">
                      <span className="text-[10px] text-text-muted">Active Until Date & Time:</span>
                      <input
                        type="datetime-local"
                        value={newDocExpiresAt}
                        onChange={(e) => setNewDocExpiresAt(e.target.value)}
                        className="w-full px-3 py-1.5 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono text-xs"
                        required
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary flex items-center justify-between">
                <span>Official Document (PDF / Image)</span>
                <span className="text-[10px] text-text-muted">Displays directly in student/teacher pop-ups (PDFs are scrollable)</span>
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.docx"
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-forest file:text-cream cursor-pointer"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <Button variant="ghost" size="sm" onClick={() => setIsUploadDocModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={isUploadingDoc}>
                Upload Document
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Course Modal */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <form
            onSubmit={handleSaveEditCourse}
            className="glass-panel p-6 max-w-md w-full space-y-4 shadow-modal animate-seal-card"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-serif font-semibold text-text-primary flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-signal" />
                <span>Modify Course: {editingCourse.code}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="text-text-muted hover:text-text-primary text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary">Course Title</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-text-secondary">Credits</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={editCredits}
                  onChange={(e) => setEditCredits(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-text-secondary">Department</label>
                <input
                  type="text"
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
                  required
                />
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary flex items-center justify-between">
                <span>Assigned Faculty Instructor</span>
                <span className="text-[11px] text-text-muted">Reassigning changes course faculty</span>
              </label>
              <select
                value={editTeacherEmail}
                onChange={(e) => setEditTeacherEmail(e.target.value)}
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
              >
                {users
                  .filter((u) => u.role === 'teacher')
                  .map((t) => (
                    <option key={t.id} value={t.email}>
                      {t.fullName} ({t.email})
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary">Lecture Schedule</label>
              <input
                type="text"
                value={editSchedule}
                onChange={(e) => setEditSchedule(e.target.value)}
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <Button variant="ghost" size="sm" onClick={() => setEditingCourse(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Save Modifications
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Manage Course Enrollments Modal */}
      {enrollmentCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="glass-panel p-6 max-w-lg w-full space-y-4 shadow-modal animate-seal-card max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-border pb-3 shrink-0">
              <div>
                <h3 className="text-base font-serif font-semibold text-text-primary flex items-center gap-2">
                  <Users className="w-4 h-4 text-signal" />
                  <span>Manage Student Enrollments: {enrollmentCourse.code}</span>
                </h3>
                <p className="text-[11px] text-text-muted mt-0.5">
                  Instructor: <strong>{enrollmentCourse.teacherName}</strong> · {enrollmentCourse.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnrollmentCourse(null)}
                className="text-text-muted hover:text-text-primary text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-2.5 rounded-lg bg-forest/10 dark:bg-lavender/10 border border-forest/20 dark:border-lavender/20 text-xs text-text-secondary shrink-0">
              💡 <strong>Auto-Teacher Assignment:</strong> Any student selected below will automatically have access to this course and its assignments taught by <strong>{enrollmentCourse.teacherName}</strong>.
            </div>

            <div className="flex items-center justify-between text-xs py-1 border-b border-border shrink-0">
              <span className="font-semibold text-text-primary">
                Registered Students ({tempEnrolledStudentIds.length} Enrolled):
              </span>
              <div className="space-x-2">
                <button
                  type="button"
                  onClick={() =>
                    setTempEnrolledStudentIds(
                      users.filter((u) => u.role === 'student').map((u) => u.id)
                    )
                  }
                  className="text-[11px] text-signal hover:underline"
                >
                  Select All
                </button>
                <span className="text-border">·</span>
                <button
                  type="button"
                  onClick={() => setTempEnrolledStudentIds([])}
                  className="text-[11px] text-danger hover:underline"
                >
                  Deselect All
                </button>
              </div>
            </div>

            <div className="overflow-y-auto space-y-2 flex-1 pr-1 text-xs">
              {users
                .filter((u) => u.role === 'student')
                .map((student) => {
                  const isEnrolled = tempEnrolledStudentIds.includes(student.id);
                  return (
                    <div
                      key={student.id}
                      onClick={() => handleToggleStudent(student.id)}
                      className={clsx(
                        'p-2.5 rounded-lg border flex items-center justify-between cursor-pointer transition-all',
                        isEnrolled
                          ? 'bg-forest/10 border-forest/40 dark:bg-lavender/15 dark:border-lavender/40 text-text-primary'
                          : 'bg-surface/50 border-border text-text-secondary hover:bg-surface/80'
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        {isEnrolled ? (
                          <CheckSquare className="w-4 h-4 text-forest dark:text-lavender shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-text-muted shrink-0" />
                        )}
                        <div>
                          <p className="font-semibold text-text-primary">{student.fullName}</p>
                          <p className="text-[10px] text-text-muted font-mono">
                            {student.email} · {student.studentOrFacultyId}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface border border-border">
                        {isEnrolled ? 'Enrolled' : 'Not Enrolled'}
                      </span>
                    </div>
                  );
                })}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border shrink-0">
              <Button variant="ghost" size="sm" onClick={() => setEnrollmentCourse(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveEnrollments}
              >
                Save Enrollments ({tempEnrolledStudentIds.length})
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Structured Account Banning Modal (Phase 8.1) */}
      {banningUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-surface-solid dark:bg-[#1B2C23] border border-danger/40 rounded-2xl shadow-2xl p-6 sm:p-8 space-y-5 text-left">
            <div className="flex items-start gap-3.5 pb-3 border-b border-border">
              <div className="w-11 h-11 rounded-xl bg-danger-tint border border-danger/30 flex items-center justify-center text-danger shrink-0">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-lg text-text-primary">
                  Structured Account Banning
                </h3>
                <p className="text-xs text-text-muted">
                  Issuing institutional sanction against <strong className="text-text-primary">{banningUser.fullName}</strong> ({banningUser.email})
                </p>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-2">
                <label className="font-semibold text-text-primary block">
                  Select Violation Category:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { id: 'policy_violation', label: 'Violation of institutional policies' },
                    { id: 'academic_misconduct', label: 'Academic misconduct' },
                    { id: 'platform_misuse', label: 'Misuse of the platform' },
                    { id: 'suspicious_activity', label: 'Suspicious account activity' },
                    { id: 'repeated_violations', label: 'Repeated violations' },
                    { id: 'other', label: 'Other (Custom explanation)' },
                  ].map((cat) => (
                    <div
                      key={cat.id}
                      onClick={() => setBanCategory(cat.id)}
                      className={clsx(
                        'p-2.5 rounded-lg border cursor-pointer transition-colors flex items-center gap-2',
                        banCategory === cat.id
                          ? 'bg-danger-tint border-danger/40 text-danger font-semibold'
                          : 'bg-surface border-border text-text-secondary hover:bg-surface/80'
                      )}
                    >
                      <input
                        type="radio"
                        checked={banCategory === cat.id}
                        onChange={() => setBanCategory(cat.id)}
                        className="text-danger"
                      />
                      <span className="text-[11px] leading-tight">{cat.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-text-primary block">
                  Detailed Administrative Reason & Context:
                </label>
                <textarea
                  rows={3}
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="e.g. Academic misconduct: Unauthorized collaboration on Exam 2..."
                  className="w-full text-xs p-3 rounded-xl bg-surface border border-border text-text-primary outline-none focus:ring-2 focus:ring-danger/40 resize-none font-sans"
                />
              </div>

              <div className="p-3 rounded-xl bg-danger-tint/50 border border-danger/20 text-[11px] text-danger space-y-1 leading-relaxed">
                <p className="font-bold">Security Immediate Effect:</p>
                <p>
                  All active user sessions will be invalidated immediately. The user will be barred from login and shown this official reason with registry appeal directives.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button variant="secondary" onClick={() => setBanningUser(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  const reason = banReason.trim() || 'Institutional policy sanction issued by administrator.';
                  if (onBanUserStructured) {
                    onBanUserStructured(banningUser.id, banCategory, reason);
                  } else {
                    onToggleUserBan(banningUser.id);
                  }
                  setBanningUser(null);
                }}
              >
                Confirm Account Ban
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
