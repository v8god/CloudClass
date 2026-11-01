import React, { useState, useEffect } from 'react';
import { MockAssignment, MockSubmission } from '../lib/mockData.js';
import { StatusBadge } from '../components/ui/StatusBadge.js';
import { Button } from '../components/ui/Button.js';
import {
  Download,
  CheckCircle,
  ArrowLeft,
  Send,
  AlertTriangle,
} from 'lucide-react';
import { clsx } from 'clsx';

import { triggerBrowserDownload } from '../lib/blobStorage.js';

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
}

export const TeacherReview: React.FC<TeacherReviewProps> = ({
  assignmentId,
  assignments,
  submissions,
  onBack,
  onSaveEvaluation,
  onPublishAllGrades,
}) => {
  const assignment = assignments.find((a) => a.id === assignmentId) || assignments[0];
  const relevantSubmissions = submissions.filter((s) => s.assignmentId === assignment?.id);

  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const activeSubmission = relevantSubmissions[selectedIndex] || relevantSubmissions[0];

  // Grading form state for active submission
  const [marksInput, setMarksInput] = useState<string>('');
  const [feedbackInput, setFeedbackInput] = useState<string>('');
  const [marksError, setMarksError] = useState<string | null>(null);

  // Sync state whenever active submission changes
  useEffect(() => {
    if (activeSubmission) {
      setMarksInput(
        activeSubmission.evaluation ? String(activeSubmission.evaluation.marks) : ''
      );
      setFeedbackInput(activeSubmission.evaluation?.feedback || '');
      setMarksError(null);
    }
  }, [activeSubmission?.id]);

  // Keyboard navigation shortcuts per design.md §10 P6
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle shortcut if not typing in text area
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (targetTag === 'textarea' || targetTag === 'input') {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          handleSave(false, true);
        }
        return;
      }

      if (e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, relevantSubmissions.length - 1));
      } else if (e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSubmission, marksInput, feedbackInput]);

  const handleSave = (publishNow = false, moveToNext = false) => {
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

  const draftCount = relevantSubmissions.filter(
    (s) => s.evaluation && s.evaluation.publishedAt === null
  ).length;

  return (
    <div className="space-y-6">
      {/* Navigation Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="space-y-1">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary transition-colors font-medium mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-serif font-semibold text-text-primary">
            Reviewing: {assignment?.title}
          </h1>
          <p className="text-xs text-text-secondary font-mono">
            {assignment?.courseCode} · Max {assignment?.maxMarks} marks · Shortcuts: [J/K] Next/Prev, [Ctrl+Enter] Save
          </p>
        </div>

        {/* Bulk Publish Button */}
        {draftCount > 0 && (
          <Button
            variant="primary"
            leftIcon={<Send className="w-4 h-4" />}
            onClick={() => onPublishAllGrades(assignment.id)}
          >
            Publish Grades ({draftCount} Drafts Ready)
          </Button>
        )}
      </div>

      {relevantSubmissions.length === 0 ? (
        <div className="p-12 text-center bg-surface border border-border rounded-md shadow-sm">
          <p className="text-sm font-serif text-text-primary">No submissions have been received yet.</p>
        </div>
      ) : (
        /* P6 Signature Two-Pane Grading Layout (design.md §10 P6) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (Cols 1-5): Submissions Table */}
          <div className="lg:col-span-5 bg-surface border border-border rounded-md shadow-sm overflow-hidden">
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
                        ? 'bg-accent/10 border-l-4 border-l-accent'
                        : 'hover:bg-bg/60 border-l-4 border-l-transparent'
                    )}
                  >
                    <div className="space-y-1 min-w-0 pr-2">
                      <p className="font-medium text-text-primary truncate">
                        {sub.studentName}
                      </p>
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

          {/* Right Column (Cols 6-12): Review Panel */}
          {activeSubmission && (
            <div className="lg:col-span-7 bg-surface border border-border rounded-md shadow-sm p-6 space-y-6">
              {/* File Card & Direct Download Link */}
              <div className="flex items-center justify-between p-4 bg-bg border border-border rounded-md">
                <div className="space-y-0.5">
                  <p className="text-xs text-text-muted">Student Submission</p>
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

              {/* Status Warning Banner for Late Submissions */}
              {activeSubmission.isLate && (
                <div className="flex items-center gap-2 p-3 bg-danger-tint border border-danger/30 rounded text-xs text-danger font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>This submission was finalized after the deadline and is flagged as LATE.</span>
                </div>
              )}

              {/* Grading Form */}
              <div className="space-y-4 pt-2">
                <h3 className="text-sm font-serif font-semibold text-text-primary border-b border-border pb-2">
                  Evaluation & Feedback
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
                      <span className="text-text-muted">Currently Draft (Hidden)</span>
                    )}
                  </div>

                  <input
                    type="number"
                    min="0"
                    max={assignment?.maxMarks}
                    value={marksInput}
                    onChange={(e) => setMarksInput(e.target.value)}
                    placeholder={`0 - ${assignment?.maxMarks}`}
                    className="w-full sm:w-48 px-3 py-2 bg-bg border border-border-strong rounded font-mono text-base text-text-primary"
                  />
                  {marksError && (
                    <p className="text-xs text-danger">{marksError}</p>
                  )}
                </div>

                <div className="space-y-1.5 text-xs">
                  <label className="font-semibold text-text-secondary">
                    Written Feedback & Rubric Remarks
                  </label>
                  <textarea
                    rows={5}
                    value={feedbackInput}
                    onChange={(e) => setFeedbackInput(e.target.value)}
                    placeholder="Provide constructive, detailed academic feedback for the student..."
                    className="w-full px-3 py-2 bg-bg border border-border-strong rounded text-text-primary leading-relaxed"
                  />
                  <p className="text-[11px] text-text-muted">
                    Draft remarks are strictly private until published.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleSave(false, false)}
                    >
                      Save Draft
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleSave(false, true)}
                    >
                      Save & Next [Ctrl+Enter]
                    </Button>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Send className="w-3.5 h-3.5" />}
                    onClick={() => handleSave(true, false)}
                  >
                    Publish This Grade
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
