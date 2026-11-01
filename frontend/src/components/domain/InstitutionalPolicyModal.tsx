import React, { useState, useEffect } from 'react';
import { MockDocumentRecord } from '../../lib/mockData.js';
import { Button } from '../ui/Button.js';
import { getFileBlob } from '../../lib/blobStorage.js';
import {
  ShieldAlert,
  CheckSquare,
  Square,
  X,
  FileText,
  Calendar,
  Eye,
  Loader2,
} from 'lucide-react';
import { clsx } from 'clsx';

interface InstitutionalPolicyModalProps {
  policy: MockDocumentRecord;
  onClose: (acknowledged: boolean) => void;
}

export const InstitutionalPolicyModal: React.FC<InstitutionalPolicyModalProps> = ({
  policy,
  onClose,
}) => {
  const [hasAcknowledged, setHasAcknowledged] = useState(false);
  const [resolvedBlobUrl, setResolvedBlobUrl] = useState<string | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);

  const isImage = Boolean(
    policy.imageUrl ||
      policy.fileType?.startsWith('image/') ||
      /\.(png|jpg|jpeg|webp|gif)$/i.test(policy.filename)
  );

  const isPdf = Boolean(
    policy.pdfUrl ||
      policy.fileType === 'application/pdf' ||
      /\.pdf$/i.test(policy.filename)
  );

  // Directly resolve uploaded PDF or Image blob from IndexedDB if not already a direct Data URL
  useEffect(() => {
    let activeUrl: string | null = null;
    let isMounted = true;

    const loadDocumentContent = async () => {
      // Direct Data URL is immediately ready
      if (isImage && policy.imageUrl) {
        setResolvedBlobUrl(policy.imageUrl);
        return;
      }
      if (isPdf && (policy.pdfUrl || policy.fileDataUrl)) {
        setResolvedBlobUrl(policy.pdfUrl || policy.fileDataUrl || null);
        return;
      }

      if (policy.s3Key) {
        setIsLoadingFile(true);
        try {
          const blob = await getFileBlob(policy.s3Key);
          if (blob && isMounted) {
            // Ensure application/pdf mime type for PDF rendering
            const mimeType = isPdf ? 'application/pdf' : (blob.type || 'application/pdf');
            const typedBlob = new Blob([blob], { type: mimeType });
            activeUrl = URL.createObjectURL(typedBlob);
            setResolvedBlobUrl(activeUrl);
          }
        } catch (err) {
          console.error('Failed to load document for inline preview:', err);
        } finally {
          if (isMounted) setIsLoadingFile(false);
        }
      }
    };

    loadDocumentContent();

    return () => {
      isMounted = false;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [policy, isImage, isPdf]);

  const handleClose = () => {
    onClose(hasAcknowledged);
  };

  const activeDocUrl = policy.pdfUrl || policy.fileDataUrl || resolvedBlobUrl || policy.imageUrl;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-md animate-seal-card">
      <div className="glass-panel p-5 sm:p-7 max-w-4xl w-full space-y-4 shadow-2xl border-forest/30 dark:border-lavender/30 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header with Directive Badge & Prominent Bold Title */}
        <div className="flex items-start justify-between border-b border-border pb-3 shrink-0">
          <div className="space-y-1.5 pr-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-forest/10 text-forest dark:bg-lavender/15 dark:text-lavender text-xs font-mono font-semibold border border-forest/20 dark:border-lavender/30">
              <ShieldAlert className="w-3.5 h-3.5 text-signal" />
              <span>Official Institutional Policy & Directive</span>
            </div>

            {/* Title in Bold Typography */}
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-text-primary tracking-tight">
              {policy.title}
            </h2>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] text-text-muted font-mono">
              <span>Published by {policy.uploadedBy}</span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {new Date(policy.uploadedAt).toLocaleDateString()}
              </span>
              {policy.expiresAt && (
                <>
                  <span>·</span>
                  <span className="text-warning-text font-semibold">
                    Valid until {new Date(policy.expiresAt).toLocaleDateString()}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg hover:bg-surface text-text-muted hover:text-text-primary transition-colors shrink-0"
            title="Close notice"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Modal Content: Description + DIRECTLY EMBEDDED DOCUMENT VIEW */}
        <div className="overflow-y-auto space-y-4 pr-1 flex-1 text-sm">
          {/* Policy Description / Body Text */}
          {policy.description && (
            <div className="p-4 rounded-xl bg-surface/70 border border-border leading-relaxed text-text-secondary whitespace-pre-line text-sm font-sans">
              {policy.description}
            </div>
          )}

          {/* Direct Document View Section (Directly visible, not a download option) */}
          {isLoadingFile && !activeDocUrl ? (
            <div className="flex flex-col items-center justify-center p-12 rounded-xl border border-border bg-surface/30 space-y-3">
              <Loader2 className="w-6 h-6 text-signal animate-spin" />
              <p className="text-xs text-text-muted font-mono">Rendering institutional document...</p>
            </div>
          ) : isPdf && activeDocUrl ? (
            /* Scrollable Embedded PDF Viewer */
            <div className="w-full h-[460px] sm:h-[520px] rounded-xl border border-border overflow-hidden bg-surface/40 shadow-inner flex flex-col">
              <div className="px-3.5 py-2 bg-surface/90 border-b border-border flex items-center justify-between text-xs text-text-muted shrink-0">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-signal shrink-0" />
                  <span className="font-semibold text-text-primary truncate max-w-xs sm:max-w-md">
                    {policy.filename}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-signal/15 text-signal font-mono uppercase font-semibold">
                    Scrollable PDF
                  </span>
                </div>
                <span className="text-[11px] font-mono text-text-muted flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  Direct Document View
                </span>
              </div>

              {/* Scrollable PDF Embedded Viewer Container */}
              <div className="flex-1 w-full h-full overflow-y-auto bg-white dark:bg-zinc-900">
                <object
                  data={`${activeDocUrl}#toolbar=1&navpanes=0&scrollbar=1`}
                  type="application/pdf"
                  className="w-full h-full min-h-[400px]"
                  title={policy.title}
                >
                  <iframe
                    src={`${activeDocUrl}#toolbar=1&navpanes=0&scrollbar=1`}
                    className="w-full h-full min-h-[400px] border-0"
                    title={policy.title}
                  />
                </object>
              </div>
            </div>
          ) : isImage && activeDocUrl ? (
            /* Direct Image Display */
            <div className="rounded-xl overflow-hidden border border-border bg-surface/40 flex flex-col shadow-inner">
              <div className="px-3.5 py-2 bg-surface/90 border-b border-border flex items-center justify-between text-xs text-text-muted">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-signal shrink-0" />
                  <span className="font-semibold text-text-primary truncate max-w-sm">
                    {policy.filename}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-forest/15 text-forest dark:text-lavender font-mono uppercase font-semibold">
                    Official Notice Image
                  </span>
                </div>
                <span className="text-[11px] font-mono text-text-muted flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  Direct Image View
                </span>
              </div>
              <div className="p-3 flex items-center justify-center max-h-[500px] overflow-y-auto">
                <img
                  src={activeDocUrl}
                  alt={policy.title}
                  className="max-h-[460px] w-full object-contain rounded-lg"
                />
              </div>
            </div>
          ) : policy.filename ? (
            /* Document Document Reader View */
            <div className="rounded-xl border border-border bg-surface/40 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                <FileText className="w-4 h-4 text-signal shrink-0" />
                <span>{policy.filename}</span>
              </div>
              <p className="text-xs text-text-muted">
                Official institutional directive recorded under key: <code className="font-mono text-[11px]">{policy.s3Key}</code>
              </p>
            </div>
          ) : null}
        </div>

        {/* Bottom Section: Acknowledgement Checkbox + Close Button (NO download button) */}
        <div className="pt-3 border-t border-border space-y-3 shrink-0">
          {/* Exact required text: "I have read it will follow it and dont show me this again" */}
          <div
            onClick={() => setHasAcknowledged(!hasAcknowledged)}
            className={clsx(
              'p-3 rounded-xl border flex items-center gap-3 cursor-pointer select-none transition-all',
              hasAcknowledged
                ? 'bg-forest/10 border-forest dark:bg-lavender/15 dark:border-lavender text-text-primary shadow-xs'
                : 'bg-surface/60 border-border text-text-secondary hover:bg-surface/90'
            )}
          >
            {hasAcknowledged ? (
              <CheckSquare className="w-5 h-5 text-forest dark:text-lavender shrink-0" />
            ) : (
              <Square className="w-5 h-5 text-text-muted shrink-0" />
            )}
            <span className="text-xs font-semibold text-text-primary">
              I have read it, will follow it, and don't show me this again
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[11px] text-text-muted">
              {!hasAcknowledged
                ? '⚠️ Closing without checking the box means this directive will re-appear on your next login or page reload.'
                : '✅ Directive will be permanently marked as read for your account.'}
            </p>

            <Button
              variant="primary"
              size="md"
              onClick={handleClose}
              className="px-6 self-end sm:self-auto"
            >
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
