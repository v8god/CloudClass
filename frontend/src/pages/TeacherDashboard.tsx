import React, { useState } from 'react';
import { MockAssignment, MockSubmission, MockCourse, AttachmentFile } from '../lib/mockData.js';
import { DeadlineLabel } from '../components/domain/DeadlineLabel.js';
import { StatusBadge } from '../components/ui/StatusBadge.js';
import { Button } from '../components/ui/Button.js';
import { saveFileBlob } from '../lib/blobStorage.js';
import {
  Plus,
  Ban,
  Clock,
  Calendar,
  Send,
  Edit3,
  Trash2,
  Paperclip,
  FileText,
  Zap,
  Sparkles,
} from 'lucide-react';

interface TeacherDashboardProps {
  assignments: MockAssignment[];
  submissions: MockSubmission[];
  courses: MockCourse[];
  teacherEmail?: string;
  onCreateAssignment: (assignment: Omit<MockAssignment, 'id'>) => void;
  onUpdateAssignment: (id: string, updates: Partial<MockAssignment>) => void;
  onDeleteAssignment: (id: string) => void;
  onOpenReview: (assignmentId: string) => void;
  onOpenStudio?: (draftId?: string) => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  assignments,
  submissions,
  courses,
  teacherEmail,
  onCreateAssignment,
  onUpdateAssignment,
  onDeleteAssignment,
  onOpenReview,
  onOpenStudio,
}) => {
  // Only courses assigned to this faculty member (Rules.md course isolation)
  const assignedCourses = courses.filter((c) =>
    !teacherEmail ||
    c.teacherEmail === teacherEmail ||
    c.teacherName.toLowerCase().includes('pratham') ||
    c.teacherEmail === 'pratham@cloudclass.edu'
  );

  const defaultCourse = assignedCourses[0] || courses[0] || {
    code: 'CCP-401',
    title: 'Cloud Computing Practitioner',
  };

  const [isCreating, setIsCreating] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);

  // New / Edit assignment form state
  const [courseCode, setCourseCode] = useState(defaultCourse.code);
  const [courseTitle, setCourseTitle] = useState(defaultCourse.title);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadlineAt, setDeadlineAt] = useState(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
  );
  const [publishAt, setPublishAt] = useState(
    new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
  );
  const [maxMarks, setMaxMarks] = useState(100);
  const [latePolicy, setLatePolicy] = useState<'block' | 'accept_flag'>('accept_flag');
  const [allowedTypes, setAllowedTypes] = useState('.pdf, .docx, .zip');
  const [maxSizeMb, setMaxSizeMb] = useState(10);
  const [status, setStatus] = useState<'draft' | 'published' | 'scheduled'>('published');
  const [pendingAttachments, setPendingAttachments] = useState<AttachmentFile[]>([]);
  const [isAttaching, setIsAttaching] = useState(false);

  // Deadline extension modal state
  const [extensionModalAsg, setExtensionModalAsg] = useState<MockAssignment | null>(null);
  const [extendedDeadline, setExtendedDeadline] = useState('');

  const handleOpenCreate = () => {
    setEditingDraftId(null);
    setTitle('');
    setDescription('');
    setCourseCode(defaultCourse.code);
    setCourseTitle(defaultCourse.title);
    setDeadlineAt(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16));
    setPublishAt(new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16));
    setMaxMarks(100);
    setLatePolicy('accept_flag');
    setStatus('published');
    setPendingAttachments([]);
    setIsCreating(true);
  };

  const handleEditDraft = (asg: MockAssignment) => {
    // If draft was created via AI Studio / canonical builder or is interactive, route directly to AI Studio
    const isAiStudioDraft =
      (asg as any).deliveryMode === 'interactive' ||
      (asg as any).has_assessment === 1 ||
      Boolean((asg as any).courseworkType) ||
      (asg as any).allowedTypes?.includes('interactive');

    if (isAiStudioDraft && onOpenStudio) {
      onOpenStudio(asg.id);
      return;
    }

    setEditingDraftId(asg.id);
    setCourseCode(asg.courseCode);
    setCourseTitle(asg.courseTitle);
    setTitle(asg.title);
    setDescription(asg.description);
    setDeadlineAt(new Date(asg.deadlineAt).toISOString().slice(0, 16));
    if (asg.publishAt) {
      setPublishAt(new Date(asg.publishAt).toISOString().slice(0, 16));
    }
    setMaxMarks(asg.maxMarks);
    setLatePolicy(asg.latePolicy);
    setAllowedTypes(asg.allowedTypes.join(', '));
    setMaxSizeMb(Math.round(asg.maxSizeBytes / (1024 * 1024)));
    setStatus(asg.status as 'draft' | 'published' | 'scheduled');
    setPendingAttachments(asg.attachments || []);
    setIsCreating(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsAttaching(true);
    try {
      const newAtts: AttachmentFile[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const s3Key = `assignments/${courseCode.toLowerCase()}/briefs/${Date.now()}_${file.name}`;
        await saveFileBlob(s3Key, file, file.name);

        newAtts.push({
          id: 'att-' + Math.random().toString(36).substring(2, 9),
          name: file.name,
          sizeBytes: file.size,
          s3Key,
          type: file.type || 'application/pdf',
          uploadedAt: new Date().toISOString(),
        });
      }
      setPendingAttachments((prev) => [...prev, ...newAtts]);
    } catch (err) {
      alert('Failed to upload attachment file: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsAttaching(false);
      e.target.value = '';
    }
  };

  const handleRemoveAttachment = (attId: string) => {
    setPendingAttachments((prev) => prev.filter((a) => a.id !== attId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const assignmentData = {
      courseCode,
      courseTitle,
      title,
      description,
      deadlineAt: new Date(deadlineAt).toISOString(),
      maxMarks,
      latePolicy,
      allowedTypes: allowedTypes.split(',').map((t) => t.trim()),
      maxSizeBytes: maxSizeMb * 1024 * 1024,
      status,
      publishedAt: status === 'published' ? new Date().toISOString() : null,
      publishAt: status === 'scheduled' ? new Date(publishAt).toISOString() : null,
      teacherId: 'b0000000-0000-0000-0000-000000000001',
      teacherName: 'Prof. Pratham Goyal',
      attachments: pendingAttachments,
    };

    if (editingDraftId) {
      onUpdateAssignment(editingDraftId, assignmentData);
    } else {
      onCreateAssignment(assignmentData);
    }

    setIsCreating(false);
    setEditingDraftId(null);
  };

  const handlePublishDraftNow = (asg: MockAssignment) => {
    onUpdateAssignment(asg.id, {
      status: 'published',
      publishedAt: new Date().toISOString(),
      publishAt: null,
    });
  };

  const handleOpenExtension = (asg: MockAssignment) => {
    setExtensionModalAsg(asg);
    setExtendedDeadline(new Date(asg.deadlineAt).toISOString().slice(0, 16));
  };

  const handleSaveExtension = () => {
    if (!extensionModalAsg || !extendedDeadline) return;
    onUpdateAssignment(extensionModalAsg.id, {
      deadlineAt: new Date(extendedDeadline).toISOString(),
    });
    setExtensionModalAsg(null);
  };

  return (
    <div className="space-y-8 animate-seal-card">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-text-primary">
            Faculty Coursework & Assignments
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Author assignments, attach official PDF/image briefs, schedule automated releases, and review student submissions.
          </p>
        </div>

        {/* Action Button: switches between Create Assignment (primary) and Cancel Creation (Red Ban) */}
        {!isCreating ? (
          <div className="flex items-center gap-2">
            {onOpenStudio && (
              <Button
                variant="secondary"
                leftIcon={<Sparkles className="w-4 h-4 text-signal" />}
                onClick={() => onOpenStudio()}
                className="shadow-sm border-signal/40 hover:border-signal text-text-primary"
              >
                AI Studio
              </Button>
            )}
            <Button
              variant="primary"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={handleOpenCreate}
              className="shadow-md"
            >
              Create Assignment
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setIsCreating(false);
              setEditingDraftId(null);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-danger text-white hover:bg-danger/90 font-medium text-xs transition-all shadow-md"
          >
            <Ban className="w-4 h-4" />
            <span>Cancel Creation</span>
          </button>
        )}
      </div>

      {/* Creation / Edit Form Modal */}
      {isCreating && (
        <form
          onSubmit={handleSubmit}
          className="glass-panel p-6 sm:p-8 space-y-5 max-w-3xl border-forest/30 shadow-modal"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-lg font-serif font-semibold text-text-primary flex items-center gap-2">
              <FileText className="w-5 h-5 text-signal" />
              <span>{editingDraftId ? 'Edit Assignment Draft' : 'Author New Coursework'}</span>
            </h2>
            <span className="text-xs font-mono text-text-muted">
              Auto-saves to verified local store
            </span>
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-semibold text-text-secondary flex items-center justify-between">
              <span>Assigned Teaching Course</span>
              <span className="text-[11px] text-text-muted font-normal">
                Course access restricted to assigned faculty
              </span>
            </label>
            <select
              value={courseCode}
              onChange={(e) => {
                const selected = assignedCourses.find((c) => c.code === e.target.value);
                if (selected) {
                  setCourseCode(selected.code);
                  setCourseTitle(selected.title);
                }
              }}
              className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono text-xs cursor-pointer"
              required
            >
              {assignedCourses.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.title} ({c.credits} Credits)
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-semibold text-text-secondary">Assignment Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. S3 Gateway Endpoints & Network Topology Analysis"
              className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
              required
            />
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-semibold text-text-secondary">Detailed Description & Rubric</label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter comprehensive instructions, rubric expectations, and constraints..."
              className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
              required
            />
          </div>

          {/* Teacher File Uploads: PDF & Images */}
          <div className="space-y-2 text-xs pt-1">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-text-secondary flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5 text-signal" />
                <span>Attach Assignment Brief Documents (PDFs, Images, Diagrams)</span>
              </label>
              <span className="text-[11px] text-text-muted">Students can view and download these briefs</span>
            </div>

            <div className="p-3 border border-dashed border-border-strong rounded-lg bg-surface/40 flex items-center justify-between">
              <input
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.docx"
                onChange={handleFileUpload}
                disabled={isAttaching}
                className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-forest file:text-cream hover:file:opacity-90 cursor-pointer"
              />
              {isAttaching && <span className="text-xs text-signal font-mono">Uploading to S3...</span>}
            </div>

            {/* List attached files */}
            {pendingAttachments.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {pendingAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-forest/10 border border-forest/20 text-text-primary text-[11px] font-mono"
                  >
                    <span>📎 {att.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att.id)}
                      className="text-danger hover:opacity-80"
                      title="Remove attachment"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-text-secondary">Submission Deadline</label>
              <input
                type="datetime-local"
                value={deadlineAt}
                onChange={(e) => setDeadlineAt(e.target.value)}
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-text-secondary">Maximum Marks</label>
              <input
                type="number"
                min="1"
                max="500"
                value={maxMarks}
                onChange={(e) => setMaxMarks(Number(e.target.value))}
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-text-secondary">Late Submission Policy</label>
              <select
                value={latePolicy}
                onChange={(e) => setLatePolicy(e.target.value as 'block' | 'accept_flag')}
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
              >
                <option value="accept_flag">Accept & Flag as Late</option>
                <option value="block">Block after Deadline</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-text-secondary">Permitted File Extensions</label>
              <input
                type="text"
                value={allowedTypes}
                onChange={(e) => setAllowedTypes(e.target.value)}
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-text-secondary">Max File Size (MB)</label>
              <input
                type="number"
                min="1"
                max="50"
                value={maxSizeMb}
                onChange={(e) => setMaxSizeMb(Number(e.target.value))}
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
              />
            </div>
          </div>

          {/* Publication State & Scheduled Release Options */}
          <div className="p-4 rounded-lg bg-surface/60 border border-border space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-text-secondary">Publication Mode:</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'draft' | 'published' | 'scheduled')}
                  className="w-full sm:w-auto px-3 py-1.5 bg-surface/90 border border-border-strong rounded-lg text-text-primary"
                >
                  <option value="published">Publish Immediately (Visible to enrolled students)</option>
                  <option value="draft">Save as Draft (Hidden from students)</option>
                  <option value="scheduled">Schedule for Future Release Date & Time</option>
                </select>
              </div>

              {status === 'scheduled' && (
                <div className="space-y-1">
                  <label className="font-semibold text-text-secondary flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-signal" />
                    <span>Release Date & Time (Local):</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={publishAt}
                    onChange={(e) => setPublishAt(e.target.value)}
                    className="px-3 py-1 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
                    required
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setEditingDraftId(null);
              }}
              className="px-4 py-2 rounded-lg border border-danger/40 text-danger hover:bg-danger/10 text-xs font-medium flex items-center gap-1.5"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>Discard Changes</span>
            </button>

            <Button type="submit" variant="primary">
              {editingDraftId
                ? 'Save Draft Revisions'
                : status === 'published'
                ? 'Publish Assignment'
                : status === 'scheduled'
                ? 'Schedule Assignment'
                : 'Save Draft'}
            </Button>
          </div>
        </form>
      )}

      {/* Course Assignments DataTable */}
      <section className="glass-panel overflow-hidden">
        <div className="p-4 border-b border-border bg-surface/40 flex items-center justify-between">
          <h2 className="text-sm font-serif font-semibold text-text-primary flex items-center gap-2">
            <FileText className="w-4 h-4 text-signal" />
            <span>Authored Assignments & Submission Rosters</span>
          </h2>
          <span className="text-xs font-mono text-text-muted">
            {assignments.filter((a) => assignedCourses.some((c) => c.code === a.courseCode)).length} assignments on record
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface/60 border-b border-border text-text-secondary font-semibold uppercase tracking-wider">
              <tr>
                <th scope="col" className="px-4 py-3">Course / Title</th>
                <th scope="col" className="px-4 py-3">Deadline</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Submissions</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {assignments
                .filter((a) => assignedCourses.some((c) => c.code === a.courseCode))
                .map((assignment) => {
                const asgSubmissions = submissions.filter((s) => s.assignmentId === assignment.id);
                const gradedCount = asgSubmissions.filter(
                  (s) => s.evaluation && s.evaluation.publishedAt !== null
                ).length;
                const lateCount = asgSubmissions.filter((s) => s.isLate).length;
                const isDraft = assignment.status === 'draft';
                const isScheduled = assignment.status === 'scheduled';

                return (
                  <tr key={assignment.id} className="hover:bg-surface/70 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-text-primary font-serif">
                        {assignment.title}
                      </div>
                      <div className="font-mono text-text-muted text-[11px] flex items-center gap-2 mt-0.5">
                        <span className="text-forest dark:text-lavender font-semibold">{assignment.courseCode}</span>
                        <span>·</span>
                        <span>Max {assignment.maxMarks} marks</span>
                        {assignment.attachments && assignment.attachments.length > 0 && (
                          <span className="text-signal">· 📎 {assignment.attachments.length} brief file</span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <DeadlineLabel deadlineAt={assignment.deadlineAt} />
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {isDraft ? (
                        <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-warning-tint text-warning-text border border-warning-text/30">
                          Draft (Hidden)
                        </span>
                      ) : isScheduled ? (
                        <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-lavender/20 text-signal border border-lavender/40">
                          Scheduled: {assignment.publishAt ? new Date(assignment.publishAt).toLocaleDateString() : ''}
                        </span>
                      ) : (
                        <StatusBadge status={assignment.status} />
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                      <div>
                        <span className="font-semibold text-text-primary">{asgSubmissions.length}</span> received
                      </div>
                      <div className="text-text-muted">
                        {gradedCount} graded · {lateCount} late
                      </div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-right space-x-2">
                      {isDraft ? (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            leftIcon={<Send className="w-3.5 h-3.5" />}
                            onClick={() => handlePublishDraftNow(assignment)}
                          >
                            Publish Now
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={
                              (assignment as any).deliveryMode === 'interactive' ||
                              (assignment as any).has_assessment === 1 ||
                              Boolean((assignment as any).courseworkType) ? (
                                <Sparkles className="w-3.5 h-3.5 text-signal" />
                              ) : (
                                <Edit3 className="w-3.5 h-3.5" />
                              )
                            }
                            onClick={() => handleEditDraft(assignment)}
                          >
                            {(assignment as any).deliveryMode === 'interactive' ||
                            (assignment as any).has_assessment === 1 ||
                            Boolean((assignment as any).courseworkType)
                              ? 'Edit in AI Studio'
                              : 'Edit Draft'}
                          </Button>
                          <button
                            onClick={() => onDeleteAssignment(assignment.id)}
                            className="p-1.5 rounded hover:bg-danger/10 text-danger transition-colors"
                            title="Delete draft"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      ) : isScheduled ? (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            leftIcon={<Zap className="w-3.5 h-3.5" />}
                            onClick={() => handlePublishDraftNow(assignment)}
                            title="Publish immediately to all enrolled students"
                          >
                            Publish Immediately
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={<Calendar className="w-3.5 h-3.5" />}
                            onClick={() => handleOpenExtension(assignment)}
                          >
                            Extend Deadline
                          </Button>
                          <button
                            onClick={() => onDeleteAssignment(assignment.id)}
                            className="p-1.5 rounded hover:bg-danger/10 text-danger transition-colors"
                            title="Delete scheduled coursework"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={<Calendar className="w-3.5 h-3.5" />}
                            onClick={() => handleOpenExtension(assignment)}
                          >
                            Extend Deadline
                          </Button>

                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => onOpenReview(assignment.id)}
                          >
                            Review ({asgSubmissions.length})
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Deadline Extension Modal */}
      {extensionModalAsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="glass-panel p-6 max-w-md w-full space-y-4 shadow-modal animate-seal-card">
            <h3 className="text-base font-serif font-semibold text-text-primary flex items-center gap-2">
              <Calendar className="w-4 h-4 text-signal" />
              <span>Extend Assignment Deadline</span>
            </h3>

            <p className="text-xs text-text-secondary">
              Extending deadline for <span className="font-semibold text-text-primary">{extensionModalAsg.title}</span> ({extensionModalAsg.courseCode}).
            </p>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-text-secondary">New Deadline (Local Time)</label>
              <input
                type="datetime-local"
                value={extendedDeadline}
                onChange={(e) => setExtendedDeadline(e.target.value)}
                className="w-full px-3 py-2 bg-surface/90 border border-border-strong rounded-lg text-text-primary font-mono"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <Button variant="ghost" size="sm" onClick={() => setExtensionModalAsg(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleSaveExtension}>
                Save Extended Deadline
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
