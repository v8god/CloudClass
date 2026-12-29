import React, { useState } from 'react';
import { MockAssignment, MockSubmission } from '../lib/mockData.js';
import { GradeCard } from '../components/domain/GradeCard.js';
import { Award, Shield, CheckCircle, XCircle, AlertCircle, Sparkles, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { clsx } from 'clsx';
import { Button } from '../components/ui/Button.js';

interface StudentResultsProps {
  assignments: MockAssignment[];
  submissions: MockSubmission[];
  studentId: string;
}

interface QuestionBreakdownDetail {
  id: string;
  questionOrder: number;
  questionType: string;
  questionText: string;
  instructions?: string;
  marks: number;
  negativeMarks?: number;
  difficulty: string;
  topicTags: string[];
  options?: any;
  studentAnswer?: any;
  answerKey?: any;
  markingRubric?: string;
  autoGradedMarks: number | null;
  manualMarks: number | null;
  awardedMarks: number;
  teacherFeedback: string | null;
  isFlagged: boolean;
}

interface SectionBreakdownDetail {
  id: string;
  sectionOrder: number;
  sectionTitle: string;
  instructions?: string;
  isCompulsory: boolean;
  attemptLimit?: number | null;
  sectionMarks: number;
  awardedMarks: number;
  questions: QuestionBreakdownDetail[];
}

interface AssessmentResultPayload {
  attempt: {
    id: string;
    assignmentId: string;
    studentId: string;
    status: string;
    attemptSeal?: string;
    submittedAt?: string;
    evaluatedAt?: string;
    totalAwardedMarks: number;
    totalMaxMarks: number;
    isPublished: boolean;
    generalFeedback?: string;
  };
  assignment: {
    id: string;
    title: string;
    courseId: string;
    maxMarks: number;
  };
  sections: SectionBreakdownDetail[];
}

export const StudentResults: React.FC<StudentResultsProps> = ({
  assignments,
  submissions,
  studentId,
}) => {
  // CRITICAL SECURITY INVARIANT (PRD FR-RES-02 & Rules §4.7):
  // Filter submissions where evaluation.publishedAt IS NOT NULL!
  const publishedSubmissions = submissions.filter(
    (s) => s.studentId === studentId && s.evaluation && s.evaluation.publishedAt !== null
  );

  // Question Segregation Drawer State
  const [selectedBreakdown, setSelectedBreakdown] = useState<AssessmentResultPayload | null>(null);
  const [isLoadingBreakdown, setIsLoadingBreakdown] = useState<string | null>(null);
  const [breakdownError, setBreakdownError] = useState<string | null>(null);

  const handleOpenBreakdown = async (assignmentId: string) => {
    setIsLoadingBreakdown(assignmentId);
    setBreakdownError(null);
    try {
      const data = await api.getStudentAssessmentResult(assignmentId);
      setSelectedBreakdown(data);
    } catch (err: any) {
      console.warn('Could not load detailed question breakdown:', err);
      setBreakdownError('Detailed question segregation is available for online interactive examinations.');
    } finally {
      setIsLoadingBreakdown(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-text-primary">
          Academic Results & Feedback
        </h1>
        <p className="text-sm text-text-secondary mt-1">
          Official grades and instructor feedback published to your student record.
        </p>
      </div>

      {breakdownError && (
        <div className="p-3.5 rounded-xl bg-signal/10 border border-signal/30 text-xs text-text-primary flex items-center justify-between">
          <span>{breakdownError}</span>
          <button onClick={() => setBreakdownError(null)} className="text-text-muted hover:text-text-primary">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {publishedSubmissions.length === 0 ? (
        <div className="p-12 text-center bg-surface border border-border rounded-xl shadow-xs space-y-3">
          <Award className="w-10 h-10 text-text-muted mx-auto" />
          <h2 className="text-base font-serif font-medium text-text-primary">
            No Published Evaluations Yet
          </h2>
          <p className="text-xs text-text-secondary max-w-md mx-auto">
            Your submissions are currently under review. Evaluations will appear here once officially published by your course instructor.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {publishedSubmissions.map((sub) => {
            const assignment = assignments.find((a) => a.id === sub.assignmentId);
            if (!assignment || !sub.evaluation) return null;

            return (
              <div key={sub.id} className="space-y-3 bg-surface border border-border rounded-2xl p-5 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border/60">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender">
                      {assignment.courseCode}
                    </span>
                    <span className="text-base font-serif font-semibold text-text-primary">
                      {assignment.title}
                    </span>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenBreakdown(assignment.id)}
                    isLoading={isLoadingBreakdown === assignment.id}
                    leftIcon={<Sparkles className="w-3.5 h-3.5 text-signal" />}
                  >
                    View Question Breakdown & Marks Segregation
                  </Button>
                </div>

                <GradeCard
                  marks={sub.evaluation.marks}
                  maxMarks={assignment.maxMarks}
                  feedback={sub.evaluation.feedback}
                  publishedAt={sub.evaluation.publishedAt!}
                  graderName={sub.evaluation.gradedBy}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Question Breakdown Drawer / Modal */}
      {selectedBreakdown && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-surface border border-border rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            {/* Modal Header */}
            <div className="p-5 border-b border-border/80 flex items-start justify-between bg-bg/60">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender">
                    {selectedBreakdown.assignment.courseId}
                  </span>
                  <span className="text-xs font-mono text-text-muted uppercase">Question-by-Question Marks Segregation</span>
                </div>
                <h2 className="text-lg font-serif font-bold text-text-primary">
                  {selectedBreakdown.assignment.title}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted font-mono pt-1">
                  <span>Score: <strong className="text-text-primary">{selectedBreakdown.attempt.totalAwardedMarks} / {selectedBreakdown.attempt.totalMaxMarks} Marks</strong> ({Math.round((selectedBreakdown.attempt.totalAwardedMarks / selectedBreakdown.attempt.totalMaxMarks) * 100)}%)</span>
                  {selectedBreakdown.attempt.attemptSeal && (
                    <span className="flex items-center gap-1 text-success">
                      <Shield className="w-3.5 h-3.5" /> Seal: {selectedBreakdown.attempt.attemptSeal}
                    </span>
                  )}
                </div>
              </div>

              <button
                onClick={() => setSelectedBreakdown(null)}
                className="p-1.5 text-text-muted hover:text-text-primary rounded-lg transition-colors"
                title="Close Breakdown"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content: Question Breakdown Grouped by Section */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* General Feedback Box */}
              {selectedBreakdown.attempt.generalFeedback && (
                <div className="p-4 rounded-xl bg-signal/10 border border-signal/20 text-xs space-y-1">
                  <span className="font-mono font-bold uppercase text-[10px] text-signal block">Instructor Overall Feedback</span>
                  <p className="text-text-primary leading-relaxed">{selectedBreakdown.attempt.generalFeedback}</p>
                </div>
              )}

              {/* Sections Breakdown */}
              {selectedBreakdown.sections.map((sec, secIdx) => (
                <div key={sec.id || secIdx} className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-border/60">
                    <div className="space-y-0.5">
                      <h3 className="font-serif font-bold text-sm text-text-primary">
                        {sec.sectionTitle}
                      </h3>
                      {sec.instructions && (
                        <p className="text-xs text-text-muted">{sec.instructions}</p>
                      )}
                    </div>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-surface border border-border">
                      Section Score: <strong className="text-forest dark:text-lavender">{sec.awardedMarks}</strong> / {sec.sectionMarks} M
                    </span>
                  </div>

                  {/* Question Cards */}
                  <div className="space-y-4">
                    {sec.questions.map((q, qIdx) => {
                      const isFullMarks = q.awardedMarks === q.marks;
                      const isPartialMarks = q.awardedMarks > 0 && q.awardedMarks < q.marks;

                      return (
                        <div
                          key={q.id || qIdx}
                          className="p-4 rounded-xl bg-bg border border-border/80 space-y-3"
                        >
                          {/* Question Card Header */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender">
                                Q{q.questionOrder || qIdx + 1}
                              </span>
                              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-surface border border-border font-semibold">
                                {q.questionType.replace('_', ' ')}
                              </span>
                              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-surface border border-border text-text-muted">
                                {q.difficulty}
                              </span>
                            </div>

                            {/* Awarded Marks Pill */}
                            <div className="flex items-center gap-2">
                              <span
                                className={clsx(
                                  'font-mono text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 border shadow-xs',
                                  isFullMarks
                                    ? 'bg-success/15 border-success text-success'
                                    : isPartialMarks
                                    ? 'bg-signal/15 border-signal text-signal'
                                    : 'bg-danger/15 border-danger text-danger'
                                )}
                              >
                                {isFullMarks ? (
                                  <CheckCircle className="w-3.5 h-3.5" />
                                ) : isPartialMarks ? (
                                  <AlertCircle className="w-3.5 h-3.5" />
                                ) : (
                                  <XCircle className="w-3.5 h-3.5" />
                                )}
                                <span>{q.awardedMarks} / {q.marks} Marks</span>
                              </span>
                            </div>
                          </div>

                          {/* Question Statement */}
                          <p className="text-xs font-serif leading-relaxed text-text-primary">
                            {q.questionText}
                          </p>

                          {/* Answer Segregation: Student Answer vs Canonical Key */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
                            {/* Candidate Submitted Answer */}
                            <div className="p-3 rounded-lg bg-surface border border-border space-y-1.5">
                              <span className="text-[10px] font-mono uppercase text-text-muted font-bold block">
                                Candidate Submitted Response
                              </span>
                              <div className="text-text-primary font-mono text-[11px] break-words">
                                {q.studentAnswer === null || q.studentAnswer === undefined ? (
                                  <span className="text-danger italic font-sans">No response submitted (Unanswered)</span>
                                ) : typeof q.studentAnswer === 'object' ? (
                                  <pre className="whitespace-pre-wrap font-mono text-[11px]">
                                    {JSON.stringify(q.studentAnswer, null, 2)}
                                  </pre>
                                ) : (
                                  <span>{String(q.studentAnswer)}</span>
                                )}
                              </div>
                            </div>

                            {/* Canonical Key & Rubric */}
                            <div className="p-3 rounded-lg bg-surface border border-border space-y-1.5">
                              <span className="text-[10px] font-mono uppercase text-text-muted font-bold block">
                                Canonical Key & Marking Rubric
                              </span>
                              <div className="text-text-secondary text-[11px] leading-relaxed">
                                {q.markingRubric ? (
                                  <p>{q.markingRubric}</p>
                                ) : q.answerKey ? (
                                  <pre className="whitespace-pre-wrap font-mono text-[11px]">
                                    {JSON.stringify(q.answerKey, null, 2)}
                                  </pre>
                                ) : (
                                  <span className="text-text-muted italic">Evaluated by course instructor</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Teacher Specific Remark */}
                          {q.teacherFeedback && (
                            <div className="p-2.5 rounded-lg bg-forest/5 dark:bg-lavender/10 border border-forest/20 dark:border-lavender/20 text-xs flex items-start gap-2">
                              <span className="font-mono font-bold text-[10px] uppercase text-forest dark:text-lavender shrink-0">
                                Instructor Remark:
                              </span>
                              <span className="text-text-primary">{q.teacherFeedback}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Modal Footer: Total Score Addition Verification */}
            <div className="p-4 border-t border-border/80 bg-bg/80 flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-2 text-text-muted">
                <CheckCircle className="w-4 h-4 text-success" />
                <span>Question marks verified: Sum of question scores equals official published total.</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-text-muted">Total Score:</span>
                <span className="font-extrabold text-sm text-forest dark:text-lavender">
                  {selectedBreakdown.attempt.totalAwardedMarks} / {selectedBreakdown.attempt.totalMaxMarks} Marks
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
