import React, { useState } from 'react';
import { MockAssignment, MockSubmission } from '../lib/mockData.js';
import { DeadlineLabel } from '../components/domain/DeadlineLabel.js';
import { StatusBadge, StatusType } from '../components/ui/StatusBadge.js';
import { FileDropzone } from '../components/domain/FileDropzone.js';
import { UploadProgress } from '../components/domain/UploadProgress.js';
import { ReceiptCard, ReceiptData } from '../components/domain/ReceiptCard.js';
import { GradeCard } from '../components/domain/GradeCard.js';
import { Button } from '../components/ui/Button.js';
import { triggerBrowserDownload } from '../lib/blobStorage.js';
import {
  ArrowLeft,
  ShieldAlert,
  FileText,
  Download,
  Check,
  History,
  Paperclip,
  FileSpreadsheet,
} from 'lucide-react';

interface AssignmentDetailProps {
  assignment: MockAssignment;
  submission?: MockSubmission;
  onBack: () => void;
  onSubmitWork: (file: File) => Promise<MockSubmission>;
}

export const AssignmentDetail: React.FC<AssignmentDetailProps> = ({
  assignment,
  submission,
  onBack,
  onSubmitWork,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [recentReceipt, setRecentReceipt] = useState<ReceiptData | null>(null);

  const isOverdue = new Date(assignment.deadlineAt).getTime() < Date.now();
  const isBlocked = isOverdue && assignment.latePolicy === 'block';

  // Submission status computation
  let currentStatus: StatusType = 'not_submitted';
  if (submission) {
    if (submission.evaluation?.publishedAt) {
      currentStatus = 'published';
    } else {
      currentStatus = submission.isLate ? 'late' : 'submitted';
    }
  }

  const handleStartSubmit = async () => {
    if (!selectedFile) return;

    setIsUploading(true);
    setUploadPercent(10);

    const interval = setInterval(() => {
      setUploadPercent((prev) => {
        if (prev >= 90) {
          clearInterval(interval);
          return 90;
        }
        return prev + 25;
      });
    }, 120);

    try {
      const createdSub = await onSubmitWork(selectedFile);
      setUploadPercent(100);

      setTimeout(() => {
        setIsUploading(false);
        setSelectedFile(null);
        setRecentReceipt({
          receiptId: 'rcpt-' + Math.random().toString(36).substring(2, 10),
          submissionId: createdSub.id,
          assignmentTitle: assignment.title,
          version: createdSub.latestVersion,
          filename: createdSub.filename,
          sizeBytes: createdSub.sizeBytes,
          submittedAt: createdSub.submittedAt,
          isLate: createdSub.isLate,
        });
      }, 350);
    } catch (err) {
      clearInterval(interval);
      setIsUploading(false);
      alert(err instanceof Error ? err.message : 'Submission failed');
    }
  };

  const handleDownloadStudentSubmission = async () => {
    if (!submission) return;
    await triggerBrowserDownload(submission.s3Key, submission.filename);
  };

  const handleDownloadAttachment = async (s3Key: string, filename: string) => {
    await triggerBrowserDownload(s3Key, filename);
  };

  return (
    <div className="space-y-6 animate-seal-card">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-text-muted">
        <button
          onClick={onBack}
          className="hover:text-text-primary flex items-center gap-1 font-medium transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Assignments</span>
        </button>
        <span>/</span>
        <span className="text-text-secondary font-mono">{assignment.courseCode}</span>
        <span>/</span>
        <span className="text-text-primary truncate max-w-xs">{assignment.title}</span>
      </nav>

      {/* Header Banner */}
      <div className="glass-panel p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-forest/10 text-forest dark:bg-lavender/15 dark:text-lavender">
              {assignment.courseCode}
            </span>
            <span className="text-xs text-text-muted">{assignment.courseTitle}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-text-primary">
            {assignment.title}
          </h1>
          <p className="text-xs text-text-muted">
            Instructor: <span className="text-text-primary font-medium">{assignment.teacherName}</span>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-2 bg-surface/50 p-3 rounded-lg border border-border lg:border-none lg:p-0">
          <StatusBadge status={currentStatus} />
          <DeadlineLabel deadlineAt={assignment.deadlineAt} />
        </div>
      </div>

      {/* Main 12-Column Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column (Cols 1-8): Description, Attachments & Submission Panel */}
        <div className="lg:col-span-8 space-y-6">
          {/* Published Evaluation Result */}
          {submission?.evaluation?.publishedAt && (
            <GradeCard
              marks={submission.evaluation.marks}
              maxMarks={assignment.maxMarks}
              feedback={submission.evaluation.feedback}
              publishedAt={submission.evaluation.publishedAt}
              graderName={submission.evaluation.gradedBy}
            />
          )}

          {/* Instructor Assignment Attachments */}
          {assignment.attachments && assignment.attachments.length > 0 && (
            <section className="glass-panel p-5 space-y-3">
              <h2 className="text-sm font-serif font-semibold text-text-primary flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-signal" />
                <span>Instructor Assignment Briefs & Resources</span>
              </h2>
              <div className="space-y-2">
                {assignment.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-surface/80 border border-border text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 pr-3">
                      <FileSpreadsheet className="w-4 h-4 text-forest dark:text-lavender shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium text-text-primary truncate">{att.name}</p>
                        <p className="text-[11px] font-mono text-text-muted">
                          {(att.sizeBytes / (1024 * 1024)).toFixed(2)} MB · Official Brief
                        </p>
                      </div>
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Download className="w-3.5 h-3.5" />}
                      onClick={() => handleDownloadAttachment(att.s3Key, att.name)}
                    >
                      Download File
                    </Button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Description */}
          <section className="glass-panel p-6 space-y-3">
            <h2 className="text-base font-serif font-semibold text-text-primary flex items-center gap-2">
              <FileText className="w-4 h-4 text-signal" />
              <span>Assignment Brief & Instructions</span>
            </h2>
            <div className="text-sm text-text-secondary leading-relaxed whitespace-pre-wrap max-w-prose">
              {assignment.description}
            </div>
          </section>

          {/* Submission Panel or Receipt Card */}
          {recentReceipt ? (
            <ReceiptCard
              receipt={recentReceipt}
              onBackToAssignment={() => setRecentReceipt(null)}
              onDownloadSubmission={() =>
                triggerBrowserDownload(recentReceipt.submissionId, recentReceipt.filename)
              }
            />
          ) : (
            <section
              aria-labelledby="submit-work-heading"
              className="glass-panel p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 id="submit-work-heading" className="text-base font-serif font-semibold text-text-primary">
                  {submission ? 'Upload Another Revision' : 'Submit Your Assignment'}
                </h2>
                {submission && (
                  <span className="text-xs text-text-muted font-mono bg-forest/10 px-2 py-0.5 rounded">
                    Current on record: v{submission.latestVersion}
                  </span>
                )}
              </div>

              {isBlocked ? (
                <div
                  role="alert"
                  className="flex items-start gap-3 p-4 bg-danger-tint border border-danger/30 rounded-lg text-xs text-danger"
                >
                  <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm">Submission Closed</p>
                    <p className="mt-0.5">
                      The deadline has passed and this assignment enforces a strict blocking late policy. No further uploads are accepted.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {isUploading ? (
                    <UploadProgress
                      progressPercent={uploadPercent}
                      filename={selectedFile?.name || 'file'}
                    />
                  ) : (
                    <>
                      <FileDropzone
                        allowedTypes={assignment.allowedTypes}
                        maxSizeBytes={assignment.maxSizeBytes}
                        selectedFile={selectedFile}
                        onFileSelected={setSelectedFile}
                        onClearFile={() => setSelectedFile(null)}
                      />

                      {selectedFile && (
                        <div className="flex justify-end pt-2">
                          <Button
                            variant="primary"
                            onClick={handleStartSubmit}
                            isLoading={isUploading}
                            rightIcon={<Check className="w-4 h-4" />}
                          >
                            {submission ? 'Confirm & Submit Revision' : 'Confirm and Submit File'}
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </section>
          )}
        </div>

        {/* Right Column (Cols 9-12): Submission Rules & Version History */}
        <div className="lg:col-span-4 space-y-6">
          {/* Rules Card */}
          <section className="glass-panel p-5 space-y-3 text-xs">
            <h3 className="font-serif font-semibold text-sm text-text-primary">
              Submission Guidelines
            </h3>

            <div className="space-y-2.5 pt-1 text-text-secondary">
              <div className="flex justify-between pb-2 border-b border-border">
                <span className="text-text-muted">Maximum Marks:</span>
                <span className="font-mono font-medium text-text-primary">
                  {assignment.maxMarks} marks
                </span>
              </div>

              <div className="flex justify-between pb-2 border-b border-border">
                <span className="text-text-muted">Permitted Formats:</span>
                <span className="font-mono font-medium text-text-primary">
                  {assignment.allowedTypes.join(', ')}
                </span>
              </div>

              <div className="flex justify-between pb-2 border-b border-border">
                <span className="text-text-muted">Size Limit:</span>
                <span className="font-mono font-medium text-text-primary">
                  {(assignment.maxSizeBytes / (1024 * 1024)).toFixed(0)} MB
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-text-muted">Late Submission:</span>
                <span className="font-mono font-medium text-text-primary capitalize">
                  {assignment.latePolicy === 'block' ? 'Blocked at deadline' : 'Permitted with late flag'}
                </span>
              </div>
            </div>
          </section>

          {/* Submission History Card */}
          {submission && (
            <section className="glass-panel p-5 space-y-3 text-xs">
              <h3 className="font-serif font-semibold text-sm text-text-primary flex items-center gap-1.5">
                <History className="w-4 h-4 text-signal" />
                <span>Submitted File Record</span>
              </h3>

              <div className="p-3 bg-surface/80 border border-border rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium font-mono text-text-primary truncate max-w-[160px]" title={submission.filename}>
                    {submission.filename}
                  </span>
                  <span className="font-mono px-2 py-0.5 rounded bg-forest/10 text-forest text-xs">
                    v{submission.latestVersion}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-text-muted font-mono">
                  <span>{(submission.sizeBytes / (1024 * 1024)).toFixed(2)} MB</span>
                  <span>{new Date(submission.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>

                <div className="pt-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full text-xs"
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                    onClick={handleDownloadStudentSubmission}
                  >
                    Download Submitted Version
                  </Button>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
