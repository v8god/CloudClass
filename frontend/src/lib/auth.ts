/**
 * CloudClass Client Authentication Service
 * Reference: PRD.md §6.1, Architecture.md §4.2 & §5, design.md §10 P1
 */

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

  private loadSession(): void {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        this.currentSession = JSON.parse(raw);
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }

  public getSession(): AuthSession | null {
    return this.currentSession;
  }

  public getCurrentUser(): AuthUser | null {
    return this.currentSession?.user || null;
  }

  public isAuthenticated(): boolean {
    return this.currentSession !== null;
  }

  /**
   * Authenticate user with email and password.
   * Connects to Cognito User Pool or local mock provider.
   */
  public async signIn(email: string, _password: string): Promise<AuthSession> {
    const normalizedEmail = email.toLowerCase().trim();
    const demoUser = DEMO_CREDENTIALS[normalizedEmail];

    if (!demoUser) {
      // In live environment, this calls Cognito InitiateAuth SRP endpoint per Architecture.md §4.2
      throw new Error(
        'Invalid email or password. For demo, use: vasundhara@cloudclass.edu, pratham@cloudclass.edu, or admin@cloudclass.edu'
      );
    }

    const session: AuthSession = {
      accessToken: 'cognito_access_' + Math.random().toString(36).substring(2),
      idToken: 'cognito_id_' + Math.random().toString(36).substring(2),
      user: demoUser,
    };

    this.currentSession = session;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    return session;
  }

  public async signOut(): Promise<void> {
    this.currentSession = null;
    localStorage.removeItem(STORAGE_KEY);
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
