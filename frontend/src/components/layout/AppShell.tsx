import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  CheckSquare,
  Users,
  Shield,
  Sun,
  Moon,
  FileText,
  LogOut,
  Calendar,
  GraduationCap,
} from 'lucide-react';
import { clsx } from 'clsx';

export type ActiveRole = 'student' | 'teacher' | 'admin';

interface AppShellProps {
  children: React.ReactNode;
  activeRole: ActiveRole;
  currentPath: string;
  onNavigate: (path: string) => void;
  userEmail?: string;
  userName?: string;
  onSignOut?: () => void;
  isSharedMode?: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  activeRole,
  currentPath,
  onNavigate,
  userEmail = 'vasundhara@cloudclass.edu',
  userName = 'Vasundhara Dixit',
  onSignOut,
  isSharedMode = true,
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
      { path: '/student', label: 'My Coursework', icon: <BookOpen className="w-4 h-4" /> },
      { path: '/student/calendar', label: 'Academic Calendar', icon: <Calendar className="w-4 h-4" /> },
      { path: '/student/courses', label: 'Enrolled Courses', icon: <GraduationCap className="w-4 h-4" /> },
      { path: '/student/results', label: 'My Results', icon: <CheckSquare className="w-4 h-4" /> },
    ],
    teacher: [
      { path: '/teacher', label: 'Course Assignments', icon: <BookOpen className="w-4 h-4" /> },
      { path: '/teacher/review', label: 'Review Submissions', icon: <FileText className="w-4 h-4" /> },
      { path: '/teacher/calendar', label: 'Teaching Calendar', icon: <Calendar className="w-4 h-4" /> },
    ],
    admin: [
      { path: '/admin', label: 'Audit Log', icon: <Shield className="w-4 h-4" /> },
      { path: '/admin/users', label: 'Users & RBAC', icon: <Users className="w-4 h-4" /> },
      { path: '/admin/courses', label: 'Courses & Curriculum', icon: <BookOpen className="w-4 h-4" /> },
      { path: '/admin/documents', label: 'Document Repository', icon: <FileText className="w-4 h-4" /> },
    ],
  }[activeRole];

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text-primary relative selection:bg-lavender selection:text-forest">
      {/* Liquid Glass Ambient Background Orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10" aria-hidden="true">
        <div className="absolute -top-32 -left-32 w-[30rem] h-[30rem] rounded-full bg-lavender/30 dark:bg-lavender/10 blur-3xl liquid-orb-1" />
        <div className="absolute top-1/3 -right-32 w-[34rem] h-[34rem] rounded-full bg-sage/35 dark:bg-forest/20 blur-3xl liquid-orb-2" />
        <div className="absolute -bottom-36 left-1/3 w-[30rem] h-[30rem] rounded-full bg-mist/80 dark:bg-lavender/5 blur-3xl liquid-orb-3" />
      </div>

      {/* Top Glass Navigation Bar */}
      <header className="sticky top-0 z-30 glass-nav">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Logo & Title */}
          <div
            className="flex items-center gap-3 cursor-pointer group"
            onClick={() => onNavigate(`/${activeRole}`)}
          >
            <img
              src="/logo.png"
              alt="CloudClass Logo"
              className="w-10 h-10 object-contain drop-shadow-sm group-hover:scale-105 transition-transform"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-serif font-bold text-xl text-text-primary tracking-tight">
                  CloudClass
                </span>
                <span className="hidden sm:inline-block ml-1 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded-full bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender font-semibold border border-forest/20 dark:border-lavender/30">
                  Cloud Portal
                </span>
              </div>
              <p className="text-[10px] text-text-muted font-sans hidden sm:block">
                Learn · Grow · Achieve
              </p>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1.5 p-1 rounded-xl bg-surface/70 border border-border/80 backdrop-blur-md shadow-xs" aria-label="Main Navigation">
            {navLinks.map((link) => {
              const isActive =
                currentPath === link.path ||
                (link.path !== `/${activeRole}` && currentPath.startsWith(link.path));
              return (
                <button
                  key={link.path}
                  onClick={() => onNavigate(link.path)}
                  className={clsx(
                    'flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all duration-150',
                    isActive
                      ? 'bg-forest text-cream dark:bg-lavender dark:text-forest font-semibold shadow-xs'
                      : 'text-text-secondary hover:text-text-primary hover:bg-surface/80'
                  )}
                >
                  {link.icon}
                  <span>{link.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Connection Pill, Verified Role Badge, Dark Mode, Profile */}
          <div className="flex items-center gap-3">
            {/* Multi-Device Shared Host Connection Status Pill */}
            <div
              className={clsx(
                'hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono border shadow-xs select-none',
                isSharedMode
                  ? 'bg-signal/15 border-signal/30 text-text-primary'
                  : 'bg-warning/15 border-warning/30 text-warning-text'
              )}
              title={
                isSharedMode
                  ? 'Active multi-device shared data: All actions sync in real-time across devices'
                  : 'Operating in isolated offline demo mode'
              }
            >
              <span className={clsx('w-1.5 h-1.5 rounded-full', isSharedMode ? 'bg-signal animate-pulse' : 'bg-warning')} />
              <span className="font-semibold text-[10px] tracking-wide">
                {isSharedMode ? 'SHARED HOST' : 'OFFLINE MODE'}
              </span>
            </div>

            {/* Authoritative Verified Role Badge (Enforced & Read-Only) */}
            <div
              className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface/90 border border-border text-xs shadow-xs font-mono select-none"
              title={`Authenticated security role: ${activeRole}`}
            >
              <Shield className="w-3.5 h-3.5 text-forest dark:text-lavender shrink-0" />
              <span className="capitalize font-semibold text-text-primary text-[11px] tracking-wide">
                {activeRole}
              </span>
            </div>

            {/* Dark Mode Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg hover:bg-surface text-text-muted hover:text-text-primary transition-colors border border-transparent hover:border-border"
              title={isDarkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-label="Toggle theme"
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-warning-text" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* User Profile Avatar Link */}
            <div
              onClick={() => onNavigate('/profile')}
              className={clsx(
                'flex items-center gap-2 pl-2 border-l border-border text-xs cursor-pointer hover:opacity-80 transition-opacity p-1 rounded-lg',
                currentPath === '/profile' && 'bg-surface/80'
              )}
              title={`User Profile: ${userName} (${userEmail})`}
            >
              <div className="w-8 h-8 rounded-full bg-forest text-cream dark:bg-lavender dark:text-forest flex items-center justify-center font-bold font-serif shadow-sm">
                {userName.charAt(0)}
              </div>
              <div className="leading-tight hidden lg:block text-left">
                <p className="font-semibold text-text-primary truncate max-w-[130px]">{userName}</p>
                <p className="text-[10px] text-text-muted capitalize font-mono">{activeRole}</p>
              </div>
            </div>

            {/* Sign Out Button */}
            {onSignOut && (
              <button
                onClick={onSignOut}
                className="p-2 rounded-lg hover:bg-danger/10 text-text-muted hover:text-danger transition-colors"
                title="Sign out of CloudClass"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Navigation Sub-Bar */}
        <div className="md:hidden border-t border-border px-4 py-2 flex items-center justify-around bg-surface/80 backdrop-blur-md overflow-x-auto">
          {navLinks.map((link) => {
            const isActive = currentPath === link.path;
            return (
              <button
                key={link.path}
                onClick={() => onNavigate(link.path)}
                className={clsx(
                  'flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap',
                  isActive
                    ? 'text-forest dark:text-lavender font-bold'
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 relative">
        {children}
      </main>

      {/* Footer */}
      <footer className="glass-nav py-4 mt-auto text-xs text-text-muted text-center font-mono border-t border-border">
        CloudClass · Liquid Glass Aesthetic · AWS Serverless Architecture Verified
      </footer>
    </div>
  );
};
