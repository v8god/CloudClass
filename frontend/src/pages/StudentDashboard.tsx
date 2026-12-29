import React, { useState } from 'react';
import { MockAssignment, MockSubmission, MockCourse } from '../lib/mockData.js';
import { DeadlineLabel } from '../components/domain/DeadlineLabel.js';
import { StatusBadge, StatusType } from '../components/ui/StatusBadge.js';
import { Button } from '../components/ui/Button.js';
import { ArrowRight, BookOpen, CheckCircle2, Clock, Sparkles, Download } from 'lucide-react';
import { clsx } from 'clsx';
import { api } from '../lib/api.js';
import { downloadQuestionPaperPdf, QuestionPaperData } from '../components/domain/PdfQuestionPaper.js';

interface StudentDashboardProps {
  assignments: MockAssignment[];
  submissions: MockSubmission[];
  courses: MockCourse[];
  studentId: string;
  onOpenAssignment: (assignmentId: string) => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  assignments,
  submissions,
  courses,
  studentId,
  onOpenAssignment,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'submitted'>('all');
  const [downloadingAssignmentId, setDownloadingAssignmentId] = useState<string | null>(null);

  const handleDownloadPdfForAssignment = async (assignment: MockAssignment, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDownloadingAssignmentId(assignment.id);
    try {
      const canonical = await api.getCanonicalAssignment(assignment.id);
      if (canonical && Array.isArray(canonical.sections) && canonical.sections.length > 0) {
        const qpData: QuestionPaperData = {
          courseCode: canonical.course_code || assignment.courseCode,
          courseTitle: canonical.course_title || assignment.title,
          title: canonical.title || assignment.title,
          targetClass: canonical.target_class || 'Undergraduate',
          totalMarks: canonical.total_marks || canonical.max_marks || assignment.maxMarks || 100,
          timeLimitMinutes: 0, // Assignments are strictly untimed
          sections: canonical.sections.map((sec: any, sIdx: number) => ({
            sectionTitle: sec.sectionTitle || sec.section_title || `Section ${String.fromCharCode(65 + sIdx)}`,
            instructions: sec.instructions,
            sectionOrder: sec.sectionOrder || sec.section_order || sIdx + 1,
            sectionMarks: sec.sectionMarks || sec.section_marks || 20,
            isCompulsory: sec.isCompulsory ?? sec.is_compulsory,
            attemptLimit: sec.attemptLimit ?? sec.attempt_limit,
            questions: (sec.questions || []).map((q: any, qIdx: number) => ({
              questionOrder: q.questionOrder || q.question_order || qIdx + 1,
              questionType: q.questionType || q.question_type,
              questionText: q.questionText || q.question_text,
              instructions: q.instructions,
              marks: q.marks,
              options: q.options,
              codeConfig: q.codeConfig || q.code_config,
            })),
          })),
        };
        downloadQuestionPaperPdf(qpData);
      } else {
        const qpData: QuestionPaperData = {
          courseCode: assignment.courseCode,
          courseTitle: assignment.title,
          title: assignment.title,
          totalMarks: assignment.maxMarks,
          timeLimitMinutes: 0,
          sections: [
            {
              sectionTitle: 'Section A: Coursework Questions',
              sectionOrder: 1,
              sectionMarks: assignment.maxMarks,
              questions: [
                {
                  questionOrder: 1,
                  questionType: 'descriptive_essay',
                  questionText: assignment.description,
                  marks: assignment.maxMarks,
                },
              ],
            },
          ],
        };
        downloadQuestionPaperPdf(qpData);
      }
    } catch (err: any) {
      alert(`Could not download PDF: ${err.message}`);
    } finally {
      setDownloadingAssignmentId(null);
    }
  };

  // Enforce Course Enrollment Isolation: Only courses this student is explicitly enrolled in
  const enrolledCourseCodes = courses
    .filter((c) => c.enrolledStudentIds && c.enrolledStudentIds.includes(studentId))
    .map((c) => c.code);

  // Filter visible assignments (must be enrolled in the course AND published/scheduled)
  const now = Date.now();
  const visibleAssignments = assignments.filter((a) => {
    if (!enrolledCourseCodes.includes(a.courseCode)) return false;
    if (a.status === 'published') return true;
    if (a.status === 'scheduled' && a.publishAt && new Date(a.publishAt).getTime() <= now) return true;
    return false;
  });

  const getSubmissionForAssignment = (assignmentId: string) => {
    return submissions.find(
      (s) => s.assignmentId === assignmentId && s.studentId === studentId
    );
  };

