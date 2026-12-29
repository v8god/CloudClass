import React, { useState, useEffect, useRef } from 'react';
import {
  Clock,
  CheckCircle,
  Flag,
  ArrowLeft,
  ArrowRight,
  Shield,
  FileCheck,
  Send,
  RotateCcw,
  Download,
} from 'lucide-react';
import { clsx } from 'clsx';
import { Button } from '../components/ui/Button.js';
import { api } from '../lib/api.js';
import { downloadQuestionPaperPdf, QuestionPaperData } from '../components/domain/PdfQuestionPaper.js';

interface InteractiveAssessmentProps {
  assignmentId: string;
  studentId: string;
  studentName?: string;
  onExit: () => void;
  onSubmittedSuccess?: (seal: string) => void;
}

interface AssessmentQuestion {
  id: string;
  sectionId: string;
  assignmentId: string;
  questionOrder: number;
  questionType: string;
  questionText: string;
  instructions?: string;
  marks: number;
  negativeMarks?: number;
  difficulty: string;
  topicTags: string[];
  options?: any;
  codeConfig?: { language?: string; starter_code?: string };
}

interface AssessmentSection {
  id: string;
  sectionTitle: string;
  instructions?: string;
  sectionOrder: number;
  sectionMarks: number;
  isCompulsory: boolean;
  attemptLimit?: number | null;
}

