import React from 'react';
import { clsx } from 'clsx';
import { Award, CheckCircle2 } from 'lucide-react';

interface GradeCardProps {
  marks: number;
  maxMarks: number;
  feedback?: string | null;
  publishedAt: string; // ISO
  graderName?: string;
  className?: string;
}

export const GradeCard: React.FC<GradeCardProps> = ({
  marks,
  maxMarks,
  feedback,
  publishedAt,
  graderName,
  className,
}) => {
  const percentage = Math.round((marks / maxMarks) * 100);

  const formattedPublished = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(publishedAt));

  return (
    <article
      className={clsx(
        'p-6 bg-surface border border-success/30 rounded-md shadow-sm transition-all',
        className
      )}
    >
      <div className="flex items-center justify-between pb-4 border-b border-border">
        <div className="flex items-center gap-2 text-success font-medium text-sm">
          <Award className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Evaluation Result</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-text-muted font-mono">
          <CheckCircle2 className="w-3.5 h-3.5 text-success" />
          <span>Published on {formattedPublished}</span>
        </div>
      </div>

      <div className="py-6 flex flex-col sm:flex-row sm:items-baseline gap-3">
        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-mono font-semibold text-text-primary">
            {marks}
          </span>
          <span className="text-lg font-mono text-text-muted">
            / {maxMarks}
          </span>
        </div>
        <span className="text-sm font-mono text-text-secondary px-2.5 py-0.5 rounded bg-bg border border-border">
          {percentage}%
        </span>
      </div>

      {feedback && (
        <div className="pt-4 border-t border-border space-y-1.5">
          <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
            Teacher Feedback {graderName ? `(${graderName})` : ''}
          </p>
          <div className="text-sm text-text-primary whitespace-pre-wrap leading-relaxed max-w-prose">
            {feedback}
          </div>
        </div>
      )}
    </article>
  );
};
