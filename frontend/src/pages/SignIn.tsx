import React, { useState } from 'react';
import { Button } from '../components/ui/Button.js';
import { authService, AuthUser } from '../lib/auth.js';
import { Lock, Mail, AlertCircle, CheckCircle, ArrowRight, Eye, EyeOff, ShieldCheck, GraduationCap, BookOpen, Layers } from 'lucide-react';

interface SignInProps {
  onSuccess: (user: AuthUser) => void;
}

type RoleEntryChoice = 'all' | 'student' | 'teacher' | 'admin';

interface BannedInfo {
  category: string;
  reason: string;
  bannedAt: string;
}

export const SignIn: React.FC<SignInProps> = ({ onSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<RoleEntryChoice>('all');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [isResetMode, setIsResetMode] = useState(false);
  const [bannedInfo, setBannedInfo] = useState<BannedInfo | null>(null);

  const handleEntrySelect = (choice: RoleEntryChoice) => {
    setSelectedEntry(choice);
    setErrorMessage(null);
    setResetMessage(null);

    // Provide helpful pre-fill for quick testing while allowing custom input
    if (choice === 'student') {
      setEmail('vasundhara@cloudclass.edu');
      setPassword('Passcode123!');
    } else if (choice === 'teacher') {
      setEmail('pratham@cloudclass.edu');
      setPassword('Passcode123!');
    } else if (choice === 'admin') {
      setEmail('admin@cloudclass.edu');
      setPassword('Passcode123!');
    } else {
      setEmail('');
      setPassword('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setResetMessage(null);
    setIsLoading(true);

    try {
      if (isResetMode) {
        const res = await authService.requestPasswordReset(email);
        setResetMessage(res.message);
      } else {
        if (!email.trim()) throw new Error('Please enter your academic email.');
        if (!password.trim()) throw new Error('Please enter your password.');

        const session = await authService.signIn(email, password);
        // The authoritative role is strictly determined from the account record
        onSuccess(session.user);
      }
    } catch (err: any) {
      if (err?.code === 'ACCOUNT_BANNED' || err?.data?.error === 'ACCOUNT_BANNED') {
        const cat = err?.category || err?.data?.category || 'policy_violation';
        const reas = err?.reason || err?.data?.reason || err.message;
        const bAt = err?.bannedAt || err?.data?.bannedAt || new Date().toISOString();
        setBannedInfo({
          category: cat,
          reason: reas,
          bannedAt: bAt,
        });
        setErrorMessage(null);
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Authentication failed');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const getEmailPlaceholder = () => {
    if (selectedEntry === 'student') return 'student@cloudclass.edu';
    if (selectedEntry === 'teacher') return 'instructor@cloudclass.edu';
    if (selectedEntry === 'admin') return 'admin@cloudclass.edu';
    return 'name@cloudclass.edu';
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4">
      {/* P1 Signature Layout: Desktop Two-Panel (design.md §10 P1) */}
      <div className="w-full max-w-4xl bg-surface border border-border rounded-md shadow-modal overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand Panel (Desktop Cols 1-5: Deep Forest #344E41 with Lavender line motif) */}
        <div className="hidden lg:flex lg:col-span-5 bg-[#344E41] text-white p-8 flex-col justify-between relative overflow-hidden">
          {/* Restrained Line-Drawn Receipt & Seal Motif in Lavender */}
          <div className="absolute -right-12 -bottom-12 w-64 h-64 border border-[#B7A7F7]/25 rounded-full pointer-events-none" />
          <div className="absolute -right-6 -bottom-6 w-52 h-52 border border-dashed border-[#B7A7F7]/35 rounded-full pointer-events-none" />

          <div className="space-y-4 relative z-10">
            <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-2 flex items-center justify-center shadow-lg">
              <img src="/logo.png" alt="CloudClass" className="w-full h-full object-contain" />
            </div>

            <h1 className="text-2xl font-serif font-semibold text-white tracking-tight">
              CloudClass
            </h1>
            <p className="text-xs text-[#AEB8A0] leading-relaxed">
              A calm academic portal with verified precision: shared multi-device coursework, centralized evaluations, and institutional policy broadcasts.
            </p>
          </div>

          <div className="pt-8 border-t border-white/10 space-y-2 relative z-10 text-xs text-[#AEB8A0] font-mono">
            <p className="text-[#B7A7F7] font-semibold">Shared Multi-Device Architecture</p>
            <p>• Centralized SQLite Relational Store</p>
            <p>• Administrator-Provisioned Accounts</p>
            <p>• Secure Bcrypt Credential Verification</p>
            <p>• Cross-Device Realtime Coursework Sync</p>
          </div>
        </div>

        {/* Right Form Panel (Cols 7-11 / Cols 6-12) */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-serif font-semibold text-text-primary">
              {isResetMode ? 'Reset Your Password' : 'Sign in to CloudClass'}
            </h2>
            <p className="text-xs text-text-secondary">
              {isResetMode
                ? 'Enter your institutional email to receive recovery instructions.'
                : 'Enter your administrator-created credentials to access your portal.'}
            </p>
          </div>

          {/* Role Entry Choices (Neutral vs Guided Portal Entry) */}
          {!isResetMode && (
            <div className="space-y-1.5 p-3 bg-bg border border-border rounded-md text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-text-secondary uppercase tracking-wider text-[10px]">
                  Select Portal Entry:
                </span>
                <span className="text-[10px] text-text-muted">Role determined by account</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleEntrySelect('all')}
                  className={`px-2 py-1.5 rounded flex items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                    selectedEntry === 'all'
                      ? 'bg-text-primary text-bg shadow-sm'
                      : 'bg-surface hover:bg-border/60 text-text-secondary border border-border'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>General</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEntrySelect('student')}
                  className={`px-2 py-1.5 rounded flex items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                    selectedEntry === 'student'
                      ? 'bg-accent text-white shadow-sm'
                      : 'bg-surface hover:bg-border/60 text-text-secondary border border-border'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Student</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEntrySelect('teacher')}
                  className={`px-2 py-1.5 rounded flex items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                    selectedEntry === 'teacher'
                      ? 'bg-signal text-white shadow-sm'
                      : 'bg-surface hover:bg-border/60 text-text-secondary border border-border'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Teacher</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEntrySelect('admin')}
                  className={`px-2 py-1.5 rounded flex items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                    selectedEntry === 'admin'
                      ? 'bg-danger text-white shadow-sm'
                      : 'bg-surface hover:bg-border/60 text-text-secondary border border-border'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Email Field */}
            <div className="space-y-1.5">
              <label htmlFor="email" className="font-semibold text-text-secondary">
                Institutional Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-text-muted absolute left-3 top-3" aria-hidden="true" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={getEmailPlaceholder()}
                  className="w-full pl-9 pr-3 py-2.5 bg-bg border border-border-strong rounded-md text-text-primary text-sm focus:border-accent"
                />
              </div>
            </div>

            {/* Password Field */}
            {!isResetMode && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="font-semibold text-text-secondary">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsResetMode(true);
                      setErrorMessage(null);
                      setResetMessage(null);
                    }}
                    className="text-xs text-accent hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-text-muted absolute left-3 top-3" aria-hidden="true" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter account password"
                    className="w-full pl-9 pr-10 py-2.5 bg-bg border border-border-strong rounded-md text-text-primary text-sm focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-text-muted hover:text-text-primary"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Error Message */}
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 text-xs text-danger bg-danger-tint border border-danger/30 rounded-md"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Success Reset Message */}
            {resetMessage && (
              <div
                role="status"
                className="flex items-start gap-2 p-3 text-xs text-success bg-success-tint border border-success/30 rounded-md font-medium"
              >
                <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{resetMessage}</span>
              </div>
            )}

            {/* Submit Button */}
            <Button
              type="submit"
              variant="primary"
              className="w-full py-2.5"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              {isResetMode ? 'Send Reset Instructions' : 'Authenticate & Enter'}
            </Button>

            {isResetMode && (
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsResetMode(false);
                    setResetMessage(null);
                  }}
                  className="text-xs text-accent hover:underline font-medium"
                >
                  Return to Sign In
                </button>
              </div>
            )}
          </form>
        </div>
      </div>

      {/* Structured Account Banned Notice Modal */}
      {bannedInfo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-surface-solid dark:bg-[#1B2C23] border border-danger/40 rounded-xl shadow-2xl p-6 sm:p-8 space-y-5 text-left animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-full bg-danger-tint border border-danger/30 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6 text-danger" />
              </div>
              <div className="space-y-1">
                <h3 className="font-serif font-bold text-xl text-text-primary">
                  Account Access Suspended
                </h3>
                <p className="text-xs text-text-muted">
                  Official administrative directive by CloudClass Security
                </p>
              </div>
            </div>

            <div className="space-y-3 p-4 rounded-lg bg-surface border border-border/80 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-text-muted font-mono uppercase text-[10px]">Violation Category</span>
                <span className="px-2 py-0.5 rounded-full font-mono font-semibold bg-danger-tint text-danger uppercase text-[10px]">
                  {bannedInfo.category.replace('_', ' ')}
                </span>
              </div>

              <div>
                <span className="text-text-muted font-mono uppercase text-[10px] block mb-1">Administrative Reason</span>
                <p className="text-text-primary font-medium bg-bg p-2.5 rounded border border-border/60">
                  {bannedInfo.reason}
                </p>
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px] text-text-muted font-mono">
                <span>Effective Since:</span>
                <span>{new Date(bannedInfo.bannedAt).toLocaleString()}</span>
              </div>
            </div>

            <p className="text-xs text-text-secondary leading-relaxed">
              In accordance with institutional academic integrity policies, all active sessions and submission capabilities for this account have been revoked. If you believe this action was made in error or wish to request an institutional review, please contact the Academic Registry at <span className="font-mono text-signal">registry@cloudclass.edu</span>.
            </p>

            <div className="flex justify-end pt-2">
              <Button
                variant="secondary"
                onClick={() => setBannedInfo(null)}
              >
                Acknowledge & Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
