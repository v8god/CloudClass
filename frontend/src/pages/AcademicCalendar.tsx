import React, { useState } from 'react';
import { MockAssignment, MockSubmission, MockCourse } from '../lib/mockData.js';
import { Button } from '../components/ui/Button.js';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  ArrowRight,
  Filter,
} from 'lucide-react';
import { clsx } from 'clsx';

interface AcademicCalendarProps {
  role: 'student' | 'teacher';
  assignments: MockAssignment[];
  submissions: MockSubmission[];
  courses: MockCourse[];
  studentId: string;
  onOpenAssignment: (id: string) => void;
  onOpenReview: (id: string) => void;
}

export const AcademicCalendar: React.FC<AcademicCalendarProps> = ({
  role,
  assignments,
  submissions,
  courses,
  studentId,
  onOpenAssignment,
  onOpenReview,
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('all');
  const [selectedEventAssignment, setSelectedEventAssignment] = useState<MockAssignment | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  // Calendar math
  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  // Role-based course enrollment isolation
  const availableCourses =
    role === 'student'
      ? courses.filter((c) => c.enrolledStudentIds && c.enrolledStudentIds.includes(studentId))
      : courses;

  const enrolledCourseCodes = availableCourses.map((c) => c.code);

  const baseAssignments =
    role === 'student'
      ? assignments.filter((a) => enrolledCourseCodes.includes(a.courseCode))
      : assignments;

  // Filter assignments by course if selected
  const filteredAssignments =
    selectedCourseFilter === 'all'
      ? baseAssignments
      : baseAssignments.filter((a) => a.courseCode === selectedCourseFilter);

  // Helper to find events for a specific date
  const getEventsForDate = (day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    return filteredAssignments.filter((asg) => {
      const deadlineDate = asg.deadlineAt.split('T')[0];
      const publishDate = asg.publishAt ? asg.publishAt.split('T')[0] : asg.publishedAt ? asg.publishedAt.split('T')[0] : '';
      return deadlineDate === dateStr || publishDate === dateStr;
    });
  };

  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const blanksArray = Array.from({ length: firstDayIndex }, (_, i) => i);

  return (
    <div className="space-y-6 animate-seal-card">
      {/* Calendar Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-forest/10 text-forest dark:bg-lavender/15 dark:text-lavender text-xs font-mono font-medium mb-2 border border-forest/20 dark:border-lavender/30">
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>{role === 'student' ? 'Student Deadlines & Results Pacing' : 'Faculty Coursework Timelines'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-text-primary">
            {role === 'student' ? 'Academic Coursework Calendar' : 'Faculty Scheduling & Evaluation Calendar'}
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            {role === 'student'
              ? 'View due dates, track your submitted revisions, and inspect published evaluation dates.'
              : 'Orchestrate scheduled releases, monitor class submission cutoffs, and track grading windows.'}
          </p>
        </div>

        {/* Filter and Month Navigation */}
        <div className="flex items-center gap-3">
          {/* Course filter */}
          <div className="flex items-center gap-1.5 bg-surface/80 border border-border px-3 py-1.5 rounded-xl text-xs">
            <Filter className="w-3.5 h-3.5 text-text-muted" />
            <select
              value={selectedCourseFilter}
              onChange={(e) => setSelectedCourseFilter(e.target.value)}
              className="bg-transparent text-text-primary outline-none cursor-pointer"
            >
              <option value="all">All Courses</option>
              {availableCourses.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>

          {/* Month Stepper */}
          <div className="flex items-center bg-surface/80 border border-border rounded-xl p-1 text-xs shadow-sm">
            <button
              onClick={prevMonth}
              className="p-1.5 rounded-lg hover:bg-surface text-text-secondary transition-colors"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 font-serif font-semibold text-text-primary">
              {monthNames[month]} {year}
            </span>
            <button
              onClick={nextMonth}
              className="p-1.5 rounded-lg hover:bg-surface text-text-secondary transition-colors"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Role-Specific Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs font-mono p-3 glass-panel">
        <span className="text-text-muted font-sans font-semibold">Legend:</span>
        {role === 'student' ? (
          <>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-danger" />
              <span>Assignment Deadline</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-success" />
              <span>Submitted Work</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-signal" />
              <span>Grades Published</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-lavender" />
              <span>Scheduled Release</span>
            </span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-signal" />
              <span>Scheduled Release Date</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-danger" />
              <span>Submission Cutoff</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-warning-text" />
              <span>Grading Review Window</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-success" />
              <span>All Grades Published</span>
            </span>
          </>
        )}
      </div>

      {/* Main Calendar Grid */}
      <div className="glass-panel overflow-hidden">
        {/* Days of week header */}
        <div className="grid grid-cols-7 border-b border-border bg-surface/50 text-center text-xs font-semibold uppercase font-mono py-2 text-text-secondary">
          <span>Sun</span>
          <span>Mon</span>
          <span>Tue</span>
          <span>Wed</span>
          <span>Thu</span>
          <span>Fri</span>
          <span>Sat</span>
        </div>

        {/* Calendar Day Tiles */}
        <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-border">
          {/* Leading blank slots */}
          {blanksArray.map((_, i) => (
            <div key={`blank-${i}`} className="min-h-[110px] bg-surface/20 p-2" />
          ))}

          {/* Month Days */}
          {daysArray.map((day) => {
            const dayEvents = getEventsForDate(day);
            const isToday =
              new Date().getDate() === day &&
              new Date().getMonth() === month &&
              new Date().getFullYear() === year;

            return (
              <div
                key={`day-${day}`}
                className={clsx(
                  'min-h-[110px] p-2 transition-colors flex flex-col justify-between',
                  isToday ? 'bg-lavender/10 font-bold' : 'hover:bg-surface/60'
                )}
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span
                    className={clsx(
                      'w-6 h-6 rounded-full flex items-center justify-center',
                      isToday ? 'bg-forest text-cream dark:bg-lavender dark:text-forest' : 'text-text-primary'
                    )}
                  >
                    {day}
                  </span>
                  {dayEvents.length > 0 && (
                    <span className="text-[10px] text-text-muted">{dayEvents.length} event{dayEvents.length > 1 ? 's' : ''}</span>
                  )}
                </div>

                {/* Day events pills */}
                <div className="space-y-1 mt-1.5 min-w-0">
                  {dayEvents.map((asg) => {
                    const isDeadline = asg.deadlineAt.split('T')[0] === `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const sub = submissions.find(
                      (s) => s.assignmentId === asg.id && s.studentId === studentId
                    );
                    const isGraded = Boolean(sub?.evaluation?.publishedAt);

                    if (role === 'student') {
                      return (
                        <div
                          key={asg.id}
                          onClick={() => setSelectedEventAssignment(asg)}
                          className={clsx(
                            'p-1 rounded text-[11px] truncate cursor-pointer transition-all border',
                            isGraded
                              ? 'bg-signal/15 text-signal border-signal/30 hover:bg-signal/25'
                              : sub
                              ? 'bg-success/15 text-success border-success/30 hover:bg-success/25'
                              : isDeadline
                              ? 'bg-danger/15 text-danger border-danger/30 hover:bg-danger/25'
                              : 'bg-lavender/15 text-signal border-lavender/30'
                          )}
                          title={`${asg.courseCode}: ${asg.title}`}
                        >
                          <span className="font-semibold">{asg.courseCode}:</span> {asg.title}
                        </div>
                      );
                    } else {
                      // Teacher View
                      const asgSubmissions = submissions.filter((s) => s.assignmentId === asg.id);
                      const isScheduled = asg.status === 'scheduled';

                      return (
                        <div
                          key={asg.id}
                          onClick={() => setSelectedEventAssignment(asg)}
                          className={clsx(
                            'p-1 rounded text-[11px] truncate cursor-pointer transition-all border',
                            isScheduled
                              ? 'bg-signal/15 text-signal border-signal/30 hover:bg-signal/25'
                              : isDeadline
                              ? 'bg-danger/15 text-danger border-danger/30 hover:bg-danger/25'
                              : 'bg-forest/15 text-forest dark:text-lavender border-forest/30'
                          )}
                          title={`${asg.courseCode}: ${asg.title} (${asgSubmissions.length} received)`}
                        >
                          <span className="font-semibold">{asg.courseCode}:</span>{' '}
                          {isDeadline ? `Deadline (${asgSubmissions.length} sub)` : asg.title}
                        </div>
                      );
                    }
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Event Action Drawer / Modal */}
      {selectedEventAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="glass-panel p-6 max-w-lg w-full space-y-4 shadow-modal animate-seal-card">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded bg-forest/10 text-forest dark:bg-lavender/15 dark:text-lavender">
                {selectedEventAssignment.courseCode} · {selectedEventAssignment.courseTitle}
              </span>
              <button
                onClick={() => setSelectedEventAssignment(null)}
                className="text-text-muted hover:text-text-primary text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <h3 className="text-lg font-serif font-semibold text-text-primary">
              {selectedEventAssignment.title}
            </h3>

            <p className="text-xs text-text-secondary leading-relaxed line-clamp-3">
              {selectedEventAssignment.description}
            </p>

            <div className="p-3 rounded-lg bg-surface/60 border border-border text-xs space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-text-muted">Deadline:</span>
                <span className="font-semibold text-text-primary">
                  {new Date(selectedEventAssignment.deadlineAt).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Max Marks:</span>
                <span className="text-text-primary">{selectedEventAssignment.maxMarks} marks</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Instructor:</span>
                <span className="text-text-primary">{selectedEventAssignment.teacherName}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <Button variant="ghost" size="sm" onClick={() => setSelectedEventAssignment(null)}>
                Close
              </Button>

              {role === 'student' ? (
                <Button
                  variant="primary"
                  size="sm"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => {
                    const id = selectedEventAssignment.id;
                    setSelectedEventAssignment(null);
                    onOpenAssignment(id);
                  }}
                >
                  Go to Assignment
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => {
                    const id = selectedEventAssignment.id;
                    setSelectedEventAssignment(null);
                    onOpenReview(id);
                  }}
                >
                  Review Submissions
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
