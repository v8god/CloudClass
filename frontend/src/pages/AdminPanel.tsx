import React, { useState } from 'react';
import { MockAuditEntry } from '../lib/mockData.js';
import { Button } from '../components/ui/Button.js';
import { Users, BookOpen, Clock, Plus, Filter } from 'lucide-react';
import { clsx } from 'clsx';

interface AdminPanelProps {
  auditLogs: MockAuditEntry[];
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ auditLogs }) => {
  const [activeTab, setActiveTab] = useState<'users' | 'courses' | 'audit'>('audit');
  const [actionFilter, setActionFilter] = useState<string>('all');

  const filteredLogs = actionFilter === 'all'
    ? auditLogs
    : auditLogs.filter((log) => log.action.toLowerCase().includes(actionFilter.toLowerCase()));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-text-primary">
          System Administration & Governance
        </h1>
        <p className="text-sm text-text-secondary mt-1">
          Manage system identity mappings, course enrollments, and immutable CloudTrail/database audit events.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border space-x-4 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('audit')}
          className={clsx(
            'pb-3 px-1 border-b-2 flex items-center gap-2 transition-colors',
            activeTab === 'audit'
              ? 'border-accent text-accent font-semibold'
              : 'border-transparent text-text-muted hover:text-text-primary'
          )}
        >
          <Clock className="w-4 h-4" />
          <span>Audit Log ({auditLogs.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('users')}
          className={clsx(
            'pb-3 px-1 border-b-2 flex items-center gap-2 transition-colors',
            activeTab === 'users'
              ? 'border-accent text-accent font-semibold'
              : 'border-transparent text-text-muted hover:text-text-primary'
          )}
        >
          <Users className="w-4 h-4" />
          <span>Users & RBAC Roles</span>
        </button>

        <button
          onClick={() => setActiveTab('courses')}
          className={clsx(
            'pb-3 px-1 border-b-2 flex items-center gap-2 transition-colors',
            activeTab === 'courses'
              ? 'border-accent text-accent font-semibold'
              : 'border-transparent text-text-muted hover:text-text-primary'
          )}
        >
          <BookOpen className="w-4 h-4" />
          <span>Courses & Enrollments</span>
        </button>
      </div>

      {/* Audit Log Tab */}
      {activeTab === 'audit' && (
        <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden space-y-4 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-text-muted" />
              <span className="font-semibold text-text-secondary">Filter by Action:</span>
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="px-2 py-1 bg-bg border border-border rounded text-text-primary"
              >
                <option value="all">All Events</option>
                <option value="GRADE">Grade Operations</option>
                <option value="SUBMISSION">Submissions</option>
                <option value="ASSIGNMENT">Assignments</option>
                <option value="USER">User / Auth</option>
              </select>
            </div>

            <span className="text-text-muted font-mono">
              Displaying {filteredLogs.length} audit records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-bg border-y border-border text-text-secondary font-semibold uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-4 py-3">Timestamp (UTC)</th>
                  <th scope="col" className="px-4 py-3">Action</th>
                  <th scope="col" className="px-4 py-3">Actor</th>
                  <th scope="col" className="px-4 py-3">Target Resource</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-bg/50 transition-colors">
                    <td className="px-4 py-3 text-text-muted whitespace-nowrap text-[11px]">
                      {new Date(log.timestamp).toISOString()}
                    </td>
                    <td className="px-4 py-3 font-semibold text-accent whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 text-text-primary font-sans font-medium whitespace-nowrap">
                      {log.actor}
                    </td>
                    <td className="px-4 py-3 text-text-secondary font-sans truncate max-w-xs">
                      {log.target}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Users Tab */}
      {activeTab === 'users' && (
        <section className="bg-surface border border-border rounded-md shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <h2 className="text-sm font-serif font-semibold text-text-primary">
              Registered System Accounts
            </h2>
            <Button variant="secondary" size="sm" leftIcon={<Plus className="w-4 h-4" />}>
              Invite New User
            </Button>
          </div>

          <div className="divide-y divide-border text-xs">
            <div className="py-3 flex items-center justify-between">
              <div>
                <p className="font-semibold text-text-primary">Vasundhara Dixit</p>
                <p className="text-text-muted font-mono">vasundhara@cloudclass.edu · Cognito Sub: sub-1001</p>
              </div>
              <span className="px-2 py-0.5 rounded bg-accent/10 text-accent font-mono font-medium">Student</span>
            </div>

            <div className="py-3 flex items-center justify-between">
              <div>
                <p className="font-semibold text-text-primary">Prof. Pratham Goyal</p>
                <p className="text-text-muted font-mono">pratham@cloudclass.edu · Cognito Sub: sub-1002</p>
              </div>
              <span className="px-2 py-0.5 rounded bg-signal/15 text-text-primary font-mono font-medium">Teacher</span>
            </div>

            <div className="py-3 flex items-center justify-between">
              <div>
                <p className="font-semibold text-text-primary">Academic Administrator</p>
                <p className="text-text-muted font-mono">admin@cloudclass.edu · Cognito Sub: sub-1000</p>
              </div>
              <span className="px-2 py-0.5 rounded bg-danger/10 text-danger font-mono font-medium">Admin</span>
            </div>
          </div>
        </section>
      )}

      {/* Courses Tab */}
      {activeTab === 'courses' && (
        <section className="bg-surface border border-border rounded-md shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <h2 className="text-sm font-serif font-semibold text-text-primary">
              Active Courses & Teaching Assignments
            </h2>
            <Button variant="secondary" size="sm" leftIcon={<Plus className="w-4 h-4" />}>
              Add Course
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-bg border border-border rounded space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-mono font-bold text-accent">CCP-401</span>
                <span className="text-text-muted">42 Enrolled</span>
              </div>
              <p className="font-serif font-semibold text-sm text-text-primary">Cloud Computing Practitioner</p>
              <p className="text-text-secondary">Assigned Instructor: Prof. Pratham Goyal</p>
            </div>

            <div className="p-4 bg-bg border border-border rounded space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-mono font-bold text-accent">SEC-302</span>
                <span className="text-text-muted">38 Enrolled</span>
              </div>
              <p className="font-serif font-semibold text-sm text-text-primary">Cloud Security & IAM Governance</p>
              <p className="text-text-secondary">Assigned Instructor: Prof. Pratham Goyal</p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
