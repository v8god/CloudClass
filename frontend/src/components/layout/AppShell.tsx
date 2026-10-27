import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  BookOpen,
  CheckSquare,
  Users,
  Shield,
  Sun,
  Moon,
  FileText,
  LogOut,
} from 'lucide-react';
import { clsx } from 'clsx';

export type ActiveRole = 'student' | 'teacher' | 'admin';

interface AppShellProps {
  children: React.ReactNode;
  activeRole: ActiveRole;
  onRoleChange: (role: ActiveRole) => void;
  currentPath: string;
  onNavigate: (path: string) => void;
  userEmail?: string;
  userName?: string;
  onSignOut?: () => void;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  activeRole,
  onRoleChange,
  currentPath,
  onNavigate,
  userEmail = 'vasundhara@cloudclass.edu',
  userName = 'Vasundhara Dixit',
  onSignOut,
}) => {
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem('cloudclass-theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (savedTheme === 'dark' || (!savedTheme && prefersDark)) {
      setIsDarkMode(true);
      document.documentElement.classList.add('dark');
    } else {
      setIsDarkMode(false);
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDarkMode;
    setIsDarkMode(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('cloudclass-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('cloudclass-theme', 'light');
    }
  };

  const navLinks = {
    student: [
      { path: '/student', label: 'My Assignments', icon: <BookOpen className="w-4 h-4" /> },
      { path: '/student/results', label: 'My Results', icon: <CheckSquare className="w-4 h-4" /> },
    ],
    teacher: [
      { path: '/teacher', label: 'Course Assignments', icon: <BookOpen className="w-4 h-4" /> },
      { path: '/teacher/review', label: 'Review Submissions', icon: <FileText className="w-4 h-4" /> },
    ],
    admin: [
      { path: '/admin', label: 'Management & Audit', icon: <Shield className="w-4 h-4" /> },
      { path: '/admin/users', label: 'Users & Roles', icon: <Users className="w-4 h-4" /> },
    ],
  }[activeRole];

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text-primary">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-20 bg-surface border-b border-border shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => onNavigate(`/${activeRole}`)}>
            <div className="w-9 h-9 rounded-md bg-accent flex items-center justify-center text-white shadow-sm">
              <GraduationCap className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <span className="font-serif font-semibold text-lg text-text-primary tracking-tight">
                CloudClass
              </span>
              <span className="hidden sm:inline-block ml-2 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-signal/15 text-text-primary font-semibold">
                MVP v0.1
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main Navigation">
            {navLinks.map((link) => {
              const isActive = currentPath === link.path;
              return (
                <button
                  key={link.path}
                  onClick={() => onNavigate(link.path)}
                  className={clsx(
                    'flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-accent/10 text-accent font-semibold'
                      : 'text-text-secondary hover:text-text-primary hover:bg-bg'
                  )}
                >
                  {link.icon}
                  <span>{link.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Role Switcher, Dark Mode, Profile */}
          <div className="flex items-center gap-3">
            {/* Role Switcher Pill for Development & Verification */}
            <div className="flex items-center bg-bg border border-border rounded-full p-0.5 text-xs">
              {(['student', 'teacher', 'admin'] as const).map((role) => (
                <button
                  key={role}
                  onClick={() => {
                    onRoleChange(role);
                    onNavigate(`/${role}`);
                  }}
                  className={clsx(
                    'px-2.5 py-1 rounded-full capitalize font-medium transition-all text-xs',
                    activeRole === role
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-text-muted hover:text-text-primary'
                  )}
                  title={`Switch view to ${role}`}
                >
                  {role}
                </button>
              ))}
            </div>

            {/* Dark Mode Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-md hover:bg-bg text-text-muted hover:text-text-primary transition-colors"
              title={isDarkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-label="Toggle theme"
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-warning-text" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* User Profile Info */}
            <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-border text-xs" title={userEmail}>
              <div className="w-7 h-7 rounded-full bg-accent/15 text-accent flex items-center justify-center font-semibold">
                {userName.charAt(0)}
              </div>
              <div className="leading-tight">
                <p className="font-medium text-text-primary">{userName}</p>
                <p className="text-[11px] text-text-muted capitalize">{activeRole}</p>
              </div>
            </div>

            {/* Sign Out Button */}
            {onSignOut && (
              <button
                onClick={onSignOut}
                className="p-2 rounded-md hover:bg-bg text-text-muted hover:text-danger transition-colors"
                title="Sign out of CloudClass"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Sub-Navigation Bar */}
        <div className="md:hidden border-t border-border px-4 py-2 flex items-center justify-around bg-surface">
          {navLinks.map((link) => {
            const isActive = currentPath === link.path;
            return (
              <button
                key={link.path}
                onClick={() => onNavigate(link.path)}
                className={clsx(
                  'flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium',
                  isActive
                    ? 'text-accent font-semibold'
                    : 'text-text-secondary'
                )}
              >
                {link.icon}
                <span>{link.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Page Canvas */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-seal-card">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-surface border-t border-border py-4 mt-auto text-xs text-text-muted text-center font-mono">
        CloudClass · AWS Serverless Architecture · Verified WCAG 2.2 AA Contrast
      </footer>
    </div>
  );
};
