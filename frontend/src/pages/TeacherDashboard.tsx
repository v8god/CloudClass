import React, { useState } from 'react';
import { MockAssignment, MockSubmission } from '../lib/mockData.js';
import { DeadlineLabel } from '../components/domain/DeadlineLabel.js';
import { StatusBadge } from '../components/ui/StatusBadge.js';
import { Button } from '../components/ui/Button.js';
import { Plus } from 'lucide-react';

interface TeacherDashboardProps {
  assignments: MockAssignment[];
  submissions: MockSubmission[];
  onCreateAssignment: (assignment: Omit<MockAssignment, 'id'>) => void;
  onOpenReview: (assignmentId: string) => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  assignments,
  submissions,
  onCreateAssignment,
  onOpenReview,
}) => {
  const [isCreating, setIsCreating] = useState(false);

  // New assignment form state
  const [courseCode, setCourseCode] = useState('CCP-401');
  const [courseTitle, setCourseTitle] = useState('Cloud Computing Practitioner');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadlineAt, setDeadlineAt] = useState(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
  );
  const [maxMarks, setMaxMarks] = useState(100);
  const [latePolicy, setLatePolicy] = useState<'block' | 'accept_flag'>('accept_flag');
  const [allowedTypes, setAllowedTypes] = useState('.pdf, .docx, .zip');
  const [maxSizeMb, setMaxSizeMb] = useState(10);
  const [status, setStatus] = useState<'draft' | 'published'>('published');

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    onCreateAssignment({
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
      teacherId: 'teacher-01',
      teacherName: 'Prof. Pratham Goyal',
    });

    setIsCreating(false);
    setTitle('');
    setDescription('');
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-text-primary">
            Course Management & Assignments
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Author assignments, monitor submission receipts, and review student coursework.
          </p>
        </div>

        <Button
          variant="primary"
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => setIsCreating(!isCreating)}
        >
          {isCreating ? 'Cancel Creation' : 'Create Assignment'}
        </Button>
      </div>

      {/* Creation Modal / Form */}
      {isCreating && (
        <form
          onSubmit={handleSubmitNew}
          className="bg-surface border border-accent/40 rounded-md p-6 shadow-modal space-y-4 max-w-2xl"
        >
          <h2 className="text-lg font-serif font-semibold text-text-primary border-b border-border pb-3">
            New Assignment Draft
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-text-secondary">Course Code</label>
              <input
                type="text"
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border-strong rounded text-text-primary"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-text-secondary">Course Title</label>
              <input
                type="text"
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border-strong rounded text-text-primary"
                required
              />
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-semibold text-text-secondary">Assignment Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. S3 Gateway Endpoints & Network Topology Analysis"
              className="w-full px-3 py-2 bg-bg border border-border-strong rounded text-text-primary"
              required
            />
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-semibold text-text-secondary">Detailed Description & Prompt</label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter comprehensive instructions, rubric expectations, and constraints..."
              className="w-full px-3 py-2 bg-bg border border-border-strong rounded text-text-primary"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-text-secondary">Deadline (Local Time)</label>
              <input
                type="datetime-local"
                value={deadlineAt}
                onChange={(e) => setDeadlineAt(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border-strong rounded text-text-primary font-mono"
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
                className="w-full px-3 py-2 bg-bg border border-border-strong rounded text-text-primary font-mono"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-text-secondary">Late Submission Policy</label>
              <select
                value={latePolicy}
                onChange={(e) => setLatePolicy(e.target.value as 'block' | 'accept_flag')}
                className="w-full px-3 py-2 bg-bg border border-border-strong rounded text-text-primary"
              >
                <option value="accept_flag">Accept & Flag as Late</option>
                <option value="block">Block after Deadline</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-text-secondary">Permitted Extensions</label>
              <input
                type="text"
                value={allowedTypes}
                onChange={(e) => setAllowedTypes(e.target.value)}
                className="w-full px-3 py-2 bg-bg border border-border-strong rounded text-text-primary font-mono"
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
                className="w-full px-3 py-2 bg-bg border border-border-strong rounded text-text-primary font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-border">
            <div className="flex items-center gap-2 text-xs">
              <label className="font-semibold text-text-secondary">Publication State:</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
                className="px-2 py-1 bg-bg border border-border-strong rounded text-text-primary"
              >
                <option value="published">Publish Immediately</option>
                <option value="draft">Save as Draft (Hidden from students)</option>
              </select>
            </div>

            <Button type="submit" variant="primary">
              {status === 'published' ? 'Publish Assignment' : 'Save Draft'}
            </Button>
          </div>
        </form>
      )}

      {/* Course Assignments DataTable (design.md §9 DataTable) */}
      <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-bg/50 flex items-center justify-between">
          <h2 className="text-sm font-serif font-semibold text-text-primary">
            Assignments Roster
          </h2>
          <span className="text-xs font-mono text-text-muted">
            {assignments.length} assignments
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-bg border-b border-border text-text-secondary font-semibold uppercase tracking-wider">
              <tr>
                <th scope="col" className="px-4 py-3">Course / Title</th>
                <th scope="col" className="px-4 py-3">Deadline</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Submissions</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {assignments.map((assignment) => {
                const asgSubmissions = submissions.filter((s) => s.assignmentId === assignment.id);
                const gradedCount = asgSubmissions.filter(
                  (s) => s.evaluation && s.evaluation.publishedAt !== null
                ).length;
                const lateCount = asgSubmissions.filter((s) => s.isLate).length;

                return (
                  <tr key={assignment.id} className="hover:bg-bg/60 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-text-primary font-serif">
                        {assignment.title}
                      </div>
                      <div className="font-mono text-text-muted text-[11px]">
                        {assignment.courseCode} · Max {assignment.maxMarks} marks
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <DeadlineLabel deadlineAt={assignment.deadlineAt} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={assignment.status} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                      <div>
                        <span className="font-semibold text-text-primary">{asgSubmissions.length}</span> received
                      </div>
                      <div className="text-text-muted">
                        {gradedCount} graded · {lateCount} late
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onOpenReview(assignment.id)}
                      >
                        Review Submissions ({asgSubmissions.length})
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
