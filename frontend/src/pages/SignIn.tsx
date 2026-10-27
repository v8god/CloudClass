import React, { useState } from 'react';
import { Button } from '../components/ui/Button.js';
import { authService, AuthUser } from '../lib/auth.js';
import { GraduationCap, Lock, Mail, AlertCircle, CheckCircle, ArrowRight } from 'lucide-react';

interface SignInProps {
  onSuccess: (user: AuthUser) => void;
}

export const SignIn: React.FC<SignInProps> = ({ onSuccess }) => {
  const [email, setEmail] = useState('vasundhara@cloudclass.edu');
  const [password, setPassword] = useState('Passcode123!');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [isResetMode, setIsResetMode] = useState(false);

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
        const session = await authService.signIn(email, password);
        onSuccess(session.user);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  const setDemoRole = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Passcode123!');
    setErrorMessage(null);
    setResetMessage(null);
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4">
      {/* P1 Signature Layout: Desktop Two-Panel (design.md §10 P1) */}
      <div className="w-full max-w-4xl bg-surface border border-border rounded-md shadow-modal overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand Panel (Desktop Cols 1-5: Navy #0B1F3A with Signal line motif) */}
        <div className="hidden lg:flex lg:col-span-5 bg-[#0B1F3A] text-white p-8 flex-col justify-between relative overflow-hidden">
          {/* Restrained Line-Drawn Receipt & Seal Motif in --color-signal */}
          <div className="absolute -right-12 -bottom-12 w-64 h-64 border border-signal/20 rounded-full pointer-events-none" />
          <div className="absolute -right-6 -bottom-6 w-52 h-52 border border-dashed border-signal/30 rounded-full pointer-events-none" />

          <div className="space-y-4 relative z-10">
            <div className="w-12 h-12 rounded-md bg-signal/15 border border-signal/30 flex items-center justify-center text-signal">
              <GraduationCap className="w-7 h-7" aria-hidden="true" />
            </div>

            <h1 className="text-2xl font-serif font-semibold text-white tracking-tight">
              CloudClass
            </h1>
            <p className="text-xs text-[#A9B8CE] leading-relaxed">
              A calm academic ledger with the precision of an instrument: every deadline, file, and grade is stamped, timed, and verifiable.
            </p>
          </div>

          <div className="pt-8 border-t border-white/10 space-y-2 relative z-10 text-xs text-[#A9B8CE] font-mono">
            <p className="text-signal font-semibold">AWS Serverless Architecture</p>
            <p>• Amazon Cognito User Pool</p>
            <p>• Private S3 Submissions with Presigned URLs</p>
            <p>• Centralized PostgreSQL Authorization</p>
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
                : 'Enter your academic credentials to access assignments and grading.'}
            </p>
          </div>

          {/* Quick Demo Credentials Switcher */}
          <div className="space-y-1.5 p-3 bg-bg border border-border rounded-md text-xs">
            <span className="font-semibold text-text-secondary uppercase tracking-wider text-[10px]">
              Quick Demo Identities:
            </span>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDemoRole('vasundhara@cloudclass.edu')}
                className="px-2.5 py-1 rounded bg-accent/10 hover:bg-accent/20 text-accent font-medium text-xs transition-colors"
              >
                Student (Vasundhara)
              </button>
              <button
                type="button"
                onClick={() => setDemoRole('pratham@cloudclass.edu')}
                className="px-2.5 py-1 rounded bg-signal/15 hover:bg-signal/25 text-text-primary font-medium text-xs transition-colors"
              >
                Teacher (Prof. Pratham)
              </button>
              <button
                type="button"
                onClick={() => setDemoRole('admin@cloudclass.edu')}
                className="px-2.5 py-1 rounded bg-danger-tint hover:bg-danger/20 text-danger font-medium text-xs transition-colors"
              >
                Admin (System)
              </button>
            </div>
          </div>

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
                  placeholder="name@cloudclass.edu"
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
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-bg border border-border-strong rounded-md text-text-primary text-sm focus:border-accent"
                  />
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
    </div>
  );
};
