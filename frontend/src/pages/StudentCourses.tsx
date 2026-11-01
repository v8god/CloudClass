import React from 'react';
import { MockCourse } from '../lib/mockData.js';
import { BookOpen, User, Mail, Clock, Calendar } from 'lucide-react';

interface StudentCoursesProps {
  courses: MockCourse[];
  studentId: string;
  onOpenCalendar: () => void;
}

export const StudentCourses: React.FC<StudentCoursesProps> = ({
  courses,
  studentId,
  onOpenCalendar,
}) => {
  // Filter courses the student is explicitly enrolled in (unassigned courses are hidden)
  const enrolledCourses = courses.filter((c) =>
    c.enrolledStudentIds && c.enrolledStudentIds.includes(studentId)
  );

  return (
    <div className="space-y-8 animate-seal-card">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-forest/10 text-forest dark:bg-lavender/15 dark:text-lavender text-xs font-mono font-medium mb-2 border border-forest/20 dark:border-lavender/30">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Academic Curriculum 2026-27</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-text-primary">
            My Enrolled Courses & Faculty
          </h1>
          <p className="text-sm text-text-secondary mt-1 max-w-2xl">
            Official list of university courses, credit distribution, assigned professors, and scheduled lecture timings.
          </p>
        </div>

        <button
          onClick={onOpenCalendar}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface/80 border border-border text-xs font-medium text-text-primary hover:bg-forest hover:text-cream transition-all shadow-sm self-start sm:self-auto"
        >
          <Calendar className="w-4 h-4 text-signal" />
          <span>View Course Calendar</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {enrolledCourses.map((course) => (
          <div
            key={course.code}
            className="glass-panel glass-panel-hover p-6 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-forest/10 text-forest dark:bg-lavender/15 dark:text-lavender border border-forest/20 dark:border-lavender/30">
                  {course.code}
                </span>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-sage/20 text-text-secondary">
                  {course.credits} Credits
                </span>
              </div>

              <h2 className="text-lg font-serif font-semibold text-text-primary leading-snug">
                {course.title}
              </h2>

              <p className="text-xs text-text-secondary">
                {course.department}
              </p>
            </div>

            <div className="space-y-3 pt-4 border-t border-border text-xs">
              {/* Assigned Professor */}
              <div className="p-3 rounded-lg bg-surface/60 border border-border/80 space-y-1.5">
                <div className="flex items-center gap-2 text-text-muted font-medium">
                  <User className="w-3.5 h-3.5 text-signal" />
                  <span>Assigned Instructor:</span>
                </div>
                <p className="font-serif font-semibold text-text-primary pl-5">
                  {course.teacherName}
                </p>
                <div className="flex items-center gap-2 text-[11px] text-text-muted font-mono pl-5">
                  <Mail className="w-3 h-3 text-text-muted" />
                  <span>{course.teacherEmail}</span>
                </div>
              </div>

              {/* Class Schedule */}
              <div className="flex items-center justify-between text-[11px] font-mono text-text-muted px-1">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-forest dark:text-lavender" />
                  <span>{course.scheduleDay}</span>
                </div>
                <span>{course.scheduleTime}</span>
              </div>

              {/* Enrollment Count */}
              <div className="flex items-center justify-between text-[11px] text-text-muted px-1 pt-1 border-t border-border/60">
                <span>Class Size:</span>
                <span className="font-mono font-medium text-text-primary">{course.enrolledCount} enrolled</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
