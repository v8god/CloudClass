import React from 'react';
import { MockAssignment, MockSubmission } from '../lib/mockData.js';
import { DeadlineLabel } from '../components/domain/DeadlineLabel.js';
import { StatusBadge, StatusType } from '../components/ui/StatusBadge.js';
import { Button } from '../components/ui/Button.js';
import { ArrowRight, BookOpen } from 'lucide-react';

interface StudentDashboardProps {
  assignments: MockAssignment[];
  submissions: MockSubmission[];
  studentId: string;
  onOpenAssignment: (assignmentId: string) => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  assignments,
  submissions,
  studentId,
  onOpenAssignment,
}) => {
  // Sort assignments: active published first, by deadline ascending
  const publishedAssignments = assignments.filter((a) => a.status === 'published');

  const getSubmissionStatus = (assignmentId: string): { status: StatusType; label?: string } => {
    const sub = submissions.find(
      (s) => s.assignmentId === assignmentId && s.studentId === studentId
    );
    if (!sub) return { status: 'not_submitted' };
    if (sub.evaluation && sub.evaluation.publishedAt) {
      return { status: 'published', label: `Graded (${sub.evaluation.marks} pts)` };
    }
    return sub.isLate
      ? { status: 'late', label: 'Submitted (Late)' }
      : { status: 'submitted', label: 'Submitted' };
  };

  const nextDue = publishedAssignments[0];
  const nextDueStatus = nextDue ? getSubmissionStatus(nextDue.id) : null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-text-primary">
          Your Assignments
        </h1>
        <p className="text-sm text-text-secondary mt-1">
          Review deadlines, upload submissions directly to cloud storage, and check verified marks.
        </p>
      </div>

      {/* P2 Signature Layout: "Next Due" Hero Card (design.md §10 P2) */}
      {nextDue && (
        <section aria-labelledby="next-due-heading" className="bg-surface border border-accent/30 rounded-md p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded bg-accent/10 text-accent">
                  {nextDue.courseCode}
                </span>
                <span className="text-xs text-text-muted font-sans font-medium">
                  {nextDue.courseTitle}
                </span>
                {nextDueStatus && (
                  <StatusBadge status={nextDueStatus.status} label={nextDueStatus.label} />
                )}
              </div>

              <h2 id="next-due-heading" className="text-xl sm:text-2xl font-serif font-semibold text-text-primary">
                {nextDue.title}
              </h2>

              <p className="text-sm text-text-secondary line-clamp-2 leading-relaxed">
                {nextDue.description}
              </p>

              <div className="pt-2 flex items-center gap-4 text-xs font-mono">
                <DeadlineLabel deadlineAt={nextDue.deadlineAt} />
                <span className="text-border">|</span>
                <span className="text-text-muted">Max: {nextDue.maxMarks} marks</span>
              </div>
            </div>

            <div className="shrink-0 flex items-center">
              <Button
                variant="primary"
                size="lg"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => onOpenAssignment(nextDue.id)}
              >
                {nextDueStatus?.status === 'not_submitted' ? 'Submit Work' : 'View Submission'}
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Full Assignments Roster */}
      <section aria-labelledby="all-assignments-heading" className="space-y-4">
        <h3 id="all-assignments-heading" className="text-lg font-serif font-semibold text-text-primary flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-accent" />
          <span>Active Coursework</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {publishedAssignments.map((assignment) => {
            const statusInfo = getSubmissionStatus(assignment.id);
            return (
              <article
                key={assignment.id}
                className="flex flex-col justify-between p-5 bg-surface border border-border hover:border-accent/40 rounded-md transition-all shadow-sm hover:shadow"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-accent font-semibold">
                      {assignment.courseCode}
                    </span>
                    <StatusBadge status={statusInfo.status} label={statusInfo.label} />
                  </div>

                  <h4 className="font-serif font-semibold text-base text-text-primary line-clamp-2">
                    {assignment.title}
                  </h4>

                  <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed">
                    {assignment.description}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-border flex items-center justify-between text-xs">
                  <DeadlineLabel deadlineAt={assignment.deadlineAt} />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs font-medium"
                    onClick={() => onOpenAssignment(assignment.id)}
                  >
                    Open
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
