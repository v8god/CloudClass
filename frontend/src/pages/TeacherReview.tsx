import React, { useState, useEffect } from 'react';
import { MockAssignment, MockSubmission } from '../lib/mockData.js';
import { StatusBadge } from '../components/ui/StatusBadge.js';
import { Button } from '../components/ui/Button.js';
import { DeadlineLabel } from '../components/domain/DeadlineLabel.js';
import {
  Download,
  CheckCircle,
  ArrowLeft,
  Send,
  AlertTriangle,
  Shield,
  Sparkles,
  FileText,
  BookOpen,
  Search,
  CheckCircle2,
  Clock,
  Layers,
} from 'lucide-react';
import { clsx } from 'clsx';
import { triggerBrowserDownload } from '../lib/blobStorage.js';
import { api } from '../lib/api.js';

interface TeacherReviewProps {
  assignmentId: string;
  assignments: MockAssignment[];
  submissions: MockSubmission[];
  onBack: () => void;
  onSaveEvaluation: (
    submissionId: string,
    marks: number,
    feedback: string,
    publishNow: boolean
  ) => void;
  onPublishAllGrades: (assignmentId: string) => void;
  onRefreshData?: () => void;
}

export type ReviewViewMode = 'all_assignments' | 'all_submissions' | 'single_assignment';

interface UnifiedSubmissionItem {
  id: string;
  submissionType: 'pdf' | 'interactive';
  assignmentId: string;
  assignmentTitle: string;
  courseCode: string;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  submittedAt: string;
  status: 'submitted' | 'graded' | 'evaluated' | 'late';
  marks?: number;
  maxMarks?: number;
  isLate?: boolean;
  filename?: string;
  attemptId?: string;
  rawSubmission?: MockSubmission;
}