  const getSubmissionStatus = (assignmentId: string): { status: StatusType; label?: string; version?: number } => {
    const sub = getSubmissionForAssignment(assignmentId);
    if (!sub) return { status: 'not_submitted' };
    if (sub.evaluation && sub.evaluation.publishedAt) {
      return { status: 'published', label: `Graded (${sub.evaluation.marks} pts)`, version: sub.latestVersion };
    }
    return sub.isLate
      ? { status: 'late', label: `Submitted (Late · v${sub.latestVersion})`, version: sub.latestVersion }
      : { status: 'submitted', label: `Submitted (v${sub.latestVersion})`, version: sub.latestVersion };
  };

  // Smart prioritization: Find upcoming unsubmitted assignments sorted by deadline ascending
  const pendingAssignments = visibleAssignments
    .filter((a) => !getSubmissionForAssignment(a.id))
    .sort((a, b) => new Date(a.deadlineAt).getTime() - new Date(b.deadlineAt).getTime());

  // Next due is the nearest pending unsubmitted assignment, or the next active deadline
  const nextDue = pendingAssignments[0] || visibleAssignments[0];
  const nextDueSubmission = nextDue ? getSubmissionForAssignment(nextDue.id) : null;
  const nextDueStatus = nextDue ? getSubmissionStatus(nextDue.id) : null;

  // Filter list
  const filteredAssignments = visibleAssignments.filter((a) => {
    const isSubmitted = Boolean(getSubmissionForAssignment(a.id));
    if (filterMode === 'pending') return !isSubmitted;
    if (filterMode === 'submitted') return isSubmitted;
    return true;
  });

