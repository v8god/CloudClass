import React from 'react';
import { MockAssignment, MockSubmission } from '../lib/mockData.js';
import { GradeCard } from '../components/domain/GradeCard.js';
import { Award } from 'lucide-react';

interface StudentResultsProps {
  assignments: MockAssignment[];
  submissions: MockSubmission[];
  studentId: string;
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

      {publishedSubmissions.length === 0 ? (
        <div className="p-12 text-center bg-surface border border-border rounded-md shadow-sm space-y-3">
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
              <div key={sub.id} className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-accent/10 text-accent">
                    {assignment.courseCode}
                  </span>
                  <span className="text-sm font-serif font-medium text-text-primary">
                    {assignment.title}
                  </span>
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
    </div>
  );
};
