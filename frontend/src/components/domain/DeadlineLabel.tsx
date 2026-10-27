import React from 'react';
import { Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { clsx } from 'clsx';

interface DeadlineLabelProps {
  deadlineAt: string; // ISO UTC
  className?: string;
  showRelative?: boolean;
}

export const DeadlineLabel: React.FC<DeadlineLabelProps> = ({
  deadlineAt,
  className,
  showRelative = true,
}) => {
  const deadline = new Date(deadlineAt);
  const now = new Date();
  const diffMs = deadline.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  const diffDays = Math.ceil(diffHours / 24);

  const isOverdue = diffMs < 0;
  const isDueSoon = !isOverdue && diffHours <= 24;

  // Format absolute date with user's local timezone per design.md §5 P1
  const formattedAbsolute = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(deadline);

  let relativeText = '';
  if (isOverdue) {
    const overdueDays = Math.abs(Math.floor(diffHours / 24));
    relativeText = overdueDays === 0 ? 'Overdue today' : `Overdue by ${overdueDays}d`;
  } else if (isDueSoon) {
    const hoursLeft = Math.max(1, Math.round(diffHours));
    relativeText = `Due in ${hoursLeft}h`;
  } else {
    relativeText = `in ${diffDays} days`;
  }

  return (
    <div
      className={clsx(
        'inline-flex items-center gap-1.5 text-xs font-mono',
        isOverdue && 'text-danger font-semibold',
        isDueSoon && 'text-warning-text font-semibold',
        !isOverdue && !isDueSoon && 'text-text-muted',
        className
      )}
      title={`Deadline: ${deadline.toUTCString()}`}
    >
      {isOverdue ? (
        <AlertTriangle className="w-3.5 h-3.5 text-danger shrink-0" aria-hidden="true" />
      ) : isDueSoon ? (
        <Clock className="w-3.5 h-3.5 text-warning-text shrink-0" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
      )}
      <time dateTime={deadlineAt}>
        <span>{formattedAbsolute}</span>
        {showRelative && (
          <span className="ml-1 opacity-90 font-sans">({relativeText})</span>
        )}
      </time>
    </div>
  );
};