export const InteractiveAssessment: React.FC<InteractiveAssessmentProps> = ({
  assignmentId,
  studentId: _studentId,
  studentName = 'Vasundhara Dixit',
  onExit,
  onSubmittedSuccess,
}) => {
  const [loading, setLoading] = useState(true);
  const [assignment, setAssignment] = useState<any>(null);
  const [sections, setSections] = useState<AssessmentSection[]>([]);
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [attemptId, setAttemptId] = useState<string>('');

  // Active navigation
  const [activeSectionId, setActiveSectionId] = useState<string>('');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);

  // Answers & flags: map from questionId -> { answer: any, isFlagged: boolean }
  const [answers, setAnswers] = useState<Record<string, { answer: any; isFlagged: boolean }>>({});
  const [visitedQuestionIds, setVisitedQuestionIds] = useState<Set<string>>(new Set());

  // Sync state
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<string>('Just now');

  // Examination timer
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Pre-submission review modal & completion seal
  const [showSubmitModal, setShowSubmitModal] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedSeal, setSubmittedSeal] = useState<string | null>(null);

  // Initialize assessment from backend
  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const res = await api.startAssessment(assignmentId);
        setAssignment(res.assignment);
        setSections(res.sections);
        setQuestions(res.questions);
        setAttemptId(res.attempt.id);

        const isExamAsg = Boolean(
          (res.assignment?.courseworkType === 'exam' || res.assignment?.coursework_type === 'exam') &&
          (res.assignment?.isTimed === true || res.assignment?.is_timed === 1) &&
          ((res.assignment?.timeLimitMinutes || 0) > 0 || (res.assignment?.time_limit_minutes || 0) > 0)
        );

        const remaining = isExamAsg
          ? (typeof res.attempt?.timeRemainingSeconds === 'number' && res.attempt.timeRemainingSeconds > 0
              ? res.attempt.timeRemainingSeconds
              : (res.assignment?.timeLimitMinutes || 45) * 60)
          : 0;
        setTimeRemainingSeconds(remaining);

        if (res.sections.length > 0) {
          setActiveSectionId(res.sections[0].id);
        }

        // Restore saved answers
        const initialAnswers: Record<string, { answer: any; isFlagged: boolean }> = {};
        for (const sa of res.savedAnswers || []) {
          initialAnswers[sa.questionId] = {
            answer: sa.studentAnswer,
            isFlagged: sa.isFlagged,
          };
        }
        setAnswers(initialAnswers);

        if (res.attempt.status === 'submitted' || res.attempt.status === 'evaluated') {
          setSubmittedSeal(res.attempt.attemptSeal || 'VERIFIED_SEAL');
        }
      } catch (err: any) {
        alert(`Failed to load assessment: ${err.message}`);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [assignmentId]);

  // Detect whether this coursework is an untimed practice assignment
  // Coursework is untimed by default unless explicitly a timed examination
  const isExam = Boolean(
    assignment &&
    (assignment.courseworkType === 'exam' || assignment.coursework_type === 'exam') &&
    (assignment.isTimed === true || assignment.is_timed === 1) &&
    ((assignment.timeLimitMinutes || 0) > 0 || (assignment.time_limit_minutes || 0) > 0)
  );
  const isUntimed = !isExam;

  // Countdown examination timer (only for timed tests/exams)
  useEffect(() => {
    if (submittedSeal || isUntimed) return;

    timerRef.current = setInterval(() => {
      setTimeRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleSubmitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [submittedSeal, isUntimed]);

  // Debounced autosave
  const triggerAutosave = async (questionId: string, answer: any, isFlagged: boolean) => {
    if (!attemptId || submittedSeal) return;
    setIsSyncing(true);
    try {
      await api.saveAssessmentAnswer(attemptId, questionId, answer, isFlagged, timeRemainingSeconds);
      setLastSyncedTime(new Date().toLocaleTimeString());
    } catch (err) {
      console.warn('Autosave failed:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  // Questions in current section
  const sectionQuestions = questions.filter((q) => q.sectionId === activeSectionId);
  const currentQuestion = sectionQuestions[currentQuestionIndex] || sectionQuestions[0];

  // Track visited questions for exam status palette
  useEffect(() => {
    if (currentQuestion?.id) {
      setVisitedQuestionIds((prev) => {
        if (prev.has(currentQuestion.id)) return prev;
        const next = new Set(prev);
        next.add(currentQuestion.id);
        return next;
      });
    }
  }, [currentQuestion?.id]);

  const [attemptLimitWarning, setAttemptLimitWarning] = useState<string | null>(null);

  const activeSection = sections.find((s) => s.id === activeSectionId);
  const isQuestionAnswered = (qid: string) => {
    const a = answers[qid]?.answer;
    return a !== null && a !== undefined && a !== '';
  };

  // Update answer for current question with attempt limit enforcement
  const handleAnswerChange = (val: any) => {
    if (!currentQuestion) return;

    // Check attempt limit if current section is optional
    if (activeSection && activeSection.isCompulsory === false && activeSection.attemptLimit) {
      const alreadyAnsweredCount = sectionQuestions.filter((q) => isQuestionAnswered(q.id)).length;
      const wasAlreadyAnswered = isQuestionAnswered(currentQuestion.id);

      // If answering a new question while already at limit
      if (!wasAlreadyAnswered && val !== null && val !== '' && alreadyAnsweredCount >= activeSection.attemptLimit) {
        setAttemptLimitWarning(
          `Section limit reached: Maximum ${activeSection.attemptLimit} of ${sectionQuestions.length} questions can be attempted in this section. Please clear an earlier answer to select this one.`
        );
        setTimeout(() => setAttemptLimitWarning(null), 6000);
        return;
      }
    }

    setAttemptLimitWarning(null);
    const currentFlag = answers[currentQuestion.id]?.isFlagged || false;
    const updated = {
      ...answers,
      [currentQuestion.id]: {
        answer: val,
        isFlagged: currentFlag,
      },
    };
    setAnswers(updated);
    triggerAutosave(currentQuestion.id, val, currentFlag);
  };

  // Toggle flag for review
  const handleToggleFlag = () => {
    if (!currentQuestion) return;
    const currentVal = answers[currentQuestion.id]?.answer ?? null;
    const nextFlag = !(answers[currentQuestion.id]?.isFlagged || false);
    const updated = {
      ...answers,
      [currentQuestion.id]: {
        answer: currentVal,
        isFlagged: nextFlag,
      },
    };
    setAnswers(updated);
    triggerAutosave(currentQuestion.id, currentVal, nextFlag);
  };

  // Clear answer
  const handleClearAnswer = () => {
    if (!currentQuestion) return;
    const currentFlag = answers[currentQuestion.id]?.isFlagged || false;
    const updated = {
      ...answers,
      [currentQuestion.id]: {
        answer: null,
        isFlagged: currentFlag,
      },
    };
    setAnswers(updated);
    triggerAutosave(currentQuestion.id, null, currentFlag);
  };

  // Submit assessment handler
  const handleSubmitExam = async () => {
    setIsSubmitting(true);
    try {
      const res = await api.submitAssessment(attemptId);
      setSubmittedSeal(res.attemptSeal);
      setShowSubmitModal(false);
      if (onSubmittedSuccess) onSubmittedSuccess(res.attemptSeal);
    } catch (err: any) {
      alert(`Submission failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Format timer
  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Statistics
  const totalQuestionsCount = questions.length;
  const answeredCount = Object.values(answers).filter((a) => a.answer !== null && a.answer !== undefined && a.answer !== '').length;
  const flaggedCount = Object.values(answers).filter((a) => a.isFlagged).length;
  const unansweredCount = Math.max(0, totalQuestionsCount - answeredCount);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 space-y-4 text-center">
        <div className="w-12 h-12 rounded-full border-4 border-signal border-t-transparent animate-spin" />
        <p className="font-serif font-semibold text-text-primary text-base">
          Initializing Secure Examination Arena...
        </p>
        <p className="text-xs text-text-muted font-mono">
          Verifying security role and synchronizing canonical question state.
        </p>
      </div>
    );
  }

  // Submitted Seal Screen
  if (submittedSeal) {
    return (
      <div className="max-w-2xl mx-auto p-8 text-center rounded-2xl glass-nav border border-success/40 shadow-xl space-y-6 animate-in fade-in zoom-in-95">
        <div className="w-16 h-16 rounded-full bg-success-tint border border-success/30 flex items-center justify-center mx-auto text-success">
          <CheckCircle className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h2 className="font-serif font-bold text-2xl text-text-primary">
            Assessment Sealed & Submitted
          </h2>
          <p className="text-xs text-text-secondary max-w-md mx-auto">
            Your responses have been cryptographically sealed and transmitted to the CloudClass evaluation pipeline. Objective questions have been auto-graded.
          </p>
        </div>

        {/* Cryptographic Seal Capsule */}
        <div className="p-4 rounded-xl bg-surface border border-border/80 text-left font-mono text-xs space-y-2">
          <div className="flex items-center justify-between text-[11px] text-text-muted">
            <span className="uppercase font-semibold">Cryptographic Attempt Seal</span>
            <span className="text-success font-bold flex items-center gap-1">
              <Shield className="w-3.5 h-3.5" /> Verified SHA-256
            </span>
          </div>
          <p className="p-2.5 rounded bg-bg border border-border text-text-primary text-[11px] break-all select-all font-mono font-medium">
            {submittedSeal}
          </p>
          <div className="flex items-center justify-between text-[10px] text-text-muted pt-1">
            <span>Student: {studentName}</span>
            <span>Recorded at: {new Date().toLocaleTimeString()}</span>
          </div>
        </div>

        <div className="pt-2">
          <Button variant="primary" onClick={onExit} rightIcon={<ArrowRight className="w-4 h-4" />}>
            Return to My Coursework
          </Button>
        </div>
      </div>
    );
  }

  const handleDownloadAssignmentPdf = () => {
    if (!assignment) return;
    try {
      const qpData: QuestionPaperData = {
        courseCode: assignment.course_code || assignment.courseCode || 'COURSE',
        courseTitle: assignment.course_title || assignment.title || 'Coursework Assignment',
        title: assignment.title,
        targetClass: assignment.target_class || 'Undergraduate',
        totalMarks: assignment.total_marks || assignment.maxMarks || 100,
        timeLimitMinutes: 0,
        sections: sections.map((sec, sIdx) => {
          const secQuestions = questions.filter((q) => q.sectionId === sec.id);
          return {
            sectionTitle: sec.sectionTitle || `Section ${String.fromCharCode(65 + sIdx)}`,
            instructions: sec.instructions,
            sectionOrder: sec.sectionOrder || sIdx + 1,
            sectionMarks: sec.sectionMarks || 20,
            isCompulsory: sec.isCompulsory,
            attemptLimit: sec.attemptLimit,
            questions: secQuestions.map((q, qIdx) => ({
              questionOrder: q.questionOrder || qIdx + 1,
              questionType: q.questionType,
              questionText: q.questionText,
              instructions: q.instructions,
              marks: q.marks,
              options: q.options,
              codeConfig: q.codeConfig,
            })),
          };
        }),
      };
      downloadQuestionPaperPdf(qpData);
    } catch (err: any) {
      alert(`Could not download PDF: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Distraction-Free Examination Bar */}
      <div className="sticky top-16 z-30 p-4 rounded-2xl glass-nav border border-border/80 shadow-md backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={onExit} leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
            Exit
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender">
                {assignment?.courseCode}
              </span>
              <h1 className="font-serif font-bold text-sm sm:text-base text-text-primary truncate max-w-sm sm:max-w-md">
                {assignment?.title}
              </h1>
            </div>
            <p className="text-[11px] text-text-muted">
              Student Candidate: <span className="font-medium text-text-primary">{studentName}</span>
            </p>
          </div>
        </div>

        {/* Center/Right Examination Controls */}
        <div className="flex items-center gap-4">
          {/* Real-Time Autosave Pill */}
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono text-text-muted px-2.5 py-1 rounded-full bg-surface border border-border">
            <span className={clsx('w-2 h-2 rounded-full', isSyncing ? 'bg-warning animate-ping' : 'bg-success')} />
            <span>{isSyncing ? 'Syncing...' : `Synced ${lastSyncedTime}`}</span>
          </div>

          {/* Countdown Timer vs Untimed Practice Badge */}
          {isUntimed ? (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleDownloadAssignmentPdf}
                leftIcon={<Download className="w-3.5 h-3.5" />}
                title="Download Question Paper as formatted PDF"
              >
                Download PDF
              </Button>
              <div
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-semibold bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 shadow-xs"
                title="Untimed Practice Assessment (Self-Paced / No Countdown)"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse" />
                <span>Untimed Practice</span>
              </div>
            </div>
          ) : (
            <div
              className={clsx(
                'flex items-center gap-2 px-3 py-1.5 rounded-xl font-mono text-sm font-bold border shadow-xs',
                timeRemainingSeconds < 300
                  ? 'bg-danger-tint border-danger/40 text-danger animate-pulse'
                  : 'bg-surface border-border text-text-primary'
              )}
              title="Time Remaining in Exam Session"
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>{formatTimer(timeRemainingSeconds)}</span>
            </div>
          )}

          {/* Submit Button */}
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowSubmitModal(true)}
            rightIcon={<Send className="w-3.5 h-3.5" />}
          >
            {isUntimed ? 'Submit Assignment Work' : 'Submit Assessment'}
          </Button>
        </div>
      </div>

      {/* Main Arena: Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Arena: Active Question Area (Cols 1-8) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Section Switcher Tabs */}
          <div className="flex items-center gap-2 p-1.5 rounded-xl glass-nav border border-border/80 overflow-x-auto">
            {sections.map((sec) => (
              <button
                key={sec.id}
                onClick={() => {
                  setActiveSectionId(sec.id);
                  setCurrentQuestionIndex(0);
                }}
                className={clsx(
                  'flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all',
                  activeSectionId === sec.id
                    ? 'bg-forest text-cream dark:bg-lavender dark:text-forest shadow-xs'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface'
                )}
              >
                <span>{sec.sectionTitle}</span>
                <span className="font-mono text-[10px] opacity-80">({sec.sectionMarks} M)</span>
              </button>
            ))}
          </div>

          {/* Attempt Limit Warning Banner */}
          {attemptLimitWarning && (
            <div className="p-3.5 rounded-xl bg-warning-tint border border-warning/50 text-warning-text text-xs font-mono font-medium flex items-center justify-between gap-2 animate-in fade-in">
              <span>{attemptLimitWarning}</span>
              <button type="button" onClick={() => setAttemptLimitWarning(null)} className="font-bold text-sm px-1.5 hover:opacity-75">×</button>
            </div>
          )}

          {/* Question Presentation Card */}
          {currentQuestion && (
            <div className="p-6 rounded-2xl glass-nav border border-border/80 shadow-xs space-y-6">
              {/* Question Metadata Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/60">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-xs px-2.5 py-1 rounded bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender">
                    Question {currentQuestion.questionOrder}
                  </span>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-surface border border-border font-semibold">
                    {currentQuestion.questionType.replace('_', ' ')}
                  </span>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender font-semibold">
                    {currentQuestion.difficulty}
                  </span>
                  {activeSection && (
                    <span className={clsx(
                      'text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold border',
                      activeSection.isCompulsory !== false
                        ? 'bg-signal/15 border-signal/40 text-signal'
                        : 'bg-warning-tint border-warning/40 text-warning-text'
                    )}>
                      {activeSection.isCompulsory !== false ? 'Compulsory' : `Attempt Limit: ${activeSection.attemptLimit || sectionQuestions.length}`}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold bg-surface px-2.5 py-1 rounded-md border border-border">
                    {currentQuestion.marks} Marks
                  </span>
                  <button
                    onClick={handleToggleFlag}
                    className={clsx(
                      'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors border',
                      answers[currentQuestion.id]?.isFlagged
                        ? 'bg-warning-tint border-warning/40 text-warning-text'
                        : 'bg-surface border-border text-text-muted hover:text-text-primary'
                    )}
                    title="Flag for later review"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>{answers[currentQuestion.id]?.isFlagged ? 'Flagged' : 'Flag'}</span>
                  </button>
                </div>
              </div>

              {/* Question Statement */}
              <div className="space-y-2">
                <p className="font-serif text-base sm:text-lg leading-relaxed text-text-primary font-medium whitespace-pre-line">
                  {currentQuestion.questionText && currentQuestion.questionText !== 'Question'
                    ? currentQuestion.questionText
                    : (currentQuestion.instructions || 'Question Statement')}
                </p>
                {currentQuestion.instructions && currentQuestion.questionText !== currentQuestion.instructions && (
                  <p className="text-xs text-text-muted italic">
                    Note: {currentQuestion.instructions}
                  </p>
                )}
              </div>

              {/* Dynamic Archetype Input Area */}
              <div className="pt-2">
                {/* 1. MCQ Single / Assertion Reason Selection */}
                {(currentQuestion.questionType === 'mcq_single' || currentQuestion.questionType === 'assertion_reason') && currentQuestion.options && Array.isArray(currentQuestion.options) && (
                  <div className="space-y-2.5">
                    {currentQuestion.options.map((opt: any, optIdx: number) => {
                      const isSelected = answers[currentQuestion.id]?.answer === opt.id;
                      return (
                        <div
                          key={opt.id || optIdx}
                          onClick={() => handleAnswerChange(opt.id)}
                          className={clsx(
                            'flex items-center gap-3 p-3.5 rounded-xl border text-xs sm:text-sm cursor-pointer transition-all',
                            isSelected
                              ? 'bg-signal/15 border-signal text-text-primary font-semibold shadow-xs'
                              : 'bg-surface/60 border-border text-text-secondary hover:bg-surface hover:border-border-strong'
                          )}
                        >
                          <span className={clsx(
                            'w-6 h-6 rounded-full flex items-center justify-center font-mono font-bold text-xs shrink-0',
                            isSelected ? 'bg-signal text-white' : 'bg-surface border border-border text-text-muted'
                          )}>
                            {String.fromCharCode(65 + optIdx)}
                          </span>
                          <span className="flex-1 leading-snug">{opt.text}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 2. MCQ Multiple Selection */}
                {currentQuestion.questionType === 'mcq_multiple' && currentQuestion.options && Array.isArray(currentQuestion.options) && (
                  <div className="space-y-2.5">
                    {currentQuestion.options.map((opt: any, optIdx: number) => {
                      const selectedIds: string[] = Array.isArray(answers[currentQuestion.id]?.answer)
                        ? answers[currentQuestion.id]?.answer
                        : [];
                      const isSelected = selectedIds.includes(opt.id);
                      return (
                        <div
                          key={opt.id || optIdx}
                          onClick={() => {
                            let next: string[];
                            if (isSelected) next = selectedIds.filter((id) => id !== opt.id);
                            else next = [...selectedIds, opt.id];
                            handleAnswerChange(next);
                          }}
                          className={clsx(
                            'flex items-center gap-3 p-3.5 rounded-xl border text-xs sm:text-sm cursor-pointer transition-all',
                            isSelected
                              ? 'bg-signal/15 border-signal text-text-primary font-semibold shadow-xs'
                              : 'bg-surface/60 border-border text-text-secondary hover:bg-surface hover:border-border-strong'
                          )}
                        >
                          <div className={clsx(
                            'w-5 h-5 rounded flex items-center justify-center text-xs shrink-0',
                            isSelected ? 'bg-signal text-white' : 'border border-border bg-surface'
                          )}>
                            {isSelected && <CheckCircle className="w-3.5 h-3.5" />}
                          </div>
                          <span className="font-mono font-bold text-xs text-text-muted">
                            ({String.fromCharCode(65 + optIdx)})
                          </span>
                          <span className="flex-1 leading-snug">{opt.text}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 3. True / False Selection */}
                {currentQuestion.questionType === 'true_false' && (
                  <div className="grid grid-cols-2 gap-4">
                    {['true', 'false'].map((val) => {
                      const isSelected = answers[currentQuestion.id]?.answer === val;
                      return (
                        <div
                          key={val}
                          onClick={() => handleAnswerChange(val)}
                          className={clsx(
                            'p-6 rounded-2xl border text-center cursor-pointer transition-all',
                            isSelected
                              ? 'bg-signal/15 border-signal text-text-primary font-bold shadow-xs'
                              : 'bg-surface/60 border-border text-text-secondary hover:bg-surface'
                          )}
                        >
                          <span className="capitalize text-base font-serif tracking-wide">
                            {val}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 4. Fill in the Blank / One Word */}
                {(currentQuestion.questionType === 'fill_blank' || currentQuestion.questionType === 'one_word') && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={answers[currentQuestion.id]?.answer || ''}
                      onChange={(e) => handleAnswerChange(e.target.value)}
                      placeholder="Type your answer here..."
                      className="w-full text-sm p-3.5 rounded-xl bg-surface/80 dark:bg-[#13221A] border border-border dark:border-[#2B4335] text-text-primary font-medium focus:ring-2 focus:ring-signal/40 focus:border-signal outline-none transition-all shadow-inner"
                    />
                    <p className="text-[11px] text-text-muted font-mono">
                      Evaluation is case-insensitive. Ensure precise terminology.
                    </p>
                  </div>
                )}

                {/* 5. Match the Following */}
                {currentQuestion.questionType === 'match_following' && currentQuestion.options?.pairs && (
                  <div className="space-y-3">
                    <p className="text-xs text-text-muted font-medium">Select the correct matching paradigm for each item:</p>
                    <div className="space-y-2">
                      {currentQuestion.options.pairs.map((pair: any) => {
                        const currentPairs = answers[currentQuestion.id]?.answer || {};
                        const currentSelection = currentPairs[pair.id] || '';
                        return (
                          <div key={pair.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 rounded-xl bg-surface border border-border">
                            <span className="font-semibold text-xs text-text-primary">{pair.left}</span>
                            <select
                              value={currentSelection}
                              onChange={(e) => {
                                const next = { ...currentPairs, [pair.id]: e.target.value };
                                handleAnswerChange(next);
                              }}
                              className="text-xs p-2 rounded-lg bg-bg border border-border text-text-primary outline-none focus:ring-1 focus:ring-signal"
                            >
                              <option value="">-- Select storage type --</option>
                              {currentQuestion.options.pairs.map((opt: any) => (
                                <option key={opt.right} value={opt.right}>{opt.right}</option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 6. Assertion and Reason */}
                {currentQuestion.questionType === 'assertion_reason' && currentQuestion.options && Array.isArray(currentQuestion.options) && (
                  <div className="space-y-2.5">
                    {currentQuestion.options.map((opt: any, optIdx: number) => {
                      const isSelected = answers[currentQuestion.id]?.answer === opt.id;
                      return (
                        <div
                          key={opt.id || optIdx}
                          onClick={() => handleAnswerChange(opt.id)}
                          className={clsx(
                            'flex items-center gap-3 p-3 rounded-xl border text-xs cursor-pointer transition-all',
                            isSelected
                              ? 'bg-signal/15 border-signal text-text-primary font-semibold shadow-xs'
                              : 'bg-surface/60 border-border text-text-secondary hover:bg-surface'
                          )}
                        >
                          <span className="font-mono font-bold text-xs">{String.fromCharCode(65 + optIdx)}.</span>
                          <span>{opt.text}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 7. Numerical Answer */}
                {currentQuestion.questionType === 'numerical' && (
                  <div className="space-y-2 max-w-xs">
                    <label className="text-xs font-semibold text-text-muted block">Numerical Result:</label>
                    <input
                      type="number"
                      step="any"
                      value={answers[currentQuestion.id]?.answer || ''}
                      onChange={(e) => handleAnswerChange(e.target.value)}
                      placeholder="e.g. 2000"
                      className="w-full text-base p-3 rounded-xl bg-surface border border-border text-text-primary font-mono font-bold focus:ring-2 focus:ring-signal/40 outline-none"
                    />
                  </div>
                )}

                {/* 8. Short / Long / Essay Textarea */}
                {['short_answer', 'long_answer', 'descriptive_essay'].includes(currentQuestion.questionType) && (
                  <div className="space-y-2">
                    <textarea
                      rows={currentQuestion.questionType === 'short_answer' ? 4 : 8}
                      value={answers[currentQuestion.id]?.answer || ''}
                      onChange={(e) => handleAnswerChange(e.target.value)}
                      placeholder="Write your detailed academic response here..."
                      className="w-full text-xs sm:text-sm p-4 rounded-xl bg-surface border border-border text-text-primary font-sans leading-relaxed focus:ring-2 focus:ring-signal/40 outline-none resize-y"
                    />
                    <div className="flex items-center justify-between text-[11px] text-text-muted font-mono">
                      <span>Subjective Rubric Grading Applied</span>
                      <span>
                        {(answers[currentQuestion.id]?.answer || '').trim().split(/\s+/).filter(Boolean).length} words
                      </span>
                    </div>
                  </div>
                )}

                {/* 9. Code Editor */}
                {currentQuestion.questionType === 'code_editor' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono text-text-muted px-1">
                      <span>Language: {currentQuestion.codeConfig?.language || 'json'}</span>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleAnswerChange(currentQuestion.codeConfig?.starter_code || '')}
                        leftIcon={<RotateCcw className="w-3 h-3" />}
                      >
                        Reset Starter Code
                      </Button>
                    </div>
                    <textarea
                      rows={10}
                      value={answers[currentQuestion.id]?.answer ?? currentQuestion.codeConfig?.starter_code ?? ''}
                      onChange={(e) => handleAnswerChange(e.target.value)}
                      className="w-full text-xs p-4 rounded-xl bg-[#14201A] text-[#FAF7F0] font-mono leading-relaxed focus:ring-2 focus:ring-signal/40 outline-none resize-y"
                      spellCheck={false}
                    />
                  </div>
                )}

                {/* 10. Fallback Open Response when question has no predefined options */}
                {(!currentQuestion.options || (Array.isArray(currentQuestion.options) && currentQuestion.options.length === 0)) &&
                  !['fill_blank', 'one_word', 'numerical', 'code_editor', 'short_answer', 'long_answer', 'descriptive_essay', 'match_following'].includes(currentQuestion.questionType) && (
                    <div className="space-y-2">
                      <textarea
                        rows={5}
                        value={answers[currentQuestion.id]?.answer || ''}
                        onChange={(e) => handleAnswerChange(e.target.value)}
                        placeholder="Write your comprehensive technical response here..."
                        className="w-full text-xs sm:text-sm p-4 rounded-xl bg-surface/80 dark:bg-[#13221A] border border-border dark:border-[#2B4335] text-text-primary font-sans leading-relaxed focus:ring-2 focus:ring-signal/40 focus:border-signal outline-none resize-y transition-all shadow-inner"
                      />
                      <p className="text-[11px] text-text-muted font-mono">
                        Subjective evaluation: Response will be evaluated according to the academic rubric.
                      </p>
                    </div>
                  )}
              </div>

              {/* Bottom Navigation Buttons inside Question Card */}
              <div className="flex items-center justify-between pt-4 border-t border-border/60">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleClearAnswer}
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                >
                  Clear Answer
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={currentQuestionIndex === 0}
                    onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
                    leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
                  >
                    Previous
                  </Button>

                  <Button
                    variant="primary"
                    size="sm"
                    disabled={currentQuestionIndex >= sectionQuestions.length - 1}
                    onClick={() => setCurrentQuestionIndex((prev) => Math.min(sectionQuestions.length - 1, prev + 1))}
                    rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                  >
                    Next Question
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Arena: Question Palette & Section Navigation (Cols 9-12) */}
        <div className="lg:col-span-4 space-y-6">
          <div className="p-5 rounded-2xl glass-nav border border-border/80 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-border/60">
              <span className="font-mono text-xs font-bold uppercase text-text-muted">
                Question Palette
              </span>
              <span className="text-[10px] font-mono font-semibold text-text-primary">
                {answeredCount}/{totalQuestionsCount} Answered
              </span>
            </div>

            {/* Question Badges Grid */}
            <div className="space-y-4">
              {sections.map((sec) => {
                const secQs = questions.filter((q) => q.sectionId === sec.id);
                return (
                  <div key={sec.id} className="space-y-2">
                    <p className="text-[11px] font-semibold text-text-secondary truncate">
                      {sec.sectionTitle}
                    </p>
                    <div className="grid grid-cols-5 gap-2">
                      {secQs.map((q, qIdx) => {
                        const isCurrent = activeSectionId === sec.id && currentQuestionIndex === qIdx;
                        const ansRecord = answers[q.id];
                        const isAnswered = ansRecord?.answer !== null && ansRecord?.answer !== undefined && ansRecord?.answer !== '';
                        const isFlagged = ansRecord?.isFlagged;
                        const isVisited = visitedQuestionIds.has(q.id) || isCurrent;

                        return (
                          <button
                            key={q.id}
                            onClick={() => {
                              setActiveSectionId(sec.id);
                              setCurrentQuestionIndex(qIdx);
                            }}
                            className={clsx(
                              'h-9 rounded-lg font-mono text-xs font-bold transition-all flex items-center justify-center relative border',
                              isCurrent && 'ring-2 ring-forest dark:ring-lavender ring-offset-2 ring-offset-bg font-extrabold shadow-md',
                              isFlagged
                                ? 'bg-[#0EA5E9] text-white border-[#0284C7] shadow-xs'
                                : isAnswered
                                  ? 'bg-[#22C55E] text-white border-[#16A34A] shadow-xs'
                                  : isVisited
                                    ? 'bg-[#EF4444] text-white border-[#DC2626] shadow-xs'
                                    : 'bg-surface border-border text-text-muted hover:border-[#EF4444]/60'
                            )}
                            title={`Q${q.questionOrder}: ${isFlagged ? 'Flagged for Review' : isAnswered ? 'Answered' : isVisited ? 'Visited (Unanswered)' : 'Not Visited'}`}
                          >
                            <span>{q.questionOrder}</span>
                            {isFlagged && (
                              <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-white shadow-xs" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Palette Legend (Order: Answered, Flagged for Review, Unanswered) */}
            <div className="pt-3 border-t border-border/60 space-y-2 text-xs font-mono">
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-md bg-[#22C55E] shrink-0 shadow-xs border border-[#16A34A]" />
                <span className="text-text-primary font-medium">Answered ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-md bg-[#0EA5E9] shrink-0 shadow-xs border border-[#0284C7]" />
                <span className="text-text-primary font-medium">Flagged for Review ({flaggedCount})</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-md bg-[#EF4444] shrink-0 shadow-xs border border-[#DC2626]" />
                <span className="text-text-primary font-medium">Unanswered ({unansweredCount})</span>
              </div>
            </div>

            {/* Final Submission Trigger */}
            <div className="pt-2">
              <Button
                variant="primary"
                className="w-full py-2.5"
                onClick={() => setShowSubmitModal(true)}
              >
                {isUntimed ? 'Review & Submit Assignment' : 'Review & Submit Exam'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Pre-Submission Confirmation Modal (100% Opaque solid container) */}
      {showSubmitModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-[#FAF7F0] dark:bg-[#1B2C23] border border-border/90 rounded-2xl shadow-2xl p-6 sm:p-8 space-y-5 text-left opacity-100 animate-in fade-in zoom-in-95">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-signal/15 border border-signal/30 flex items-center justify-center text-signal shrink-0">
                <FileCheck className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-serif font-bold text-lg text-text-primary">
                  {isUntimed ? 'Ready to Submit Assignment?' : 'Ready to Submit Assessment?'}
                </h3>
                <p className="text-xs text-text-muted">
                  {isUntimed
                    ? 'Review your coursework completion before final submission.'
                    : 'Review your completion status before cryptographic sealing.'}
                </p>
              </div>
            </div>

            <div className="space-y-2 p-3.5 rounded-xl bg-white dark:bg-black/25 border border-border/80 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-text-muted">Answered Questions:</span>
                <span className="font-bold text-[#22C55E]">{answeredCount} of {totalQuestionsCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Flagged Items:</span>
                <span className="font-bold text-[#0EA5E9]">{flaggedCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Unanswered Items:</span>
                <span className="font-bold text-[#EF4444]">{unansweredCount}</span>
              </div>
            </div>

            {unansweredCount > 0 && (
              <p className="text-xs text-[#EF4444] font-medium">
                Warning: You have {unansweredCount} unanswered questions. Once submitted, answers cannot be edited.
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                variant="secondary"
                onClick={() => setShowSubmitModal(false)}
              >
                {isUntimed ? 'Return to Work' : 'Return to Exam'}
              </Button>
              <Button
                variant="primary"
                isLoading={isSubmitting}
                onClick={handleSubmitExam}
              >
                {isUntimed ? 'Finalize & Submit Assignment' : 'Confirm & Seal Submission'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
