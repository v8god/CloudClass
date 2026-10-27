import React from 'react';
import { clsx } from 'clsx';
import { StatusBadge } from '../ui/StatusBadge.js';
import { Button } from '../ui/Button.js';
import { Download, ArrowLeft } from 'lucide-react';

export interface ReceiptData {
  receiptId: string;
  submissionId: string;
  assignmentTitle: string;
  version: number;
  filename: string;
  sizeBytes: number;
  submittedAt: string; // ISO
  isLate: boolean;
}

interface ReceiptCardProps {
  receipt: ReceiptData;
  onBackToAssignment?: () => void;
  onDownloadSubmission?: () => void;
  className?: string;
}

export const ReceiptCard: React.FC<ReceiptCardProps> = ({
  receipt,
  onBackToAssignment,
  onDownloadSubmission,
  className,
}) => {
  const formattedDate = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(receipt.submittedAt));

  const formattedSize = (receipt.sizeBytes / (1024 * 1024)).toFixed(2) + ' MB';

  return (
    <section
      role="region"
      aria-label="Submission Receipt"
      className={clsx(
        'w-full max-w-lg mx-auto bg-surface border border-border rounded-md shadow-modal p-6 text-text-primary animate-seal-card',
        className
      )}
    >
      {/* Header with SVG Receipt Seal Signature Animation (design.md §12.4) */}
      <div className="flex flex-col items-center text-center pb-6 border-b border-border">
        <div className="relative w-16 h-16 mb-3 flex items-center justify-center">
          <svg className="w-16 h-16" viewBox="0 0 48 48" fill="none">
            {/* Background decorative track */}
            <circle
              cx="24"
              cy="24"
              r="20"
              stroke="currentColor"
              className="text-border opacity-40"
              strokeWidth="2.5"
            />
            {/* Animated Seal Ring */}
            <circle
              cx="24"
              cy="24"
              r="20"
              stroke="var(--color-signal)"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="animate-seal-ring"
            />
            {/* Animated Checkmark */}
            <path
              d="M14 24.5L21 31.5L34 17.5"
              stroke="var(--color-accent)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-seal-check"
            />
          </svg>
        </div>

        <h2 className="text-xl font-serif font-semibold text-text-primary">
          Submission Received
        </h2>
        <p className="text-xs text-text-muted mt-1 font-mono">
          Receipt #{receipt.receiptId.slice(0, 12)}
        </p>
      </div>

      {/* Screen reader live announcement */}
      <div role="status" aria-live="polite" className="sr-only">
        Submission received. File {receipt.filename} recorded at {formattedDate}.
      </div>

      {/* Monospace Staggered Tabular Details (Data type per design.md §7) */}
      <div className="py-4 space-y-2.5 text-xs font-mono">
        <div className="flex items-center justify-between animate-seal-row-1">
          <span className="text-text-muted font-sans">Status</span>
          <StatusBadge
            status={receipt.isLate ? 'late' : 'submitted'}
            label={receipt.isLate ? 'Submitted Late' : 'Submitted On-Time'}
          />
        </div>

        <div className="flex items-center justify-between animate-seal-row-2">
          <span className="text-text-muted font-sans">Assignment</span>
          <span className="text-text-primary font-sans font-medium truncate max-w-[240px]">
            {receipt.assignmentTitle}
          </span>
        </div>

        <div className="flex items-center justify-between animate-seal-row-3">
          <span className="text-text-muted font-sans">File Name</span>
          <span className="text-text-primary font-mono truncate max-w-[240px]" title={receipt.filename}>
            {receipt.filename}
          </span>
        </div>

        <div className="flex items-center justify-between animate-seal-row-4">
          <span className="text-text-muted font-sans">File Size / Version</span>
          <span className="text-text-secondary">
            {formattedSize} (v{receipt.version})
          </span>
        </div>

        <div className="flex items-center justify-between animate-seal-row-5">
          <span className="text-text-muted font-sans">Recorded Timestamp</span>
          <span className="text-text-secondary text-[11px]">
            {formattedDate}
          </span>
        </div>

        <div className="flex items-center justify-between animate-seal-row-6">
          <span className="text-text-muted font-sans">Submission Reference</span>
          <span className="text-text-muted text-[11px]">
            {receipt.submissionId.slice(0, 16)}...
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="pt-4 mt-2 border-t border-border flex flex-col sm:flex-row gap-2">
        {onDownloadSubmission && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="flex-1"
            leftIcon={<Download className="w-4 h-4" />}
            onClick={onDownloadSubmission}
          >
            Download file
          </Button>
        )}
        {onBackToAssignment && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="flex-1"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={onBackToAssignment}
          >
            Back to assignment
          </Button>
        )}
      </div>
    </section>
  );
};
