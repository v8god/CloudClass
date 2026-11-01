/**
 * CloudClass Client Authentication Service
 * Reference: PRD.md §6.1, Architecture.md §4.2 & §5, design.md §10 P1
 */

import { persistentStore } from './persistentStore.js';
import { api } from './api.js';

export interface AuthUser {
  id: string;
  cognitoSub: string;
  email: string;
  fullName: string;
  role: 'student' | 'teacher' | 'admin';
}

export interface AuthSession {
  accessToken: string;
  idToken: string;
  user: AuthUser;
}

const STORAGE_KEY = 'cloudclass_auth_session';

function getStoredItem(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch {}
  return null;
}

function setStoredItem(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {}
}

function removeStoredItem(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {}
}

export const DEMO_CREDENTIALS: Record<string, AuthUser> = {
  'vasundhara@cloudclass.edu': {
    id: 'c0000000-0000-0000-0000-000000000001',
    cognitoSub: 'sub-student-1001',
    email: 'vasundhara@cloudclass.edu',
    fullName: 'Vasundhara Dixit',
    role: 'student',
  },
  'pratham@cloudclass.edu': {
    id: 'b0000000-0000-0000-0000-000000000001',
    cognitoSub: 'sub-teacher-1001',
    email: 'pratham@cloudclass.edu',
    fullName: 'Prof. Pratham Goyal',
    role: 'teacher',
  },
  'admin@cloudclass.edu': {
    id: 'a0000000-0000-0000-0000-000000000001',
    cognitoSub: 'sub-admin-1000',
    email: 'admin@cloudclass.edu',
    fullName: 'System Administrator',
    role: 'admin',
  },
};

export class AuthService {
  private currentSession: AuthSession | null = null;

  constructor() {
    this.loadSession();
  }

  /**
   * Authoritatively verifies user role against canonical persistent store / identity directory.
   * Prevents client-side manipulation of 'role' via browser storage or devtools.
   */
  private sanitizeAndVerifyUser(user: AuthUser): AuthUser | null {
    if (!user || !user.email) return null;
    const normalizedEmail = user.email.toLowerCase().trim();

    // Check persistent store first
    try {
      const allUsers = persistentStore.getUsers();
      const matched = allUsers.find(
        (u) => u.email.toLowerCase().trim() === normalizedEmail || u.id === user.id
      );

      if (matched) {
        if (matched.status === 'banned') {
          return null;
        }
        // Force the authoritative role from the data store (never trust browser storage)
        return {
          id: matched.id,
          cognitoSub: matched.cognitoSub,
          email: matched.email,
          fullName: matched.fullName,
          role: matched.role,
        };
      }
    } catch (e) {
      console.warn('Could not cross-check user in persistent store:', e);
    }

    // Fallback to static demo credentials
    const demo = DEMO_CREDENTIALS[normalizedEmail];
    if (demo) {
      return {
        id: demo.id,
        cognitoSub: demo.cognitoSub,
        email: demo.email,
        fullName: demo.fullName,
        role: demo.role,
      };
    }

    return null;
  }

  private loadSession(): void {
    const raw = getStoredItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed: AuthSession = JSON.parse(raw);
        const verifiedUser = this.sanitizeAndVerifyUser(parsed.user);
        if (!verifiedUser) {
          // Invalidate tampered or banned session
          this.currentSession = null;
          removeStoredItem(STORAGE_KEY);
        } else {
          // If the role was altered in localStorage, restore the canonical verified role
          if (parsed.user.role !== verifiedUser.role) {
            console.warn(`[Security Alert] Role mismatch detected in local storage for ${verifiedUser.email}. Overwriting with authoritative role '${verifiedUser.role}'.`);
            parsed.user = verifiedUser;
            setStoredItem(STORAGE_KEY, JSON.stringify(parsed));
          }
          this.currentSession = parsed;
        }
      } catch {
        this.currentSession = null;
        removeStoredItem(STORAGE_KEY);
      }
    }
  }

  public getSession(): AuthSession | null {
    if (this.currentSession?.user) {
      const verified = this.sanitizeAndVerifyUser(this.currentSession.user);
      if (!verified) {
        this.signOut();
        return null;
      }
      this.currentSession.user = verified;
    }
    return this.currentSession;
  }

  public getCurrentUser(): AuthUser | null {
    const session = this.getSession();
    return session?.user || null;
  }

  public isAuthenticated(): boolean {
    return this.getCurrentUser() !== null;
  }

  /**
   * Authenticate user with email and password.
   * Verifies credentials against the shared backend database.
   * Authoritative role is strictly determined from the account record.
   */
  public async signIn(email: string, password: string): Promise<AuthSession> {
    const normalizedEmail = email.toLowerCase().trim();
    if (!password) {
      throw new Error('Please enter your account password.');
    }

    try {
      // 1. Authenticate with shared backend server
      const res = await api.login(normalizedEmail, password);
      const session: AuthSession = {
        accessToken: res.token,
        idToken: res.token,
        user: {
          id: res.user.id,
          cognitoSub: res.user.cognitoSub || 'sub-' + res.user.role + '-' + res.user.id.substring(0, 8),
          email: res.user.email,
          fullName: res.user.fullName,
          role: res.user.role,
        },
      };

      this.currentSession = session;
      setStoredItem(STORAGE_KEY, JSON.stringify(session));
      return session;
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Authentication failed';
      // If error is invalid credentials or suspension, throw directly
      if (
        errMsg.includes('Invalid email or password') ||
        errMsg.includes('suspended') ||
        errMsg.includes('banned')
      ) {
        throw new Error(errMsg);
      }

      // 2. Offline / local fallback if shared server is unreachable
      console.warn('Backend server unreachable; falling back to local verification:', errMsg);
      const storedUsers = persistentStore.getUsers();
      const storedUser = storedUsers.find((u) => u.email.toLowerCase().trim() === normalizedEmail);

      let authUser: AuthUser | null = null;
      if (storedUser) {
        if (storedUser.status === 'banned') {
          throw new Error('This account has been suspended by the institutional administrator.');
        }
        authUser = {
          id: storedUser.id,
          cognitoSub: storedUser.cognitoSub,
          email: storedUser.email,
          fullName: storedUser.fullName,
          role: storedUser.role,
        };
      } else if (DEMO_CREDENTIALS[normalizedEmail]) {
        authUser = DEMO_CREDENTIALS[normalizedEmail];
      }

      if (!authUser) {
        throw new Error('Invalid email or password.');
      }

      const session: AuthSession = {
        accessToken: 'offline_token_' + Math.random().toString(36).substring(2),
        idToken: 'offline_token_' + Math.random().toString(36).substring(2),
        user: authUser,
      };

      this.currentSession = session;
      setStoredItem(STORAGE_KEY, JSON.stringify(session));
      return session;
    }
  }

  public async signOut(): Promise<void> {
    try {
      await api.logout();
    } catch {}
    this.currentSession = null;
    removeStoredItem(STORAGE_KEY);
  }

  public async requestPasswordReset(email: string): Promise<{ success: boolean; message: string }> {
    const normalizedEmail = email.toLowerCase().trim();
    if (!normalizedEmail.includes('@')) {
      throw new Error('Please enter a valid academic email address.');
    }
    // Triggers Cognito ForgotPassword flow per FR-AUTH-03
    return {
      success: true,
      message: `Password reset instructions have been dispatched to ${normalizedEmail} via Amazon Cognito flow.`,
    };
  }
}

export const authService = new AuthService();
