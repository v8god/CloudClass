import React, { useState, useRef } from 'react';
import { UploadCloud, FileCheck, AlertCircle, X } from 'lucide-react';
import { clsx } from 'clsx';
import { Button } from '../ui/Button.js';

interface FileDropzoneProps {
  allowedTypes: string[];
  maxSizeBytes: number;
  onFileSelected: (file: File) => void;
  selectedFile: File | null;
  onClearFile: () => void;
  disabled?: boolean;
}

export const FileDropzone: React.FC<FileDropzoneProps> = ({
  allowedTypes,
  maxSizeBytes,
  onFileSelected,
  selectedFile,
  onClearFile,
  disabled = false,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const formattedMaxSizeMb = (maxSizeBytes / (1024 * 1024)).toFixed(0);
  const constraintsSummary = `${allowedTypes
    .map((t) => t.replace('application/', '').replace('.', '').toUpperCase())
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 6)
    .join(', ')} · up to ${formattedMaxSizeMb} MB`;

  const validateAndSelect = (file: File) => {
    setErrorMessage(null);
    // 1. Size check
    if (file.size > maxSizeBytes) {
      const actualMb = (file.size / (1024 * 1024)).toFixed(1);
      setErrorMessage(
        `File is ${actualMb} MB. The limit is ${formattedMaxSizeMb} MB. Choose a smaller file.`
      );
      return;
    }
    if (file.size === 0) {
      setErrorMessage('File is empty (0 bytes). Please select a valid file.');
      return;
    }

    // 2. Type / extension check
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    const mime = file.type.toLowerCase();
    const isAllowed = allowedTypes.some(
      (t) => t.toLowerCase() === ext || t.toLowerCase() === mime
    );

    if (!isAllowed) {
      setErrorMessage(
        `File type '${ext}' is not permitted. Permitted types: ${constraintsSummary}.`
      );
      return;
    }

    onFileSelected(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (disabled) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file) validateAndSelect(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      if (file) validateAndSelect(file);
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={handleInputChange}
        disabled={disabled}
        aria-hidden="true"
      />

      {!selectedFile ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={clsx(
            'flex flex-col items-center justify-center min-h-[160px] p-6 text-center rounded-md border-2 transition-all duration-160 bg-surface',
            isDragOver
              ? 'border-solid border-accent bg-accent/5'
              : 'border-dashed border-border-strong hover:border-text-secondary',
            errorMessage && 'border-danger bg-danger-tint/20',
            disabled && 'opacity-60 pointer-events-none'
          )}
        >
          <UploadCloud
            className={clsx(
              'w-8 h-8 mb-2 transition-colors',
              isDragOver ? 'text-accent' : 'text-text-muted'
            )}
            aria-hidden="true"
          />

          <p className="text-sm font-medium text-text-primary mb-1">
            Drop your file here or choose a file
          </p>

          <p className="text-xs text-text-muted mb-4 font-mono">
            {constraintsSummary}
          </p>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => inputRef.current?.click()}
            disabled={disabled}
          >
            Choose file
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-between p-4 bg-surface border border-border-strong rounded-md shadow-sm">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 rounded-md bg-accent/10 flex items-center justify-center shrink-0">
              <FileCheck className="w-5 h-5 text-accent" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-text-primary truncate">
                {selectedFile.name}
              </p>
              <p className="text-xs text-text-muted font-mono">
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Ready to upload
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClearFile}
            className="p-1.5 rounded hover:bg-bg text-text-muted hover:text-text-primary transition-colors"
            title="Remove file"
            aria-label="Remove selected file"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 p-3 text-xs text-danger bg-danger-tint border border-danger/30 rounded-md"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
};