  return (
    <div className="space-y-8 animate-seal-card">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-lavender/15 text-signal text-xs font-mono font-medium mb-2 border border-lavender/30">
            <Sparkles className="w-3.5 h-3.5 text-signal" />
            <span>Academic Portal · Verified S3 Storage</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-text-primary">
            Student Coursework & Submissions
          </h1>
          <p className="text-sm text-text-secondary mt-1 max-w-2xl">
            Track your coursework deadlines, upload revision receipts directly to private cloud storage, and view certified evaluations.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center bg-surface/80 backdrop-blur-md border border-border p-1 rounded-xl text-xs shadow-sm self-start sm:self-auto">
          <button
            onClick={() => setFilterMode('all')}
            className={clsx(
              'px-3 py-1.5 rounded-lg font-medium transition-all',
              filterMode === 'all'
                ? 'bg-forest text-cream shadow-sm'
                : 'text-text-muted hover:text-text-primary'
            )}
          >
            All ({visibleAssignments.length})
          </button>
          <button
            onClick={() => setFilterMode('pending')}
            className={clsx(
              'px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1',
              filterMode === 'pending'
                ? 'bg-forest text-cream shadow-sm'
                : 'text-text-muted hover:text-text-primary'
            )}
          >
            <Clock className="w-3 h-3" />
            <span>Pending ({pendingAssignments.length})</span>
          </button>
          <button
            onClick={() => setFilterMode('submitted')}
            className={clsx(
              'px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1',
              filterMode === 'submitted'
                ? 'bg-forest text-cream shadow-sm'
                : 'text-text-muted hover:text-text-primary'
            )}
          >
            <CheckCircle2 className="w-3 h-3" />
            <span>Submitted ({visibleAssignments.length - pendingAssignments.length})</span>
          </button>
        </div>
      </div>

      {/* Signature "Next Due" Hero Card */}
      {nextDue && (
        <section
          aria-labelledby="next-due-heading"
          className="glass-panel p-6 sm:p-8 relative overflow-hidden"
        >
          {/* Subtle decorative glow */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-lavender/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            <div className="space-y-3 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-md bg-forest/10 text-forest dark:bg-lavender/15 dark:text-lavender border border-forest/20 dark:border-lavender/30">
                  {nextDue.courseCode}
                </span>
                <span className="text-xs text-text-muted font-sans font-medium">
                  {nextDue.courseTitle}
                </span>
                {nextDueStatus && (
                  <StatusBadge status={nextDueStatus.status} label={nextDueStatus.label} />
                )}
                {nextDue.attachments && nextDue.attachments.length > 0 && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-sage/20 text-text-secondary border border-sage/40">
                    📎 {nextDue.attachments.length} Brief File{nextDue.attachments.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>

              <h2 id="next-due-heading" className="text-xl sm:text-2xl font-serif font-semibold text-text-primary">
                {nextDue.title}
              </h2>

              <p className="text-sm text-text-secondary line-clamp-2 leading-relaxed">
                {nextDue.description}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-mono">
                <DeadlineLabel deadlineAt={nextDue.deadlineAt} />
                <span className="text-border">|</span>
                <span className="text-text-muted">Max: {nextDue.maxMarks} marks</span>
                <span className="text-border">|</span>
                <span className="text-text-muted">Instructor: {nextDue.teacherName}</span>
              </div>
            </div>

            <div className="shrink-0 flex items-center gap-2">
              {nextDue.courseworkType !== 'exam' && (
                <Button
                  variant="secondary"
                  size="lg"
                  leftIcon={<Download className="w-4 h-4" />}
                  onClick={(e) => handleDownloadPdfForAssignment(nextDue, e)}
                  isLoading={downloadingAssignmentId === nextDue.id}
                  title="Download Assignment Question Paper as PDF"
                >
                  Download PDF
                </Button>
              )}
              <Button
                variant="primary"
                size="lg"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => onOpenAssignment(nextDue.id)}
                className="shadow-md"
              >
                {!nextDueSubmission
                  ? 'Submit Work'
                  : nextDueStatus?.status === 'published'
                  ? 'View Graded Result'
                  : `Another Submission (v${nextDueSubmission.latestVersion + 1})`}
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Full Assignments Roster */}
      <section aria-labelledby="all-assignments-heading" className="space-y-4">
        <h3
          id="all-assignments-heading"
          className="text-lg font-serif font-semibold text-text-primary flex items-center gap-2"
        >
          <BookOpen className="w-5 h-5 text-signal" />
          <span>Active Coursework Roster ({filteredAssignments.length})</span>
        </h3>

        {filteredAssignments.length === 0 ? (
          <div className="p-12 text-center glass-panel">
            <p className="text-sm text-text-secondary">No coursework matches the selected filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredAssignments.map((assignment) => {
              const sub = getSubmissionForAssignment(assignment.id);
              const statusInfo = getSubmissionStatus(assignment.id);

              return (
                <article
                  key={assignment.id}
                  className="glass-panel glass-panel-hover flex flex-col justify-between p-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-forest/10 text-forest dark:bg-lavender/15 dark:text-lavender">
                          {assignment.courseCode}
                        </span>
                        {((assignment as any).deliveryMode === 'interactive' || (assignment as any).allowedTypes?.includes('interactive')) && (
                          <span className={clsx(
                            'text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase border',
                            (assignment as any).courseworkType === 'exam' && (assignment as any).isTimed !== false
                              ? 'bg-signal/15 text-signal border-signal/30'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                          )}>
                            {(assignment as any).courseworkType === 'exam' && (assignment as any).isTimed !== false
                              ? 'Online Exam · Timed'
                              : 'Online Assignment · Untimed'}
                          </span>
                        )}
                      </div>
                      <StatusBadge status={statusInfo.status} label={statusInfo.label} />
                    </div>

                    <h4 className="font-serif font-semibold text-base text-text-primary line-clamp-2">
                      {assignment.title}
                    </h4>

                    <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed">
                      {assignment.description}
                    </p>

                    {assignment.attachments && assignment.attachments.length > 0 && (
                      <div className="text-[11px] font-mono text-signal flex items-center gap-1">
                        <span>📎 {assignment.attachments.length} attachment{assignment.attachments.length > 1 ? 's' : ''} available</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 mt-4 border-t border-border flex items-center justify-between text-xs">
                    <DeadlineLabel deadlineAt={assignment.deadlineAt} />
                    <div className="flex items-center gap-2">
                      {assignment.courseworkType !== 'exam' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          leftIcon={<Download className="w-3.5 h-3.5" />}
                          onClick={(e) => handleDownloadPdfForAssignment(assignment, e)}
                          isLoading={downloadingAssignmentId === assignment.id}
                          title="Download Assignment Question Paper as PDF"
                          className="text-xs"
                        >
                          PDF
                        </Button>
                      )}
                      <Button
                        variant={!sub ? 'secondary' : 'primary'}
                        size="sm"
                        onClick={() => onOpenAssignment(assignment.id)}
                        className="text-xs font-medium cursor-pointer"
                      >
                        {((assignment as any).deliveryMode === 'interactive' || (assignment as any).allowedTypes?.includes('interactive'))
                          ? (sub
                              ? ((assignment as any).courseworkType === 'exam' ? 'View Assessment' : 'View Assignment')
                              : ((assignment as any).courseworkType === 'exam' && (assignment as any).isTimed !== false
                                  ? 'Take Online Exam'
                                  : 'Solve Assignment'))
                          : (!sub
                            ? 'Submit Work'
                            : statusInfo.status === 'published'
                            ? 'View Result'
                            : 'Another Submission')}
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
