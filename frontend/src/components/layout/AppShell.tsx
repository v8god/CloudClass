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
  Sparkles,
  Activity,
  Menu,
  X,
  ChevronRight,
  ChevronLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Sliders,
  Check,
  RotateCcw,
  Palette,
  User,
  ShieldCheck,
  Upload,
  Key,
} from 'lucide-react';
import { clsx } from 'clsx';

export type ActiveRole = 'student' | 'teacher' | 'admin';

export interface WallpaperConfig {
  mode: 'celestial' | 'custom' | 'none';
  blur: number; // 0 to 24 px
  glassOpacity: number; // 15 to 92 %
  customUrl?: string;
}

const DEFAULT_WALLPAPER_CONFIG: WallpaperConfig = {
  mode: 'celestial',
  blur: 3,
  glassOpacity: 28,
  customUrl: '',
};

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  badge?: string;
  description?: string;
}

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Liquid Glass Wallpaper & Institutional Node Pop-up State
  const [wallpaperConfig, setWallpaperConfig] = useState<WallpaperConfig>(() => {
    try {
      const saved = localStorage.getItem('cloudclass_wallpaper_config');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_WALLPAPER_CONFIG;
  });
  const [isNodeModalOpen, setIsNodeModalOpen] = useState(false);
  const [activeModalTab, setActiveModalTab] = useState<'profile' | 'wallpaper'>('wallpaper');
  const [customUrlInput, setCustomUrlInput] = useState('');

  const updateWallpaperConfig = (updates: Partial<WallpaperConfig>) => {
    setWallpaperConfig((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem('cloudclass_wallpaper_config', JSON.stringify(next));
      } catch (e) {
        console.warn('Could not persist wallpaper config:', e);
      }
      return next;
    });
  };

  const handleCustomFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        updateWallpaperConfig({ mode: 'custom', customUrl: result });
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isNodeModalOpen) setIsNodeModalOpen(false);
        if (mobileMenuOpen) setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen, isNodeModalOpen]);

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

  const navLinks: Record<ActiveRole, NavItem[]> = {
    teacher: [
      {
        path: '/teacher',
        label: 'Course Assignments',
        icon: <BookOpen className="w-4 h-4" />,
        description: 'Coursework management & creation',
      },
      {
        path: '/teacher/studio',
        label: 'AI Assignment Studio',
        icon: <Sparkles className="w-4 h-4 text-signal dark:text-lavender" />,
        badge: 'AI',
        description: 'Grounded generation & multi-section builder',
      },
      {
        path: '/teacher/review',
        label: 'Review Submissions',
        icon: <FileText className="w-4 h-4" />,
        description: 'Traditional & interactive grading drawer',
      },
      {
        path: '/teacher/students',
        label: 'Student Directory',
        icon: <Users className="w-4 h-4" />,
        badge: 'Roster',
        description: 'Course-scoped student profiles & stats',
      },
      {
        path: '/teacher/calendar',
        label: 'Teaching Calendar',
        icon: <Calendar className="w-4 h-4" />,
        description: 'Academic deadlines & milestones',
      },
    ],
    student: [
      {
        path: '/student',
        label: 'My Coursework',
        icon: <BookOpen className="w-4 h-4" />,
        description: 'Coursework hub & dual-mode exams',
      },
      {
        path: '/student/courses',
        label: 'Enrolled Courses',
        icon: <GraduationCap className="w-4 h-4" />,
        description: 'Active syllabus & instructor info',
      },
      {
        path: '/student/results',
        label: 'My Results',
        icon: <CheckSquare className="w-4 h-4" />,
        description: 'Published grades & cryptographic receipts',
      },
      {
        path: '/student/calendar',
        label: 'Academic Calendar',
        icon: <Calendar className="w-4 h-4" />,
        description: 'Deadlines & exam schedules',
      },
    ],
    admin: [
      {
        path: '/admin',
        label: 'Audit Log',
        icon: <Shield className="w-4 h-4" />,
        description: 'Tamper-evident system audit trail',
      },
      {
        path: '/admin/users',
        label: 'Users & RBAC',
        icon: <Users className="w-4 h-4" />,
        description: 'Account management & structured bans',
      },
      {
        path: '/admin/courses',
        label: 'Courses & Curriculum',
        icon: <BookOpen className="w-4 h-4" />,
        description: 'Curriculum catalog & instructor assignment',
      },
      {
        path: '/admin/documents',
        label: 'Document Repository',
        icon: <FileText className="w-4 h-4" />,
        description: 'Institutional policies & regulations',
      },
      {
        path: '/admin/keys',
        label: 'API Keys & Models',
        icon: <Key className="w-4 h-4 text-signal dark:text-lavender" />,
        badge: 'AI Pool',
        description: 'Multi-provider LLM failover pool & quota alerts',
      },
      {
        path: '/admin/monitoring',
        label: 'System Monitoring',
        icon: <Activity className="w-4 h-4 text-signal dark:text-lavender" />,
        badge: 'Live',
        description: 'Real-time telemetry & AI pipeline metrics',
      },
    ],
  };

  const currentRoleLinks = navLinks[activeRole];

  // Helper to determine if link is active
  const isLinkActive = (linkPath: string) => {
    if (currentPath === linkPath) return true;
    if (linkPath === `/${activeRole}`) {
      return currentPath === linkPath;
    }
    return currentPath.startsWith(linkPath);
  };

  const activeItem = currentRoleLinks.find((item) => isLinkActive(item.path));

  return (
    <div
      className={clsx(
        'min-h-screen flex flex-col text-text-primary relative selection:bg-lavender selection:text-forest',
        wallpaperConfig.mode === 'none' ? 'bg-bg' : 'bg-transparent'
      )}
    >
      {/* Liquid Glass Wallpaper Backdrop (Image 5 Celestial Ocean by Default, Custom, or None) */}
      {wallpaperConfig.mode !== 'none' && (
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
          <div
            className="absolute inset-0 bg-cover bg-center transition-all duration-300 scale-105"
            style={{
              backgroundImage: `url(${
                wallpaperConfig.mode === 'celestial'
                  ? '/wallpapers/celestial_ocean.jpg'
                  : wallpaperConfig.customUrl || '/wallpapers/celestial_ocean.jpg'
              })`,
              filter: `blur(${wallpaperConfig.blur}px)`,
            }}
          />
          {/* Frosted Glass Ambient Overlay */}
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{
              backgroundColor: isDarkMode ? '#0E1511' : '#FAF7F0',
              opacity: wallpaperConfig.glassOpacity / 100,
            }}
          />
        </div>
      )}

      {/* Liquid Glass Ambient Background Orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0" aria-hidden="true">
        <div className="absolute -top-32 -left-32 w-[30rem] h-[30rem] rounded-full bg-lavender/30 dark:bg-lavender/10 blur-3xl liquid-orb-1" />
        <div className="absolute top-1/3 -right-32 w-[34rem] h-[34rem] rounded-full bg-sage/35 dark:bg-forest/20 blur-3xl liquid-orb-2" />
        <div className="absolute -bottom-36 left-1/3 w-[30rem] h-[30rem] rounded-full bg-mist/80 dark:bg-lavender/5 blur-3xl liquid-orb-3" />
      </div>

      {/* Top Glass Navigation Bar (Preserved Branding & Controls as in Image 1) */}
      <header className="sticky top-0 z-40 glass-nav border-b border-border/70 backdrop-blur-md">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Left Branding Zone */}
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger Drawer Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg hover:bg-surface text-text-muted hover:text-text-primary transition-colors border border-border/60"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {/* Logo & Brand Identity */}
            <div
              className="flex items-center gap-3 cursor-pointer group select-none"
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
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender font-semibold border border-forest/20 dark:border-lavender/30">
                    Cloud Portal
                  </span>
                </div>
                <p className="text-[10px] text-text-muted font-sans hidden sm:block">
                  Learn · Grow · Achieve
                </p>
              </div>
            </div>
          </div>

          {/* Center Zone: Clean & Uncluttered Context Breadcrumb */}
          <div className="hidden lg:flex items-center gap-2 text-xs font-mono text-text-muted px-4 py-1.5 rounded-full bg-surface/50 border border-border/40">
            <span className="capitalize font-semibold text-text-secondary">{activeRole} Portal</span>
            <ChevronRight className="w-3.5 h-3.5 opacity-60" />
            <span className="font-medium text-forest dark:text-lavender">
              {activeItem ? activeItem.label : 'Dashboard'}
            </span>
          </div>

          {/* Right Control Zone: Shared Host Pill, Role Badge, Theme Switcher, Profile Avatar, Sign Out */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Multi-Device Shared Host Connection Status Pill */}
            <div
              className={clsx(
                'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono border shadow-xs select-none',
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

            {/* Authoritative Verified Role Badge */}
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
              <div className="leading-tight hidden xl:block text-left">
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
      </header>

      {/* Main Body Layout: Left Sidebar Dock + Main Content Area */}
      <div className="flex-1 flex max-w-[1600px] w-full mx-auto relative z-10">
        {/* Left Navigation Sidebar Dock (Desktop) */}
        <aside
          className={clsx(
            'hidden md:flex shrink-0 p-4 flex-col justify-between sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto transition-all duration-300 ease-in-out',
            'bg-[#344E41] dark:bg-[#B7A7F7] border-r border-[#263A30] dark:border-[#9684E0]/40 shadow-sm',
            isSidebarCollapsed ? 'w-20' : 'w-64'
          )}
          aria-label="Primary Navigation Dock"
        >
          <div className="space-y-6">
            {/* Sidebar Role Category Header & Retract/Collapse Toggle */}
            <div className={clsx('flex items-center justify-between', isSidebarCollapsed ? 'px-1 justify-center' : 'px-3 pt-2')}>
              {!isSidebarCollapsed && (
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#FAF7F0]/70 dark:text-[#1B2C23]/80 font-bold">
                    {activeRole === 'teacher'
                      ? 'Instructor Workspace'
                      : activeRole === 'student'
                        ? 'Student Learning'
                        : 'System Administration'}
                  </p>
                  <p className="text-xs text-[#FAF7F0] dark:text-[#14201A] mt-0.5 font-semibold">
                    {activeRole === 'teacher'
                      ? 'Authoring & Grading'
                      : activeRole === 'student'
                        ? 'Assessments & Records'
                        : 'Governance & Auditing'}
                  </p>
                </div>
              )}
              <button
                onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                className="p-1.5 rounded-lg text-[#FAF7F0]/75 hover:text-[#FAF7F0] hover:bg-white/10 dark:text-[#14201A]/75 dark:hover:text-[#14201A] dark:hover:bg-black/10 transition-colors"
                title={isSidebarCollapsed ? 'Expand navigation panel' : 'Retract navigation panel'}
                aria-label={isSidebarCollapsed ? 'Expand navigation panel' : 'Retract navigation panel'}
              >
                {isSidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
              </button>
            </div>

            {/* Navigation Pills (Matching Image 1 & 2 in Light Mode, Image 3 & 4 in Dark Mode) */}
            <nav className="space-y-1.5" aria-label="Role Navigation">
              {currentRoleLinks.map((link) => {
                const isActive = isLinkActive(link.path);
                return (
                  <button
                    key={link.path}
                    onClick={() => {
                      onNavigate(link.path);
                    }}
                    title={isSidebarCollapsed ? link.label : undefined}
                    className={clsx(
                      'w-full flex items-center rounded-xl text-xs transition-all duration-150 group text-left',
                      isSidebarCollapsed ? 'justify-center p-3' : 'justify-between px-3.5 py-2.5',
                      isActive
                        ? 'bg-[#FAF7F0] text-[#344E41] dark:bg-[rgba(28,43,35,0.78)] dark:text-[#FAF7F0] font-bold shadow-xs dark:border dark:border-white/10'
                        : 'text-[#FAF7F0]/85 hover:text-[#FAF7F0] hover:bg-white/10 dark:text-[#14201A]/80 dark:hover:text-[#14201A] dark:hover:bg-black/10 font-medium'
                    )}
                  >
                    <div className={clsx('flex items-center min-w-0', isSidebarCollapsed ? 'justify-center' : 'gap-3')}>
                      <span
                        className={clsx(
                          'shrink-0 transition-transform group-hover:scale-110',
                          isActive
                            ? 'text-[#344E41] dark:text-[#FAF7F0]'
                            : 'text-[#FAF7F0]/75 group-hover:text-[#FAF7F0] dark:text-[#14201A]/70 dark:group-hover:text-[#14201A]'
                        )}
                      >
                        {link.icon}
                      </span>
                      {!isSidebarCollapsed && <span className="truncate">{link.label}</span>}
                    </div>

                    {!isSidebarCollapsed && link.badge && (
                      <span
                        className={clsx(
                          'text-[9px] font-mono px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider',
                          isActive
                            ? 'bg-[#344E41]/15 text-[#344E41] dark:bg-white/15 dark:text-[#FAF7F0]'
                            : 'bg-white/15 text-[#FAF7F0] dark:bg-[#14201A]/15 dark:text-[#14201A]'
                        )}
                      >
                        {link.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Sidebar Status Card (INSTITUTIONAL NODE - Matching Image 2 in Light Mode, Image 4 in Dark Mode) */}
          <button
            type="button"
            onClick={() => {
              setActiveModalTab('profile');
              setIsNodeModalOpen(true);
            }}
            className={clsx(
              'rounded-2xl transition-all duration-200 border shadow-xs text-left w-full cursor-pointer hover:ring-2 hover:ring-signal/40 active:scale-[0.98]',
              'bg-[#FAF7F0] text-[#344E41] border-[#FAF7F0]/40 dark:bg-[rgba(28,43,35,0.78)] dark:text-[#FAF7F0] dark:border-white/10',
              isSidebarCollapsed ? 'p-2 flex flex-col items-center text-center' : 'p-3.5 space-y-2'
            )}
            title="Institutional Node: Click to customize Profile & Liquid Glass Wallpaper"
          >
            {isSidebarCollapsed ? (
              <div className="flex flex-col items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#8B7AF0] dark:bg-[#B7A7F7] animate-pulse" />
                <span className="text-[10px] font-bold font-mono text-[#344E41] dark:text-[#FAF7F0]">
                  {userName.charAt(0)}
                </span>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#344E41]/75 dark:text-[#FAF7F0]/75">
                    Institutional Node
                  </span>
                  <span className="w-2 h-2 rounded-full bg-[#8B7AF0] dark:bg-[#B7A7F7] shrink-0 animate-pulse" />
                </div>
                <p className="text-xs font-bold truncate text-[#344E41] dark:text-[#FAF7F0]">
                  {userName}
                </p>
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-mono truncate text-[#344E41]/80 dark:text-[#FAF7F0]/80">
                    {userEmail}
                  </p>
                  <Palette className="w-3.5 h-3.5 text-[#344E41]/60 dark:text-[#FAF7F0]/60 shrink-0" />
                </div>
              </>
            )}
          </button>
        </aside>

        {/* Mobile Navigation Drawer (Retractable with smooth slide & controls) */}
        <div
          className={clsx(
            'fixed inset-0 z-50 md:hidden transition-opacity duration-300 ease-in-out',
            mobileMenuOpen ? 'opacity-100 pointer-events-auto bg-black/60 backdrop-blur-xs' : 'opacity-0 pointer-events-none'
          )}
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden={!mobileMenuOpen}
        >
          <div
            className={clsx(
              'w-72 max-w-[85vw] h-full p-4 flex flex-col justify-between shadow-2xl transition-transform duration-300 ease-in-out transform',
              'bg-[#344E41] dark:bg-[#B7A7F7] border-r border-[#263A30] dark:border-[#9684E0]/40 overflow-y-auto',
              mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
            )}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation drawer"
          >
            <div className="space-y-6">
              {/* Mobile Drawer Header with Retract Button */}
              <div className="flex items-center justify-between pb-3 border-b border-white/10 dark:border-[#14201A]/15">
                <div className="flex items-center gap-2">
                  <img src="/logo.png" alt="CloudClass" className="w-8 h-8 object-contain drop-shadow-sm" />
                  <div>
                    <span className="font-serif font-bold text-base text-[#FAF7F0] dark:text-[#14201A]">
                      CloudClass
                    </span>
                    <span className="block text-[9px] font-mono uppercase text-[#FAF7F0]/70 dark:text-[#14201A]/70">
                      Mobile Portal
                    </span>
                  </div>
                </div>

                {/* Explicit Retract Button */}
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors bg-white/10 text-[#FAF7F0] hover:bg-white/20 border border-white/15 dark:bg-black/10 dark:text-[#14201A] dark:hover:bg-black/20 dark:border-[#14201A]/20"
                  aria-label="Retract navigation panel"
                  title="Retract navigation panel"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Retract</span>
                </button>
              </div>

              {/* Mobile Navigation List */}
              <div className="space-y-1.5">
                {currentRoleLinks.map((link) => {
                  const isActive = isLinkActive(link.path);
                  return (
                    <button
                      key={link.path}
                      onClick={() => {
                        onNavigate(link.path);
                        setMobileMenuOpen(false); // Retract on navigation
                      }}
                      className={clsx(
                        'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs transition-all duration-150 group text-left',
                        isActive
                          ? 'bg-[#FAF7F0] text-[#344E41] dark:bg-[rgba(28,43,35,0.78)] dark:text-[#FAF7F0] font-bold shadow-xs dark:border dark:border-white/10'
                          : 'text-[#FAF7F0]/85 hover:text-[#FAF7F0] hover:bg-white/10 dark:text-[#14201A]/80 dark:hover:text-[#14201A] dark:hover:bg-black/10 font-medium'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={clsx(
                            'shrink-0',
                            isActive
                              ? 'text-[#344E41] dark:text-[#FAF7F0]'
                              : 'text-[#FAF7F0]/75 dark:text-[#14201A]/70'
                          )}
                        >
                          {link.icon}
                        </span>
                        <span>{link.label}</span>
                      </div>
                      {link.badge && (
                        <span
                          className={clsx(
                            'text-[9px] font-mono px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider',
                            isActive
                              ? 'bg-[#344E41]/15 text-[#344E41] dark:bg-white/15 dark:text-[#FAF7F0]'
                              : 'bg-white/15 text-[#FAF7F0] dark:bg-[#14201A]/15 dark:text-[#14201A]'
                          )}
                        >
                          {link.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile Bottom Profile Card (Institutional Node) */}
            <div className="pt-3 border-t border-white/10 dark:border-[#14201A]/15">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setActiveModalTab('profile');
                  setIsNodeModalOpen(true);
                }}
                className="w-full text-left p-3 rounded-2xl bg-[#FAF7F0] text-[#344E41] dark:bg-[rgba(28,43,35,0.78)] dark:text-[#FAF7F0] border border-[#FAF7F0]/40 dark:border-white/10 shadow-xs space-y-1.5 cursor-pointer hover:ring-2 hover:ring-signal/40"
                title="Institutional Node: Click to customize Profile & Liquid Glass Wallpaper"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#344E41]/75 dark:text-[#FAF7F0]/75">
                    Institutional Node
                  </span>
                  <span className="w-2 h-2 rounded-full bg-[#8B7AF0] dark:bg-[#B7A7F7] shrink-0 animate-pulse" />
                </div>
                <p className="text-xs font-bold truncate text-[#344E41] dark:text-[#FAF7F0]">
                  {userName}
                </p>
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-mono truncate text-[#344E41]/80 dark:text-[#FAF7F0]/80">
                    {userEmail}
                  </p>
                  <Palette className="w-3.5 h-3.5 text-[#344E41]/60 dark:text-[#FAF7F0]/60 shrink-0" />
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Quick Floating Retract / Expand Button */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden fixed bottom-5 left-4 z-40 flex items-center gap-2 px-3.5 py-2 rounded-full shadow-lg border text-xs font-mono font-bold bg-[#344E41] text-[#FAF7F0] border-[#263A30] dark:bg-[#B7A7F7] dark:text-[#14201A] dark:border-[#9684E0]/40 transition-transform active:scale-95"
          aria-label={mobileMenuOpen ? 'Retract menu' : 'Expand navigation'}
        >
          {mobileMenuOpen ? (
            <>
              <ChevronLeft className="w-4 h-4" />
              <span>Retract</span>
            </>
          ) : (
            <>
              <Menu className="w-4 h-4" />
              <span>Menu</span>
            </>
          )}
        </button>

        {/* Main Content Arena */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {children}
        </main>
      </div>

      {/* Institutional Node Modal: Profile & Liquid Glass Wallpaper Studio */}
      {isNodeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
          onClick={() => setIsNodeModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-surface border border-border shadow-2xl rounded-3xl overflow-hidden animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-surface/80 backdrop-blur-md">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#8B7AF0] dark:bg-[#B7A7F7] animate-pulse" />
                <h3 className="font-serif font-bold text-lg text-text-primary">
                  Institutional Node Settings
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNodeModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-forest/10 dark:hover:bg-white/10 text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs: Profile vs Wallpaper */}
            <div className="flex border-b border-border bg-bg/50 px-6 pt-2">
              <button
                type="button"
                onClick={() => setActiveModalTab('profile')}
                className={clsx(
                  'flex items-center gap-2 px-4 py-2.5 text-xs font-mono font-semibold border-b-2 transition-all cursor-pointer',
                  activeModalTab === 'profile'
                    ? 'border-forest text-forest dark:border-lavender dark:text-lavender'
                    : 'border-transparent text-text-muted hover:text-text-primary'
                )}
              >
                <User className="w-4 h-4" />
                <span>User Profile & Security</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModalTab('wallpaper')}
                className={clsx(
                  'flex items-center gap-2 px-4 py-2.5 text-xs font-mono font-semibold border-b-2 transition-all cursor-pointer',
                  activeModalTab === 'wallpaper'
                    ? 'border-forest text-forest dark:border-lavender dark:text-lavender'
                    : 'border-transparent text-text-muted hover:text-text-primary'
                )}
              >
                <Palette className="w-4 h-4" />
                <span>Liquid Glass Wallpaper</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 max-h-[70vh] overflow-y-auto space-y-6">
              {activeModalTab === 'profile' ? (
                <div className="space-y-5">
                  {/* Profile Header Badge */}
                  <div className="flex items-center gap-4 p-4 rounded-2xl bg-bg border border-border/80">
                    <div className="w-14 h-14 rounded-2xl bg-forest text-cream dark:bg-lavender dark:text-forest flex items-center justify-center font-bold font-serif text-2xl shadow-sm shrink-0">
                      {userName.charAt(0)}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-serif font-bold text-lg text-text-primary truncate">
                          {userName}
                        </p>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-forest/15 text-forest dark:bg-lavender/25 dark:text-lavender font-bold uppercase border border-forest/20 dark:border-lavender/30">
                          {activeRole}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-text-muted truncate">
                        {userEmail}
                      </p>
                    </div>
                  </div>

                  {/* Institutional Telemetry Node */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-bg border border-border/60 space-y-1">
                      <span className="text-[10px] font-mono uppercase text-text-muted font-semibold block">
                        Institutional Node
                      </span>
                      <p className="font-mono font-bold text-text-primary flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-signal" />
                        <span>#NODE-CC401-ALPHA</span>
                      </p>
                      <p className="text-[11px] text-text-secondary">
                        Cluster: Autonomous Academic Network
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-bg border border-border/60 space-y-1">
                      <span className="text-[10px] font-mono uppercase text-text-muted font-semibold block">
                        Academic Department
                      </span>
                      <p className="font-semibold text-text-primary truncate">
                        Computer Science & Distributed Cloud
                      </p>
                      <p className="text-[11px] text-text-secondary">
                        Curriculum Division · Term 2026-27
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-bg border border-border/60 space-y-1">
                      <span className="text-[10px] font-mono uppercase text-text-muted font-semibold block">
                        Identity Sync Status
                      </span>
                      <p className="font-mono font-bold text-signal flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Synchronized & Verified</span>
                      </p>
                      <p className="text-[11px] text-text-secondary">
                        Multi-Device Shared Persistence
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-bg border border-border/60 space-y-1">
                      <span className="text-[10px] font-mono uppercase text-text-muted font-semibold block">
                        Theme Preference
                      </span>
                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={toggleTheme}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-surface border border-border hover:bg-surface/80"
                        >
                          {isDarkMode ? <Sun className="w-3.5 h-3.5 text-warning-text" /> : <Moon className="w-3.5 h-3.5" />}
                          <span>{isDarkMode ? 'Dark Mode' : 'Light Mode'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between pt-3 border-t border-border">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNodeModalOpen(false);
                        onNavigate('/profile');
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-forest text-cream dark:bg-lavender dark:text-forest hover:opacity-90 transition-opacity cursor-pointer shadow-sm"
                    >
                      Open Full Profile & Records
                    </button>
                    {onSignOut && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsNodeModalOpen(false);
                          onSignOut();
                        }}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Wallpaper Description */}
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-serif font-bold text-base text-text-primary">
                        Liquid Glass Wallpaper Effect
                      </h4>
                      <p className="text-xs text-text-secondary">
                        Apply a frosted translucent backdrop with customizable depth blur and opacity.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateWallpaperConfig(DEFAULT_WALLPAPER_CONFIG);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono text-text-muted hover:text-text-primary hover:bg-bg border border-border transition-colors cursor-pointer"
                      title="Reset to default celestial ocean"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>

                  {/* Wallpaper Options: Celestial Ocean (Default) vs None (Image 4) vs Custom */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Option 1: Celestial Ocean (Default - Image 5) */}
                    <div
                      onClick={() => updateWallpaperConfig({ mode: 'celestial' })}
                      className={clsx(
                        'relative rounded-2xl border-2 p-3 cursor-pointer transition-all flex flex-col justify-between overflow-hidden group',
                        wallpaperConfig.mode === 'celestial'
                          ? 'border-forest dark:border-lavender ring-2 ring-forest/30 dark:ring-lavender/30 bg-surface shadow-md'
                          : 'border-border hover:border-border-strong bg-bg'
                      )}
                    >
                      <div className="h-24 w-full rounded-xl overflow-hidden relative mb-2.5">
                        <img
                          src="/wallpapers/celestial_ocean.jpg"
                          alt="Celestial Ocean"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/20" />
                        {wallpaperConfig.mode === 'celestial' && (
                          <span className="absolute top-2 right-2 p-1 rounded-full bg-forest dark:bg-lavender text-cream dark:text-forest shadow-sm">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="font-serif font-bold text-xs text-text-primary">
                          Celestial Ocean
                        </p>
                        <p className="text-[10px] text-text-muted font-mono mt-0.5">
                          Default Artwork · Image 5
                        </p>
                      </div>
                    </div>

                    {/* Option 2: None (Image 4 - Classic Clean) */}
                    <div
                      onClick={() => updateWallpaperConfig({ mode: 'none' })}
                      className={clsx(
                        'relative rounded-2xl border-2 p-3 cursor-pointer transition-all flex flex-col justify-between overflow-hidden group',
                        wallpaperConfig.mode === 'none'
                          ? 'border-forest dark:border-lavender ring-2 ring-forest/30 dark:ring-lavender/30 bg-surface shadow-md'
                          : 'border-border hover:border-border-strong bg-bg'
                      )}
                    >
                      <div className="h-24 w-full rounded-xl bg-bg border border-border/80 flex flex-col items-center justify-center mb-2.5 p-2 text-center">
                        <div className="flex gap-1.5 mb-1">
                          <span className="w-3 h-3 rounded-full bg-lavender/50 blur-[2px]" />
                          <span className="w-4 h-4 rounded-full bg-sage/50 blur-[2px]" />
                        </div>
                        <span className="text-[10px] font-mono text-text-muted uppercase">
                          Clean Classic
                        </span>
                        {wallpaperConfig.mode === 'none' && (
                          <span className="absolute top-2 right-2 p-1 rounded-full bg-forest dark:bg-lavender text-cream dark:text-forest shadow-sm">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="font-serif font-bold text-xs text-text-primary">
                          No Wallpaper
                        </p>
                        <p className="text-[10px] text-text-muted font-mono mt-0.5">
                          Classic Look · Image 4
                        </p>
                      </div>
                    </div>

                    {/* Option 3: Custom Artwork */}
                    <div
                      onClick={() => updateWallpaperConfig({ mode: 'custom' })}
                      className={clsx(
                        'relative rounded-2xl border-2 p-3 cursor-pointer transition-all flex flex-col justify-between overflow-hidden group',
                        wallpaperConfig.mode === 'custom'
                          ? 'border-forest dark:border-lavender ring-2 ring-forest/30 dark:ring-lavender/30 bg-surface shadow-md'
                          : 'border-border hover:border-border-strong bg-bg'
                      )}
                    >
                      <div className="h-24 w-full rounded-xl bg-bg border border-border/80 flex flex-col items-center justify-center mb-2.5 p-2 text-center relative overflow-hidden">
                        {wallpaperConfig.customUrl ? (
                          <img
                            src={wallpaperConfig.customUrl}
                            alt="Custom Wallpaper"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <>
                            <Upload className="w-5 h-5 text-text-muted mb-1" />
                            <span className="text-[10px] font-mono text-text-muted">
                              Upload / Link
                            </span>
                          </>
                        )}
                        {wallpaperConfig.mode === 'custom' && (
                          <span className="absolute top-2 right-2 p-1 rounded-full bg-forest dark:bg-lavender text-cream dark:text-forest shadow-sm">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="font-serif font-bold text-xs text-text-primary">
                          Custom Artwork
                        </p>
                        <p className="text-[10px] text-text-muted font-mono mt-0.5">
                          Your Own Image File
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Custom URL or File Upload Form if custom is active */}
                  {wallpaperConfig.mode === 'custom' && (
                    <div className="p-4 rounded-2xl bg-bg border border-border space-y-3">
                      <label className="text-xs font-mono font-semibold text-text-secondary block">
                        Select Custom Image:
                      </label>
                      <div className="flex flex-col sm:flex-row items-center gap-3">
                        <label className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-surface border border-border hover:bg-surface/80 cursor-pointer text-text-primary shadow-xs">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Choose Image File</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleCustomFileUpload}
                          />
                        </label>
                        <span className="text-xs text-text-muted font-mono">or</span>
                        <div className="flex-1 flex gap-2 w-full">
                          <input
                            type="text"
                            placeholder="Paste image web URL..."
                            value={customUrlInput}
                            onChange={(e) => setCustomUrlInput(e.target.value)}
                            className="flex-1 text-xs px-3 py-2 rounded-xl bg-surface border border-border text-text-primary outline-none focus:ring-1 focus:ring-forest dark:focus:ring-lavender"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (customUrlInput.trim()) {
                                updateWallpaperConfig({ mode: 'custom', customUrl: customUrlInput.trim() });
                              }
                            }}
                            className="px-3 py-2 rounded-xl text-xs font-mono font-semibold bg-forest text-cream dark:bg-lavender dark:text-forest"
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Sliders: Blur & Glass Tint (Visible if wallpaper is active) */}
                  {wallpaperConfig.mode !== 'none' && (
                    <div className="space-y-4 p-4 rounded-2xl bg-bg border border-border">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="font-semibold text-text-secondary flex items-center gap-1.5">
                            <Sliders className="w-3.5 h-3.5" />
                            <span>Glass Blur Intensity</span>
                          </span>
                          <span className="font-bold text-forest dark:text-lavender">
                            {wallpaperConfig.blur}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="24"
                          step="1"
                          value={wallpaperConfig.blur}
                          onChange={(e) => updateWallpaperConfig({ blur: Number(e.target.value) })}
                          className="w-full accent-forest dark:accent-lavender cursor-pointer"
                        />
                        <div className="flex justify-between text-[10px] text-text-muted font-mono">
                          <span>0px (Crisp)</span>
                          <span>3px (Default Glass)</span>
                          <span>24px (Deep Frosted)</span>
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-border/60">
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="font-semibold text-text-secondary flex items-center gap-1.5">
                            <Palette className="w-3.5 h-3.5" />
                            <span>Frosted Glass Tint & Contrast</span>
                          </span>
                          <span className="font-bold text-forest dark:text-lavender">
                            {wallpaperConfig.glassOpacity}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="15"
                          max="92"
                          step="1"
                          value={wallpaperConfig.glassOpacity}
                          onChange={(e) => updateWallpaperConfig({ glassOpacity: Number(e.target.value) })}
                          className="w-full accent-forest dark:accent-lavender cursor-pointer"
                        />
                        <div className="flex justify-between text-[10px] text-text-muted font-mono">
                          <span>15% (Translucent)</span>
                          <span>65% (Balanced)</span>
                          <span>92% (High Readability)</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Live Preview Arena */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-mono font-semibold text-text-muted uppercase">
                      Live Interface Card Preview
                    </span>
                    <div className="relative h-28 rounded-2xl overflow-hidden border border-border flex items-center justify-center p-4">
                      {wallpaperConfig.mode !== 'none' ? (
                        <>
                          <div
                            className="absolute inset-0 bg-cover bg-center scale-110"
                            style={{
                              backgroundImage: `url(${
                                wallpaperConfig.mode === 'celestial'
                                  ? '/wallpapers/celestial_ocean.jpg'
                                  : wallpaperConfig.customUrl || '/wallpapers/celestial_ocean.jpg'
                              })`,
                              filter: `blur(${wallpaperConfig.blur}px)`,
                            }}
                          />
                          <div
                            className="absolute inset-0"
                            style={{
                              backgroundColor: isDarkMode ? '#0E1511' : '#FAF7F0',
                              opacity: wallpaperConfig.glassOpacity / 100,
                            }}
                          />
                        </>
                      ) : (
                        <div className="absolute inset-0 bg-bg" />
                      )}

                      <div className="relative z-10 glass-panel p-3.5 rounded-xl border border-border/80 shadow-md max-w-sm w-full text-center space-y-1">
                        <p className="text-xs font-serif font-bold text-text-primary">
                          CloudClass Academic Workspace
                        </p>
                        <p className="text-[11px] text-text-secondary">
                          Liquid glass ensures pristine contrast and effortless typography.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Modal Footer Controls */}
                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
                    <button
                      type="button"
                      onClick={() => setIsNodeModalOpen(false)}
                      className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-forest text-cream dark:bg-lavender dark:text-forest hover:opacity-90 transition-opacity cursor-pointer shadow-md"
                    >
                      Save & Apply Wallpaper
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compact Global Footer */}
      <footer className="glass-nav py-3.5 text-xs text-text-muted text-center font-mono border-t border-border relative z-10">
        CloudClass · @AgenXAI_Corp. · AI Assignment Studio
      </footer>
    </div>
  );
};

export default AppShell;
