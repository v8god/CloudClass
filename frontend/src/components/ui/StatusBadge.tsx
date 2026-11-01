import React from 'react';
import { clsx } from 'clsx';
import {
  CircleDashed,
  Check,
  Clock,
  Edit3,
  CheckCircle2,
  EyeOff,
  Lock,
} from 'lucide-react';

export type StatusType =
  | 'not_submitted'
  | 'submitted'
  | 'late'
  | 'graded'
  | 'published'
  | 'draft'
  | 'scheduled'
  | 'closed';

interface StatusBadgeProps {
  status: StatusType;
  label?: string;
  className?: string;
}

const statusConfigs: Record<
  StatusType,
  { label: string; icon: React.ReactNode; bgClass: string; textClass: string; borderClass: string }
> = {
  not_submitted: {
    label: 'Not submitted',
    icon: <CircleDashed className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />,
    bgClass: 'bg-transparent',
    textClass: 'text-text-muted',
    borderClass: 'border border-border-strong',
  },
  submitted: {
    label: 'Submitted',
    icon: <Check className="w-3.5 h-3.5 text-accent" aria-hidden="true" />,
    bgClass: 'bg-accent/10',
    textClass: 'text-accent font-medium',
    borderClass: 'border border-accent/20',
  },
  late: {
    label: 'Late',
    icon: <Clock className="w-3.5 h-3.5 text-danger" aria-hidden="true" />,
    bgClass: 'bg-danger-tint',
    textClass: 'text-danger font-medium',
    borderClass: 'border border-danger/30',
  },
  graded: {
    label: 'Graded (Draft)',
    icon: <Edit3 className="w-3.5 h-3.5 text-text-secondary" aria-hidden="true" />,
    bgClass: 'bg-bg',
    textClass: 'text-text-secondary font-medium',
    borderClass: 'border border-border',
  },
  published: {
    label: 'Grade published',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden="true" />,
    bgClass: 'bg-success-tint',
    textClass: 'text-[#0F5A3A] dark:text-success font-medium',
    borderClass: 'border border-success/30',
  },
  draft: {
    label: 'Draft',
    icon: <EyeOff className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />,
    bgClass: 'bg-bg',
    textClass: 'text-text-muted',
    borderClass: 'border border-border',
  },
  scheduled: {
    label: 'Scheduled',
    icon: <Clock className="w-3.5 h-3.5 text-signal" aria-hidden="true" />,
    bgClass: 'bg-lavender/15',
    textClass: 'text-signal font-medium',
    borderClass: 'border border-lavender/30',
  },
  closed: {
    label: 'Closed',
    icon: <Lock className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />,
    bgClass: 'bg-bg',
    textClass: 'text-text-muted',
    borderClass: 'border border-border',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  className,
}) => {
  const config = statusConfigs[status] || statusConfigs.not_submitted;

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs transition-colors',
        config.bgClass,
        config.textClass,
        config.borderClass,
        className
      )}
    >
      {config.icon}
      <span>{label || config.label}</span>
    </span>
  );
};
