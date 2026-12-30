import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  X,
  ArrowLeft,
} from 'lucide-react';
import { clsx } from 'clsx';
import { Button } from '../components/ui/Button.js';
import { api } from '../lib/api.js';
import { MockCourse } from '../lib/mockData.js';

interface TeacherStudentsProps {
  courses: MockCourse[];
  teacherEmail?: string;
  onNavigateHome?: () => void;
}

interface StudentRecord {
  id: string;
  email: string;
  fullName: string;
  department?: string | null;
  studentId: string;
  status: string;
  courses: Array<{ id: string; code: string; title: string }>;
  submissionsCount: number;
  attemptsCount: number;
}

export const TeacherStudents: React.FC<TeacherStudentsProps> = ({
  courses,
  onNavigateHome,
}) => {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('all');
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const data = await api.getTeacherStudents();
        setStudents(data);
      } catch (err) {
        console.warn('Could not load teacher students:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      s.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.studentId.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCourse =
      selectedCourseFilter === 'all' ||
      s.courses.some((c) => c.code === selectedCourseFilter);

    return matchesSearch && matchesCourse;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-2xl glass-nav border border-border/80 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-forest/10 dark:bg-lavender/20 border border-forest/20 dark:border-lavender/30 flex items-center justify-center text-forest dark:text-lavender">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-serif font-bold text-text-primary tracking-tight">
                Student Directory & Course Rosters
              </h1>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full font-bold bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender border border-forest/20">
                Course Scoped
              </span>
            </div>
            <p className="text-xs text-text-secondary">
              Authoritative roster of enrolled students across your instructed courses with submission analytics.
            </p>
          </div>
        </div>

        {/* Actions & Course Filter */}
        <div className="flex items-center gap-3">
          {onNavigateHome && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={onNavigateHome}
              className="text-xs"
            >
              Back
            </Button>
          )}
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-text-muted">Course:</span>
            <select
              value={selectedCourseFilter}
              onChange={(e) => setSelectedCourseFilter(e.target.value)}
              className="text-xs p-2 rounded-xl bg-surface border border-border text-text-primary font-medium focus:ring-1 focus:ring-signal outline-none"
            >
              <option value="all">All Instructed Courses ({courses.length})</option>
              {courses.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Search & Stats Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-3 text-text-muted" />
          <input
            type="text"
            placeholder="Search by student name, email, or institutional ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs pl-9 pr-4 py-2.5 rounded-xl bg-surface border border-border text-text-primary placeholder:text-text-muted outline-none focus:ring-2 focus:ring-signal/40"
          />
        </div>

        <div className="flex items-center gap-3 text-xs font-mono text-text-muted">
          <span>Total Enrolled Candidates: <strong className="text-text-primary">{filteredStudents.length}</strong></span>
        </div>
      </div>

      {/* Students Table */}
      {loading ? (
        <div className="p-12 text-center rounded-2xl glass-nav border border-border/80">
          <div className="w-8 h-8 rounded-full border-2 border-forest border-t-transparent animate-spin mx-auto mb-2" />
          <p className="text-xs text-text-muted font-mono">Loading course-scoped student rosters...</p>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="p-12 text-center rounded-2xl glass-nav border border-border/80 space-y-2">
          <Users className="w-8 h-8 text-text-muted mx-auto opacity-50" />
          <h3 className="font-serif font-bold text-base text-text-primary">No students found</h3>
          <p className="text-xs text-text-muted max-w-sm mx-auto">
            No enrolled students match your search criteria for the selected course filter.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl glass-nav border border-border/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead>
                <tr className="bg-surface/90 border-b border-border/80 text-left font-mono text-text-muted uppercase text-[10px]">
                  <th className="p-3.5">Candidate Name & Email</th>
                  <th className="p-3.5">Student ID</th>
                  <th className="p-3.5">Enrolled Course</th>
                  <th className="p-3.5">Submissions</th>
                  <th className="p-3.5">Online Exams</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredStudents.map((student) => (
                  <tr key={student.id} className="hover:bg-surface/50 transition-colors">
                    <td className="p-3.5 font-medium text-text-primary">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-forest text-cream dark:bg-lavender dark:text-forest flex items-center justify-center font-serif font-bold shrink-0">
                          {student.fullName.charAt(0)}
                        </div>
                        <div>
                          <p className="font-semibold text-text-primary">{student.fullName}</p>
                          <p className="text-[11px] text-text-muted font-mono">{student.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 font-mono text-text-muted">
                      {student.studentId}
                    </td>
                    <td className="p-3.5">
                      <div className="flex flex-wrap gap-1">
                        {student.courses.map((c) => (
                          <span
                            key={c.code}
                            className="font-mono text-[10px] px-2 py-0.5 rounded bg-surface border border-border font-semibold text-text-primary"
                          >
                            {c.code}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-3.5 font-mono text-text-primary font-bold">
                      {student.submissionsCount}
                    </td>
                    <td className="p-3.5 font-mono text-text-primary font-bold">
                      {student.attemptsCount}
                    </td>
                    <td className="p-3.5">
                      <span className={clsx(
                        'text-[10px] font-mono uppercase px-2 py-0.5 rounded-full font-bold',
                        student.status === 'active'
                          ? 'bg-success-tint text-success border border-success/30'
                          : 'bg-danger-tint text-danger border border-danger/30'
                      )}>
                        {student.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        onClick={() => setSelectedStudent(student)}
                        className="px-2.5 py-1 rounded-lg border border-border text-xs text-text-secondary hover:text-text-primary hover:bg-surface transition-colors"
                      >
                        Inspect Dossier
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Student Dossier Drawer */}
      {selectedStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setSelectedStudent(null)}
        >
          <div
            className="w-full max-w-lg bg-surface-solid dark:bg-[#1B2C23] border border-border rounded-2xl shadow-2xl p-6 sm:p-8 space-y-5 text-left animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-forest text-cream dark:bg-lavender dark:text-forest flex items-center justify-center font-serif font-bold text-lg">
                  {selectedStudent.fullName.charAt(0)}
                </div>
                <div>
                  <h3 className="font-serif font-bold text-lg text-text-primary">
                    {selectedStudent.fullName}
                  </h3>
                  <p className="text-xs text-text-muted font-mono">{selectedStudent.email}</p>
                </div>
              </div>

              <button
                onClick={() => setSelectedStudent(null)}
                className="p-1.5 rounded-lg hover:bg-surface text-text-muted hover:text-text-primary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-surface border border-border text-xs font-mono">
              <div>
                <span className="text-text-muted block text-[10px] uppercase">Candidate ID</span>
                <span className="font-bold text-text-primary">{selectedStudent.studentId}</span>
              </div>
              <div>
                <span className="text-text-muted block text-[10px] uppercase">Account Status</span>
                <span className="font-bold capitalize text-text-primary">{selectedStudent.status}</span>
              </div>
              <div>
                <span className="text-text-muted block text-[10px] uppercase">PDF Submissions</span>
                <span className="font-bold text-text-primary">{selectedStudent.submissionsCount}</span>
              </div>
              <div>
                <span className="text-text-muted block text-[10px] uppercase">Online Exams</span>
                <span className="font-bold text-text-primary">{selectedStudent.attemptsCount}</span>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-mono uppercase text-text-muted font-semibold block">
                Instructed Courses
              </span>
              <div className="space-y-1.5">
                {selectedStudent.courses.map((c) => (
                  <div
                    key={c.code}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-surface border border-border text-xs"
                  >
                    <span className="font-mono font-bold text-text-primary">{c.code}</span>
                    <span className="text-text-secondary truncate">{c.title}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setSelectedStudent(null)}>
                Close Dossier
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
