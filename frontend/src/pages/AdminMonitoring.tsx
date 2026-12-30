import React, { useState, useEffect } from 'react';
import {
  Activity,
  Layers,
  BookOpen,
  FileCheck,
  Sparkles,
  RefreshCw,
  Server,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '../components/ui/Button.js';
import { api } from '../lib/api.js';

interface AdminMonitoringProps {
  onNavigateHome?: () => void;
}

export const AdminMonitoring: React.FC<AdminMonitoringProps> = ({ onNavigateHome }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadMetrics = async () => {
    try {
      const res = await api.getAdminMonitoring();
      setData(res);
    } catch (err) {
      console.warn('Could not load monitoring data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadMetrics();
    const interval = setInterval(loadMetrics, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleManualRefresh = () => {
    setRefreshing(true);
    loadMetrics();
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-2xl glass-nav border border-border/80 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-signal/15 dark:bg-lavender/20 border border-signal/30 flex items-center justify-center text-signal dark:text-lavender">
            <Activity className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-serif font-bold text-text-primary tracking-tight">
                System Monitoring & Operational Telemetry
              </h1>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full font-bold bg-signal/15 text-signal dark:bg-lavender/20 dark:text-lavender border border-signal/30">
                Live 2.0
              </span>
            </div>
            <p className="text-xs text-text-secondary">
              Real-time multi-device synchronization, canonical assessment metrics, and AI grounding pipeline health.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onNavigateHome && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={onNavigateHome}
              className="text-xs"
            >
              Back
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={handleManualRefresh}
            isLoading={refreshing}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh Telemetry
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center rounded-2xl glass-nav border border-border/80">
          <div className="w-8 h-8 rounded-full border-2 border-signal border-t-transparent animate-spin mx-auto mb-2" />
          <p className="text-xs text-text-muted font-mono">Aggregating real-time system metrics...</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Coursework Telemetry */}
            <div className="p-4 rounded-xl glass-nav border border-border/80 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-text-muted text-xs font-mono">
                <span className="uppercase">Total Coursework</span>
                <BookOpen className="w-4 h-4 text-forest dark:text-lavender" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-serif font-bold text-2xl text-text-primary">
                  {data?.assignments?.total || 0}
                </span>
                <span className="text-xs text-text-muted font-mono">Assignments</span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-text-muted pt-1 border-t border-border/60">
                <span>Published: <strong className="text-success">{data?.assignments?.published || 0}</strong></span>
                <span>Scheduled: <strong className="text-signal">{data?.assignments?.scheduled || 0}</strong></span>
                <span>Drafts: <strong className="text-text-primary">{data?.assignments?.draft || 0}</strong></span>
              </div>
            </div>

            {/* Card 2: Dual Mode Delivery Distribution */}
            <div className="p-4 rounded-xl glass-nav border border-border/80 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-text-muted text-xs font-mono">
                <span className="uppercase">Delivery Projection</span>
                <Layers className="w-4 h-4 text-signal" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-serif font-bold text-2xl text-text-primary">
                  {data?.assignments?.interactive || 0}
                </span>
                <span className="text-xs text-text-muted font-mono">Online Interactive</span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-text-muted pt-1 border-t border-border/60">
                <span>Online Assessments: <strong className="text-text-primary">{data?.assignments?.interactive || 0}</strong></span>
                <span>PDF Papers: <strong className="text-text-primary">{data?.assignments?.pdf || 0}</strong></span>
              </div>
            </div>

            {/* Card 3: Online Assessments Telemetry */}
            <div className="p-4 rounded-xl glass-nav border border-border/80 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-text-muted text-xs font-mono">
                <span className="uppercase">Assessment Sessions</span>
                <FileCheck className="w-4 h-4 text-success" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-serif font-bold text-2xl text-text-primary">
                  {data?.assessments?.total || 0}
                </span>
                <span className="text-xs text-text-muted font-mono">Student Attempts</span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-text-muted pt-1 border-t border-border/60">
                <span>Submitted: <strong className="text-success">{data?.assessments?.submitted || 0}</strong></span>
                <span>Evaluated: <strong className="text-forest dark:text-lavender">{data?.assessments?.evaluated || 0}</strong></span>
                <span>In Progress: <strong className="text-warning-text">{data?.assessments?.inProgress || 0}</strong></span>
              </div>
            </div>

            {/* Card 4: AI Grounding Pipeline */}
            <div className="p-4 rounded-xl glass-nav border border-border/80 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-text-muted text-xs font-mono">
                <span className="uppercase">AI Pipeline & Security</span>
                <Sparkles className="w-4 h-4 text-signal" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-serif font-bold text-2xl text-text-primary">
                  {data?.pipeline?.canonicalQuestions || 0}
                </span>
                <span className="text-xs text-text-muted font-mono">Questions Synthesized</span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-text-muted pt-1 border-t border-border/60">
                <span>Reference Docs: <strong className="text-text-primary">{data?.pipeline?.referenceMaterials || 0}</strong></span>
                <span>Active Bans: <strong className="text-danger">{data?.pipeline?.totalBans || 0}</strong></span>
              </div>
            </div>
          </div>

          {/* Infrastructure & Telemetry Details */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Host & Storage Status (Cols 1-5) */}
            <div className="lg:col-span-5 p-5 rounded-2xl glass-nav border border-border/80 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-border/60 text-xs font-mono uppercase font-bold text-text-muted">
                <Server className="w-4 h-4" />
                <span>Runtime Node Infrastructure</span>
              </div>

              <div className="space-y-3 text-xs font-mono">
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface border border-border">
                  <span className="text-text-muted">Database Engine:</span>
                  <span className="font-bold text-text-primary">{data?.telemetry?.database || 'node:sqlite'}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface border border-border">
                  <span className="text-text-muted">Active In-Memory Sessions:</span>
                  <span className="font-bold text-success">{data?.telemetry?.activeSessionsCount || 0} Active</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface border border-border">
                  <span className="text-text-muted">SHA-256 Receipt Seal Mode:</span>
                  <span className="font-bold text-signal">Cryptographic Hardened</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface border border-border">
                  <span className="text-text-muted">Automated Scheduler:</span>
                  <span className="font-bold text-success flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-success animate-pulse" /> Running (15s Jitter)
                  </span>
                </div>
              </div>
            </div>

            {/* Real-time Audit Stream (Cols 6-12) */}
            <div className="lg:col-span-7 p-5 rounded-2xl glass-nav border border-border/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-border/60">
                <div className="flex items-center gap-2 text-xs font-mono uppercase font-bold text-text-muted">
                  <Activity className="w-4 h-4 text-signal" />
                  <span>Real-Time Audit Telemetry Stream</span>
                </div>
                <span className="text-[10px] font-mono text-text-muted">Latest 15 Events</span>
              </div>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {(data?.recentAudit || []).map((ev: any) => (
                  <div
                    key={ev.id}
                    className="p-2.5 rounded-lg bg-surface border border-border/70 text-xs flex items-center justify-between gap-3 font-mono"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-forest/10 text-forest dark:bg-lavender/20 dark:text-lavender font-bold">
                        {ev.action}
                      </span>
                      <span className="truncate text-text-primary">{ev.target}</span>
                    </div>
                    <span className="text-[10px] text-text-muted shrink-0">
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
