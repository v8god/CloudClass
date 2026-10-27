import React from 'react';
import { clsx } from 'clsx';

interface UploadProgressProps {
  progressPercent: number; // 0 to 100
  filename: string;
  statusText?: string;
  className?: string;
}

export const UploadProgress: React.FC<UploadProgressProps> = ({
  progressPercent,
  filename,
  statusText = 'Uploading directly to private cloud storage...',
  className,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={clsx(
        'p-4 bg-surface border border-border rounded-md shadow-sm space-y-2',
        className
      )}
    >
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-text-primary truncate max-w-[70%]">
          {filename}
        </span>
        <span className="font-mono text-text-muted">{Math.round(progressPercent)}%</span>
      </div>

      {/* Progress track */}
      <div className="w-full h-2 bg-bg rounded-full overflow-hidden border border-border">
        <div
          className="h-full bg-signal transition-all duration-100 ease-linear rounded-full"
          style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
        />
      </div>

      <p className="text-xs text-text-muted italic">{statusText}</p>
    </div>
  );
};
