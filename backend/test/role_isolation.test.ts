import { describe, it, expect, beforeEach } from 'vitest';
import { authService } from '../../frontend/src/lib/auth.js';
import { persistentStore } from '../../frontend/src/lib/persistentStore.js';

// Polyfill minimal localStorage for Node environment if missing
if (typeof globalThis.localStorage === 'undefined') {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, val: string) => { store[key] = val; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { Object.keys(store).forEach(k => delete store[k]); },
    key: (i: number) => Object.keys(store)[i] || null,
    length: Object.keys(store).length,
  };
}

describe('Role Separation & Anti-Tampering Suite', () => {
  beforeEach(async () => {
    await authService.signOut();
  });

  it('maps student Vasundhara to role "student"', async () => {
    const session = await authService.signIn('vasundhara@cloudclass.edu', 'Passcode123!');
    expect(session.user.role).toBe('student');
    expect(session.user.fullName).toBe('Vasundhara Dixit');
  });

  it('maps teacher Prof. Pratham to role "teacher"', async () => {
    const session = await authService.signIn('pratham@cloudclass.edu', 'Passcode123!');
    expect(session.user.role).toBe('teacher');
    expect(session.user.fullName).toBe('Prof. Pratham Goyal');
  });

  it('maps admin to role "admin"', async () => {
    const session = await authService.signIn('admin@cloudclass.edu', 'Passcode123!');
    expect(session.user.role).toBe('admin');
  });

  it('maps secondary student Aarav to role "student"', async () => {
    const session = await authService.signIn('aarav@cloudclass.edu', 'Passcode123!');
    expect(session.user.role).toBe('student');
    expect(session.user.fullName).toBe('Aarav Sharma');
  });

  it('detects and reverts local storage role tampering', async () => {
    await authService.signIn('vasundhara@cloudclass.edu', 'Passcode123!');
    
    // Simulate user attempting to elevate role in DevTools
    const raw = JSON.parse(localStorage.getItem('cloudclass_auth_session')!);
    raw.user.role = 'admin';
    localStorage.setItem('cloudclass_auth_session', JSON.stringify(raw));

    // When session is read back, the canonical role is restored
    const sanitized = authService.getCurrentUser();
    expect(sanitized?.role).toBe('student');
  });

  it('authenticates newly provisioned users created via Admin Panel', async () => {
    const newEmail = 'invited.instructor@cloudclass.edu';
    const users = persistentStore.getUsers();
    persistentStore.saveUsers([
      ...users,
      {
        id: 'usr-new-001',
        fullName: 'Dr. New Instructor',
        email: newEmail,
        role: 'teacher',
        cognitoSub: 'sub-teacher-777',
        status: 'active',
        department: 'Cloud Systems',
        studentOrFacultyId: 'FAC-777',
        joinedAt: new Date().toISOString(),
      },
    ]);

    const session = await authService.signIn(newEmail, 'Passcode123!');
    expect(session.user.role).toBe('teacher');
    expect(session.user.fullName).toBe('Dr. New Instructor');
  });

  it('rejects deactivated or banned users', async () => {
    const bannedEmail = 'suspended.user@cloudclass.edu';
    const users = persistentStore.getUsers();
    persistentStore.saveUsers([
      ...users,
      {
        id: 'usr-banned-001',
        fullName: 'Suspended Account',
        email: bannedEmail,
        role: 'student',
        cognitoSub: 'sub-student-000',
        status: 'banned',
        department: 'General',
        studentOrFacultyId: 'STU-000',
        joinedAt: new Date().toISOString(),
      },
    ]);

    await expect(authService.signIn(bannedEmail, 'Passcode123!')).rejects.toThrow(
      /suspended/i
    );
  });
});