export const TeacherReview: React.FC<TeacherReviewProps> = ({
  assignmentId,
  assignments,
  submissions,
  onBack,
  onSaveEvaluation,
  onPublishAllGrades,
  onRefreshData,
}) => {
  // Primary view mode: 'all_assignments' (Default) | 'all_submissions' | 'single_assignment'
  const [viewMode, setViewMode] = useState<ReviewViewMode>(() => {
    return assignmentId ? 'single_assignment' : 'all_assignments';
  });

  const [selectedAsgId, setSelectedAsgId] = useState<string>(() => {
    if (assignmentId) return assignmentId;
    const withSubs = assignments.find((a) => submissions.some((s) => s.assignmentId === a.id));
    return withSubs?.id || assignments[0]?.id || '';
  });

  // Keep selectedAsgId in sync if prop changes
  useEffect(() => {
    if (assignmentId) {
      setSelectedAsgId(assignmentId);
      setViewMode('single_assignment');
    }
  }, [assignmentId]);

  const assignment = assignments.find((a) => a.id === selectedAsgId) || assignments[0];
  const relevantSubmissions = submissions.filter((s) => s.assignmentId === assignment?.id);

  // Review Mode for Single Assignment view: Traditional PDF vs Interactive Online Exams
  const [reviewMode, setReviewMode] = useState<'traditional' | 'interactive'>(() => {
    return assignment?.deliveryMode === 'interactive' ? 'interactive' : 'traditional';
  });

  // Automatically adjust review mode if deliveryMode is interactive
  useEffect(() => {
    if (assignment?.deliveryMode === 'interactive') {
      setReviewMode('interactive');
    }
  }, [assignment?.id, assignment?.deliveryMode]);

  // Global attempts across all assignments & student roster data
  const [allAttempts, setAllAttempts] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);

  // Search & Filters for All Submissions view
  const [unifiedSearch, setUnifiedSearch] = useState<string>('');
  const [unifiedCourseFilter, setUnifiedCourseFilter] = useState<string>('all');
  const [unifiedTypeFilter, setUnifiedTypeFilter] = useState<'all' | 'pdf' | 'interactive'>('all');
  const [unifiedStatusFilter, setUnifiedStatusFilter] = useState<'all' | 'pending' | 'graded'>('all');

  // Single Assignment Interactive Attempts State
  const [interactiveAttempts, setInteractiveAttempts] = useState<any[]>([]);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [attemptDetail, setAttemptDetail] = useState<any | null>(null);
  const [attemptScores, setAttemptScores] = useState<Record<string, { marks: number; feedback: string }>>({});
  const [isSavingAttemptGrade, setIsSavingAttemptGrade] = useState(false);

  // Single Assignment Traditional PDF Submissions State
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const activeSubmission = relevantSubmissions[selectedIndex] || relevantSubmissions[0];
  const [marksInput, setMarksInput] = useState<string>('');
  const [feedbackInput, setFeedbackInput] = useState<string>('');
  const [marksError, setMarksError] = useState<string | null>(null);

  // Load all attempts and student roster on mount
  const loadGlobalData = async () => {
    try {
      const [attemptsData, studentsData] = await Promise.all([
        api.getTeacherAttempts().catch(() => []),
        api.getTeacherStudents().catch(() => []),
      ]);
      setAllAttempts(attemptsData || []);
      setStudents(studentsData || []);

      // Filter attempts for current selected assignment
      const filtered = (attemptsData || []).filter((att: any) => att.assignment_id === assignment?.id);
      setInteractiveAttempts(filtered);
      if (filtered.length > 0 && (!selectedAttemptId || !filtered.some((a: any) => a.attempt_id === selectedAttemptId))) {
        setSelectedAttemptId(filtered[0].attempt_id);
      }
    } catch (err) {
      console.warn('Could not load teacher review data:', err);
    }
  };

  useEffect(() => {
    loadGlobalData();
  }, [assignment?.id]);

  // Load attempt detail when selectedAttemptId changes
  useEffect(() => {
    if (!selectedAttemptId) return;
    async function fetchDetail() {
      try {
        const detail = await api.getTeacherAttemptDetail(selectedAttemptId!);
        setAttemptDetail(detail);
        const initialScores: Record<string, { marks: number; feedback: string }> = {};
        for (const q of detail.questions || []) {
          initialScores[q.id] = {
            marks: q.manualMarks ?? (q.autoGradedMarks ?? 0),
            feedback: q.teacherFeedback || '',
          };
        }
        setAttemptScores(initialScores);
      } catch (err) {
        console.warn('Could not load attempt detail:', err);
      }
    }
    fetchDetail();
  }, [selectedAttemptId]);

  // Sync traditional state whenever active submission changes
  useEffect(() => {
    if (activeSubmission) {
      setMarksInput(
        activeSubmission.evaluation ? String(activeSubmission.evaluation.marks) : ''
      );
      setFeedbackInput(activeSubmission.evaluation?.feedback || '');
      setMarksError(null);
    }
  }, [activeSubmission?.id]);

  const handleSaveTraditional = (publishNow = false, moveToNext = false) => {
    if (!activeSubmission || !assignment) return;

    const numMarks = Number(marksInput);
    if (isNaN(numMarks) || marksInput.trim() === '') {
      setMarksError('Marks must be a valid number');
      return;
    }
    if (numMarks < 0 || numMarks > assignment.maxMarks) {
      setMarksError(`Marks must be between 0 and ${assignment.maxMarks}`);
      return;
    }

    setMarksError(null);
    onSaveEvaluation(activeSubmission.id, numMarks, feedbackInput, publishNow);

    if (moveToNext && selectedIndex < relevantSubmissions.length - 1) {
      setSelectedIndex((prev) => prev + 1);
    }
  };

  // Save interactive attempt grading
  const handleSaveInteractiveGrade = async (publishNow = false) => {
    if (!selectedAttemptId || !attemptDetail) return;
    setIsSavingAttemptGrade(true);
    try {
      const answersPayload = Object.entries(attemptScores).map(([qId, s]) => ({
        questionId: qId,
        manualMarks: Number(s.marks) || 0,
        feedback: s.feedback,
      }));

      await api.gradeTeacherAttempt(selectedAttemptId, answersPayload, publishNow);
      await loadGlobalData();
      const updated = await api.getTeacherAttemptDetail(selectedAttemptId);
      setAttemptDetail(updated);
      onRefreshData?.();
      alert(publishNow ? 'Grade published to candidate!' : 'Evaluation draft saved.');
    } catch (err: any) {
      alert(`Grading failed: ${err.message}`);
    } finally {
      setIsSavingAttemptGrade(false);
    }
  };

  // Calculate submission metrics for each assignment block
  const getAssignmentStats = (a: MockAssignment) => {
    // 1. Enrolled students for this course (case-insensitive & id matching)
    const normalizedCourseCode = (a.courseCode || '').trim().toLowerCase();
    const courseStudents = students.filter((s: any) =>
      s.courses?.some((c: any) =>
        (c.code && c.code.trim().toLowerCase() === normalizedCourseCode) ||
        (c.id && c.id === (a as any).courseId)
      )
    );
    // Real course cohort: match enrolled students or total teacher students (default 2), NEVER 24 fallback
    const totalEnrolled =
      courseStudents.length > 0 ? courseStudents.length : students.length > 0 ? students.length : 2;

    // 2. PDF submissions
    const pdfSubs = submissions.filter((s) => s.assignmentId === a.id);
    const pdfStudentIds = new Set(pdfSubs.map((s) => s.studentId));

    // 3. Online exam attempts (excluding in_progress)
    const onlineAttempts = allAttempts.filter(
      (att) => att.assignment_id === a.id && att.status !== 'in_progress'
    );
    const onlineStudentIds = new Set(onlineAttempts.map((att) => att.student_id));

    // 4. Unique submitted students across both formats
    const uniqueSubmitted = new Set([...pdfStudentIds, ...onlineStudentIds]);
    const submittedCount = uniqueSubmitted.size;
    const cohort = Math.max(totalEnrolled, submittedCount);
    const notSubmittedCount = Math.max(0, cohort - submittedCount);

    return {
      submittedCount,
      notSubmittedCount,
      totalEnrolled: cohort,
      pdfCount: pdfSubs.length,
      onlineCount: onlineAttempts.length,
    };
  };

  // Drilldown to single assignment from card
  const handleSelectAssignment = (asgId: string) => {
    setSelectedAsgId(asgId);
    const targetAsg = assignments.find((a) => a.id === asgId);
    if (targetAsg?.deliveryMode === 'interactive') {
      setReviewMode('interactive');
    } else {
      setReviewMode('traditional');
    }
    setViewMode('single_assignment');
  };

  // Build unified submissions list across all assignments
  const allUnifiedSubmissions: UnifiedSubmissionItem[] = [
    // PDF Submissions
    ...submissions.map((sub) => {
      const asg = assignments.find((a) => a.id === sub.assignmentId);
      return {
        id: sub.id,
        submissionType: 'pdf' as const,
        assignmentId: sub.assignmentId,
        assignmentTitle: asg?.title || 'Coursework Assignment',
        courseCode: asg?.courseCode || 'CCP-401',
        studentId: sub.studentId,
        studentName: sub.studentName,
        studentEmail: students.find((s) => s.id === sub.studentId)?.email,
        submittedAt: sub.submittedAt,
        status: (sub.evaluation?.publishedAt
          ? 'graded'
          : sub.isLate
          ? 'late'
          : 'submitted') as any,
        marks: sub.evaluation?.marks,
        maxMarks: asg?.maxMarks || 100,
        isLate: sub.isLate,
        filename: sub.filename,
        rawSubmission: sub,
      };
    }),
    // Online Exam Attempts (submitted or evaluated)
    ...allAttempts
      .filter((att) => att.status !== 'in_progress')
      .map((att) => {
        const asg = assignments.find((a) => a.id === att.assignment_id);
        return {
          id: att.attempt_id,
          submissionType: 'interactive' as const,
          assignmentId: att.assignment_id,
          assignmentTitle: att.assignment_title || asg?.title || 'Interactive Assessment',
          courseCode: att.course_code || asg?.courseCode || 'CCP-401',
          studentId: att.student_id,
          studentName: att.student_name,
          studentEmail: att.student_email,
          submittedAt: att.submitted_at || att.started_at,
          status: (att.status === 'evaluated' ? 'graded' : 'submitted') as any,
          marks: att.total_marks,
          maxMarks: att.max_marks || asg?.maxMarks || 50,
          attemptId: att.attempt_id,
        };
      }),
  ].sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

  // Filter unified submissions
  const filteredUnifiedSubmissions = allUnifiedSubmissions.filter((item) => {
    const matchesSearch =
      unifiedSearch === '' ||
      item.studentName.toLowerCase().includes(unifiedSearch.toLowerCase()) ||
      item.assignmentTitle.toLowerCase().includes(unifiedSearch.toLowerCase()) ||
      item.courseCode.toLowerCase().includes(unifiedSearch.toLowerCase()) ||
      (item.studentEmail && item.studentEmail.toLowerCase().includes(unifiedSearch.toLowerCase()));

    const matchesCourse =
      unifiedCourseFilter === 'all' || item.courseCode === unifiedCourseFilter;

    const matchesType =
      unifiedTypeFilter === 'all' || item.submissionType === unifiedTypeFilter;

    const matchesStatus =
      unifiedStatusFilter === 'all'
        ? true
        : unifiedStatusFilter === 'graded'
        ? item.status === 'graded'
        : item.status !== 'graded';

    return matchesSearch && matchesCourse && matchesType && matchesStatus;
  });

  // Drilldown from unified submission row
  const handleOpenUnifiedItem = (item: UnifiedSubmissionItem) => {
    setSelectedAsgId(item.assignmentId);
    if (item.submissionType === 'interactive') {
      setReviewMode('interactive');
      if (item.attemptId) {
        setSelectedAttemptId(item.attemptId);
      }
    } else {
      setReviewMode('traditional');
      const targetIdx = relevantSubmissions.findIndex((s) => s.id === item.id);
      setSelectedIndex(targetIdx >= 0 ? targetIdx : 0);
    }
    setViewMode('single_assignment');
  };

  // Traditional draft count
  const draftCount = relevantSubmissions.filter(
    (s) => s.evaluation && !s.evaluation.publishedAt
  ).length;

  return (
    <div className="space-y-6">
      {/* Top Header & View Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="space-y-1">
          {viewMode === 'single_assignment' ? (
            <div>
              <button
                type="button"
                onClick={() => setViewMode('all_assignments')}
                className="flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary transition-colors font-medium mb-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to All Assignments</span>
              </button>
              <h1 className="text-xl sm:text-2xl font-serif font-semibold text-text-primary">
                Reviewing: {assignment?.title}
              </h1>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <span className="text-xs text-text-secondary font-mono font-medium">
                  {assignment?.courseCode} · Max {assignment?.maxMarks} marks
                </span>
                <div className="flex items-center gap-1.5 pl-2 border-l border-border">
                  <label className="text-[11px] font-mono text-text-muted">Coursework:</label>
                  <select
                    value={assignment?.id}
                    onChange={(e) => {
                      handleSelectAssignment(e.target.value);
                      setSelectedAttemptId(null);
                      setSelectedIndex(0);
                    }}
                    className="text-xs font-mono font-semibold px-2.5 py-1 rounded-lg bg-surface border border-border text-text-primary focus:ring-1 focus:ring-forest dark:focus:ring-lavender outline-none cursor-pointer"
                  >
                    {assignments.map((a) => {
                      const stats = getAssignmentStats(a);
                      return (
                        <option key={a.id} value={a.id}>
                          {a.courseCode} · {a.title} ({stats.submittedCount} submitted)
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <button
                type="button"
                onClick={onBack}
                className="flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary transition-colors font-medium mb-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Dashboard</span>
              </button>
              <h1 className="text-xl sm:text-2xl font-serif font-semibold text-text-primary">
                Review Submissions
              </h1>
              <p className="text-xs text-text-secondary mt-0.5">
                Monitor coursework completion, evaluate submissions, and publish academic grades
              </p>
            </div>
          )}
        </div>

        {/* View Switcher Tabs Capsule */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface/80 border border-border/80 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('all_assignments')}
            className={clsx(
              'flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
              viewMode === 'all_assignments'
                ? 'bg-forest text-cream dark:bg-lavender dark:text-forest shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
            )}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>All Assignments ({assignments.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('all_submissions')}
            className={clsx(
              'flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
              viewMode === 'all_submissions'
                ? 'bg-forest text-cream dark:bg-lavender dark:text-forest shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
            )}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Submissions ({allUnifiedSubmissions.length})</span>
          </button>

          {viewMode === 'single_assignment' && (
            <div className="flex items-center gap-1 pl-2 border-l border-border/80">
              <button
                type="button"
                onClick={() => setReviewMode('traditional')}
                className={clsx(
                  'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                  reviewMode === 'traditional'
                    ? 'bg-forest/20 text-forest dark:bg-lavender/30 dark:text-lavender font-bold'
                    : 'text-text-secondary hover:text-text-primary'
                )}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>PDF ({relevantSubmissions.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setReviewMode('interactive')}
                className={clsx(
                  'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                  reviewMode === 'interactive'
                    ? 'bg-forest/20 text-forest dark:bg-lavender/30 dark:text-lavender font-bold'
                    : 'text-text-secondary hover:text-text-primary'
                )}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Online ({interactiveAttempts.length})</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: All Assignments Grid (Blocks matching Image 3 with Green / Red) */}
      {/* ========================================================================= */}
      {viewMode === 'all_assignments' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary font-mono">
              Coursework Portfolio · All Active Assignments ({assignments.length})
            </h2>
            <span className="text-xs font-mono text-text-muted">
              Click any block to inspect and grade submissions
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {assignments.map((asg) => {
              const stats = getAssignmentStats(asg);
              const isInteractive =
                (asg as any).deliveryMode === 'interactive' ||
                (asg as any).allowedTypes?.includes('interactive');
              const isUntimed =
                (asg as any).isTimed === false ||
                (asg as any).is_timed === 0 ||
                (asg as any).is_timed === false ||
                (asg as any).timeLimitMinutes === 0 ||
                (asg as any).courseworkType === 'assignment';

              return (
                <article
                  key={asg.id}
                  className="glass-panel glass-panel-hover flex flex-col justify-between p-5 rounded-2xl border border-border/80 shadow-xs transition-all hover:border-forest/40 dark:hover:border-lavender/40"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-forest/10 text-forest dark:bg-lavender/15 dark:text-lavender">
                          {asg.courseCode}
                        </span>
                        {isInteractive ? (
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-signal/15 text-signal font-bold uppercase border border-signal/30">
                            {isUntimed ? 'Online Assignment · Untimed' : 'Online Exam · Timed'}
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-surface text-text-muted font-bold uppercase border border-border">
                            PDF Upload
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono font-semibold text-text-muted">
                        Max {asg.maxMarks} M
                      </span>
                    </div>

                    <h4 className="font-serif font-semibold text-base text-text-primary line-clamp-2">
                      {asg.title}
                    </h4>

                    <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed">
                      {asg.description}
                    </p>

                    {/* Dual Live Submission Metrics on the SAME block: Green (Submitted) and Red (Not Submitted) */}
                    <div className="pt-3 pb-1 border-t border-border/60 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>{stats.submittedCount} Submitted</span>
                      </span>

                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        <span>{stats.notSubmittedCount} Not Submitted</span>
                      </span>

                      <span className="text-[11px] font-mono text-text-muted ml-auto">
                        {stats.totalEnrolled} Enrolled
                      </span>
                    </div>
                  </div>

                  {/* Card Footer with Deadline & Direct Action Button */}
                  <div className="pt-4 mt-4 border-t border-border flex items-center justify-between text-xs">
                    <DeadlineLabel deadlineAt={asg.deadlineAt} />
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleSelectAssignment(asg.id)}
                      className="text-xs font-medium cursor-pointer"
                    >
                      Review Submissions ({stats.submittedCount})
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: All Submissions Unified Feed (Irrespective of Assignment)         */}
      {/* ========================================================================= */}
      {viewMode === 'all_submissions' && (
        <section className="space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="p-4 rounded-2xl glass-nav border border-border/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={unifiedSearch}
                onChange={(e) => setUnifiedSearch(e.target.value)}
                placeholder="Search by student name, email, or coursework title..."
                className="w-full text-xs pl-9 pr-3 py-2 rounded-xl bg-surface border border-border text-text-primary outline-none focus:ring-2 focus:ring-forest/40 dark:focus:ring-lavender/40"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {/* Course Filter */}
              <select
                value={unifiedCourseFilter}
                onChange={(e) => setUnifiedCourseFilter(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-surface border border-border text-text-primary text-xs font-mono outline-none"
              >
                <option value="all">All Courses</option>
                {Array.from(new Set(assignments.map((a) => a.courseCode))).map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>

              {/* Delivery Type Filter */}
              <select
                value={unifiedTypeFilter}
                onChange={(e) => setUnifiedTypeFilter(e.target.value as any)}
                className="px-2.5 py-2 rounded-xl bg-surface border border-border text-text-primary text-xs font-mono outline-none"
              >
                <option value="all">All Delivery Modes</option>
                <option value="pdf">PDF Uploads</option>
                <option value="interactive">Online Exams</option>
              </select>

              {/* Grading Status Filter */}
              <select
                value={unifiedStatusFilter}
                onChange={(e) => setUnifiedStatusFilter(e.target.value as any)}
                className="px-2.5 py-2 rounded-xl bg-surface border border-border text-text-primary text-xs font-mono outline-none"
              >
                <option value="all">All Grading Status</option>
                <option value="pending">Pending Evaluation</option>
                <option value="graded">Graded & Published</option>
              </select>
            </div>
          </div>

          {/* Submissions Feed List */}
          {filteredUnifiedSubmissions.length === 0 ? (
            <div className="p-12 text-center bg-surface border border-border rounded-2xl shadow-xs space-y-2">
              <FileText className="w-8 h-8 text-text-muted mx-auto" />
              <p className="text-sm font-serif font-semibold text-text-primary">
                No submissions found matching your filters.
              </p>
              <p className="text-xs text-text-muted">
                Try clearing search terms or selecting all courses.
              </p>
            </div>
          ) : (
            <div className="bg-surface border border-border/80 rounded-2xl shadow-xs divide-y divide-border/60 overflow-hidden">
              <div className="p-3 bg-bg/80 border-b border-border/80 flex items-center justify-between text-xs font-mono font-semibold text-text-secondary uppercase">
                <span>Received Submissions ({filteredUnifiedSubmissions.length})</span>
                <span className="text-[11px] text-text-muted lowercase">Click any row to grade candidate</span>
              </div>

              {filteredUnifiedSubmissions.map((item) => {
                const isGraded = item.status === 'graded';
                return (
                  <div
                    key={`${item.submissionType}-${item.id}`}
                    onClick={() => handleOpenUnifiedItem(item)}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-forest/5 dark:hover:bg-lavender/5 cursor-pointer transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-text-primary text-sm">
                          {item.studentName}
                        </span>
                        {item.studentEmail && (
                          <span className="text-[11px] font-mono text-text-muted hidden sm:inline">
                            · {item.studentEmail}
                          </span>
                        )}
                        <span
                          className={clsx(
                            'text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase',
                            item.submissionType === 'interactive'
                              ? 'bg-signal/15 text-signal border border-signal/30'
                              : 'bg-surface text-text-muted border border-border'
                          )}
                        >
                          {item.submissionType === 'interactive' ? 'Online Exam' : 'PDF'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-text-secondary">
                        <span className="font-mono font-bold text-forest dark:text-lavender">
                          {item.courseCode}
                        </span>
                        <span>·</span>
                        <span className="truncate max-w-xs sm:max-w-md font-medium text-text-primary">
                          {item.assignmentTitle}
                        </span>
                        {item.filename && (
                          <span className="text-[11px] font-mono text-text-muted hidden md:inline">
                            ({item.filename})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                      <div className="text-right">
                        <div className="flex items-center gap-1.5 justify-end">
                          {item.isLate && <StatusBadge status="late" />}
                          {isGraded ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                              <CheckCircle2 className="w-3 h-3" />
                              {item.marks} / {item.maxMarks} M
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                              <Clock className="w-3 h-3" />
                              Pending Review
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-mono text-text-muted block mt-0.5">
                          {new Date(item.submittedAt).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenUnifiedItem(item);
                        }}
                        className="text-xs font-medium cursor-pointer"
                      >
                        {isGraded ? 'Review Grade' : 'Grade Now →'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ========================================================================= */}
      {/* VIEW 3: Single Assignment Detailed Review & Grading Drawer               */}
      {/* ========================================================================= */}
      {viewMode === 'single_assignment' && (
        <>
          {/* Traditional PDF Uploads View */}
          {reviewMode === 'traditional' && (
            <>
              {draftCount > 0 && (
                <div className="flex justify-end">
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Send className="w-4 h-4" />}
                    onClick={() => onPublishAllGrades(assignment.id)}
                  >
                    Publish All Draft Grades ({draftCount} Ready)
                  </Button>
                </div>
              )}

              {relevantSubmissions.length === 0 ? (
                <div className="p-12 text-center bg-surface border border-border rounded-xl shadow-xs">
                  <p className="text-sm font-serif text-text-primary">No PDF submissions have been received yet for this assignment.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left Column: Submissions Table */}
                  <div className="lg:col-span-5 bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
                    <div className="p-3 bg-bg border-b border-border flex items-center justify-between text-xs font-semibold">
                      <span className="text-text-secondary uppercase tracking-wider">Submissions ({relevantSubmissions.length})</span>
                      <span className="font-mono text-text-muted text-[11px]">Use J / K keys</span>
                    </div>

                    <div className="divide-y divide-border max-h-[600px] overflow-y-auto">
                      {relevantSubmissions.map((sub, idx) => {
                        const isSelected = idx === selectedIndex;
                        const isGraded = Boolean(sub.evaluation);
                        const isPublished = Boolean(sub.evaluation?.publishedAt);

                        return (
                          <div
                            key={sub.id}
                            onClick={() => setSelectedIndex(idx)}
                            className={clsx(
                              'p-3 cursor-pointer transition-all flex items-center justify-between text-xs',
                              isSelected
                                ? 'bg-forest/10 border-l-4 border-l-forest dark:bg-lavender/15 dark:border-l-lavender'
                                : 'hover:bg-bg/60 border-l-4 border-l-transparent'
                            )}
                          >
                            <div className="space-y-1 min-w-0 pr-2">
                              <p className="font-medium text-text-primary truncate">{sub.studentName}</p>
                              <p className="text-[11px] text-text-muted font-mono truncate">
                                {sub.filename} (v{sub.latestVersion})
                              </p>
                            </div>

                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <div className="flex items-center gap-1.5">
                                {sub.isLate && <StatusBadge status="late" />}
                                {isPublished ? (
                                  <StatusBadge status="published" label={`${sub.evaluation?.marks} pts`} />
                                ) : isGraded ? (
                                  <StatusBadge status="graded" label={`${sub.evaluation?.marks} (Draft)`} />
                                ) : (
                                  <StatusBadge status="submitted" />
                                )}
                              </div>
                              <span className="text-[10px] text-text-muted font-mono">
                                {new Date(sub.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right Column: Review & Grading Panel */}
                  {activeSubmission && (
                    <div className="lg:col-span-7 bg-surface border border-border rounded-xl shadow-xs p-6 space-y-6">
                      <div className="flex items-center justify-between p-4 bg-bg border border-border rounded-xl">
                        <div className="space-y-0.5">
                          <p className="text-xs text-text-muted">Candidate Submission</p>
                          <p className="text-base font-serif font-semibold text-text-primary">
                            {activeSubmission.studentName}
                          </p>
                          <p className="text-xs font-mono text-text-secondary">
                            {activeSubmission.filename} · {(activeSubmission.sizeBytes / (1024 * 1024)).toFixed(2)} MB · v{activeSubmission.latestVersion}
                          </p>
                        </div>

                        <Button
                          variant="secondary"
                          size="sm"
                          leftIcon={<Download className="w-4 h-4" />}
                          onClick={() =>
                            triggerBrowserDownload(activeSubmission.s3Key, activeSubmission.filename)
                          }
                        >
                          Download File
                        </Button>
                      </div>

                      {activeSubmission.isLate && (
                        <div className="flex items-center gap-2 p-3 bg-danger-tint border border-danger/30 rounded text-xs text-danger font-medium">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>This submission was finalized after deadline and flagged as LATE.</span>
                        </div>
                      )}

                      <div className="space-y-4 pt-2">
                        <h3 className="text-sm font-serif font-semibold text-text-primary border-b border-border pb-2">
                          Instructor Evaluation & Feedback
                        </h3>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <label className="font-semibold text-text-secondary">
                              Score (out of {assignment?.maxMarks} marks)
                            </label>
                            {activeSubmission.evaluation?.publishedAt ? (
                              <span className="text-success font-medium flex items-center gap-1">
                                <CheckCircle className="w-3.5 h-3.5" /> Published to student
                              </span>
                            ) : (
                              <span className="text-text-muted font-mono">Draft (Hidden from candidate)</span>
                            )}
                          </div>

                          <input
                            type="number"
                            min="0"
                            max={assignment?.maxMarks}
                            value={marksInput}
                            onChange={(e) => setMarksInput(e.target.value)}
                            placeholder={`0 - ${assignment?.maxMarks}`}
                            className="w-full sm:w-48 px-3 py-2 bg-bg border border-border rounded-xl font-mono text-base text-text-primary outline-none focus:ring-2 focus:ring-signal"
                          />
                          {marksError && <p className="text-xs text-danger">{marksError}</p>}
                        </div>

                        <div className="space-y-1.5 text-xs">
                          <label className="font-semibold text-text-secondary">
                            Written Remarks & Marking Rubric Feedback
                          </label>
                          <textarea
                            rows={5}
                            value={feedbackInput}
                            onChange={(e) => setFeedbackInput(e.target.value)}
                            placeholder="Provide constructive, detailed academic evaluation comments..."
                            className="w-full px-3 py-2 bg-bg border border-border rounded-xl text-text-primary leading-relaxed outline-none focus:ring-2 focus:ring-signal"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleSaveTraditional(false, false)}
                          >
                            Save Draft
                          </Button>

                          <Button
                            variant="primary"
                            size="sm"
                            leftIcon={<Send className="w-4 h-4" />}
                            onClick={() => handleSaveTraditional(true, false)}
                          >
                            Publish This Grade
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* Online Interactive Assessment Attempts View */}
          {reviewMode === 'interactive' && (
            <div className="space-y-6">
              {interactiveAttempts.length === 0 ? (
                <div className="p-12 text-center bg-surface border border-border rounded-xl shadow-xs">
                  <p className="text-sm font-serif text-text-primary">
                    No interactive online assessment attempts recorded yet for this coursework.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left Column: Attempt Roster */}
                  <div className="lg:col-span-4 bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
                    <div className="p-3 bg-bg border-b border-border flex items-center justify-between text-xs font-semibold">
                      <span className="uppercase text-text-secondary">Candidate Attempts ({interactiveAttempts.length})</span>
                      <span className="font-mono text-[10px] text-text-muted">
                        {assignment?.courseworkType === 'assignment' ? 'Online Assignments' : 'Online Exams'}
                      </span>
                    </div>

                    <div className="divide-y divide-border max-h-[600px] overflow-y-auto">
                      {interactiveAttempts.map((att) => {
                        const isSelected = att.attempt_id === selectedAttemptId;
                        return (
                          <div
                            key={att.attempt_id}
                            onClick={() => setSelectedAttemptId(att.attempt_id)}
                            className={clsx(
                              'p-3 cursor-pointer transition-all flex items-center justify-between text-xs',
                              isSelected
                                ? 'bg-forest/10 border-l-4 border-l-forest dark:bg-lavender/15 dark:border-l-lavender'
                                : 'hover:bg-bg/60 border-l-4 border-l-transparent'
                            )}
                          >
                            <div className="space-y-1 min-w-0 pr-2">
                              <p className="font-medium text-text-primary truncate">{att.student_name}</p>
                              <p className="text-[10px] text-text-muted font-mono truncate">{att.student_email}</p>
                            </div>

                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span
                                className={clsx(
                                  'text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase',
                                  att.status === 'evaluated'
                                    ? 'bg-success-tint text-success'
                                    : att.status === 'submitted'
                                    ? 'bg-signal/15 text-signal'
                                    : 'bg-warning-tint text-warning-text'
                                )}
                              >
                                {att.status}
                              </span>
                              <span className="text-[10px] text-text-muted font-mono">
                                {att.submitted_at
                                  ? new Date(att.submitted_at).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : 'In Progress'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right Column: Detailed Attempt Review Drawer */}
                  {attemptDetail && (
                    <div className="lg:col-span-8 bg-surface border border-border rounded-xl shadow-xs p-6 space-y-6">
                      {/* Attempt Header & Cryptographic Seal */}
                      <div className="p-4 bg-bg border border-border rounded-xl space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <span className="text-[10px] font-mono uppercase text-text-muted block">Student Candidate</span>
                            <h3 className="font-serif font-bold text-base text-text-primary">
                              {attemptDetail.attempt?.student_name}
                            </h3>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="px-3 py-1.5 rounded-xl bg-forest/10 dark:bg-lavender/20 text-forest dark:text-lavender font-mono font-bold text-xs flex items-center gap-1.5 border border-forest/20 dark:border-lavender/30">
                              <span>Evaluated Total:</span>
                              <span className="text-sm font-extrabold">
                                {Object.values(attemptScores).reduce((sum, s) => sum + (Number(s.marks) || 0), 0)}
                              </span>
                              <span className="text-text-muted">
                                / {(attemptDetail.questions || []).reduce((sum: number, q: any) => sum + Number(q.marks || 0), 0) || assignment?.maxMarks || 50} Marks
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] font-mono uppercase text-text-muted block">Status</span>
                              <span className="font-mono text-xs font-bold capitalize text-forest dark:text-lavender">
                                {attemptDetail.attempt?.status}
                              </span>
                            </div>
                          </div>
                        </div>

                        {attemptDetail.attempt?.attempt_seal && (
                          <div className="p-2 rounded bg-surface border border-border text-[11px] font-mono text-text-muted flex items-center justify-between">
                            <span>Attempt Seal: <strong className="text-text-primary select-all">{attemptDetail.attempt.attempt_seal}</strong></span>
                            <span className="text-success flex items-center gap-1 font-bold">
                              <Shield className="w-3 h-3" /> Sealed
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Question Breakdown with Side-by-Side Student Answer & Rubric */}
                      <div className="space-y-6">
                        <h4 className="font-serif font-bold text-sm text-text-primary border-b border-border pb-2">
                          Question-Wise Assessment & Rubric Verification
                        </h4>

                        {(attemptDetail.questions || []).map((q: any) => {
                          const scoreState = attemptScores[q.id] || {
                            marks: q.manualMarks ?? (q.autoGradedMarks ?? 0),
                            feedback: q.teacherFeedback || '',
                          };

                          return (
                            <div key={q.id} className="p-4 rounded-xl bg-surface border border-border space-y-3">
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender">
                                    Q{q.questionOrder}
                                  </span>
                                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-surface border border-border">
                                    {q.questionType.replace('_', ' ')}
                                  </span>
                                </div>

                                <div className="flex items-center gap-2">
                                  {q.autoGradedMarks !== null && q.autoGradedMarks !== undefined && (
                                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-success-tint text-success font-semibold">
                                      Auto Score: {q.autoGradedMarks} M
                                    </span>
                                  )}
                                  <span className="text-xs font-mono font-bold">Max: {q.marks} M</span>
                                </div>
                              </div>

                              {/* Question text */}
                              <p className="font-serif text-xs sm:text-sm text-text-primary leading-relaxed font-medium">
                                {q.questionText}
                              </p>

                              {/* Student Answer & Answer Key Side-by-Side */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 text-xs">
                                {/* Candidate's Response */}
                                <div className="p-3 rounded-lg bg-bg border border-border space-y-1">
                                  <span className="font-mono text-[10px] uppercase text-text-muted font-bold block">
                                    Candidate's Response:
                                  </span>
                                  <div className="font-sans text-text-primary whitespace-pre-wrap">
                                    {q.studentAnswer !== null && q.studentAnswer !== undefined
                                      ? typeof q.studentAnswer === 'object'
                                        ? JSON.stringify(q.studentAnswer, null, 2)
                                        : String(q.studentAnswer)
                                      : <em className="text-text-muted">Unanswered</em>}
                                  </div>
                                </div>

                                {/* Official Answer Key & Rubric */}
                                <div className="p-3 rounded-lg bg-bg border border-border space-y-1">
                                  <span className="font-mono text-[10px] uppercase text-text-muted font-bold block">
                                    Canonical Key & Rubric:
                                  </span>
                                  <div className="font-sans text-text-secondary whitespace-pre-wrap">
                                    {q.answerKey ? (
                                      typeof q.answerKey === 'object' ? JSON.stringify(q.answerKey, null, 2) : String(q.answerKey)
                                    ) : 'N/A'}
                                    {q.markingRubric && (
                                      <p className="text-[11px] text-signal dark:text-lavender pt-1 font-mono">
                                        Rubric: {q.markingRubric}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Marks Input & Feedback per question */}
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                                <div className="space-y-1">
                                  <label className="text-[11px] font-mono text-text-muted block">Assigned Marks:</label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={q.marks}
                                    value={scoreState.marks}
                                    onChange={(e) => {
                                      const val = parseFloat(e.target.value) || 0;
                                      setAttemptScores({
                                        ...attemptScores,
                                        [q.id]: { ...scoreState, marks: val },
                                      });
                                    }}
                                    className="w-full text-xs font-mono font-bold p-2 rounded-lg bg-bg border border-border text-text-primary"
                                  />
                                </div>

                                <div className="sm:col-span-2 space-y-1">
                                  <label className="text-[11px] font-mono text-text-muted block">Question Remarks:</label>
                                  <input
                                    type="text"
                                    value={scoreState.feedback}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setAttemptScores({
                                        ...attemptScores,
                                        [q.id]: { ...scoreState, feedback: val },
                                      });
                                    }}
                                    placeholder="Remarks on accuracy, clarity, or partial credit..."
                                    className="w-full text-xs p-2 rounded-lg bg-bg border border-border text-text-primary"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Bottom Save & Publish Controls */}
                      <div className="flex items-center justify-between pt-4 border-t border-border">
                        <Button
                          variant="secondary"
                          size="sm"
                          isLoading={isSavingAttemptGrade}
                          onClick={() => handleSaveInteractiveGrade(false)}
                        >
                          Save Evaluation Draft
                        </Button>

                        <Button
                          variant="primary"
                          size="sm"
                          isLoading={isSavingAttemptGrade}
                          onClick={() => handleSaveInteractiveGrade(true)}
                          leftIcon={<Send className="w-3.5 h-3.5" />}
                        >
                          Publish Final Evaluation
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
