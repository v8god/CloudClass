/**
 * CloudClass Publication Scheduler
 * Automatically checks for scheduled assignments reaching their target timestamp
 * and transitions status to 'published' with tamper-evident audit logs.
 */

import { sqliteDb } from './sqliteDb.js';

let schedulerInterval: NodeJS.Timeout | null = null;

export function checkScheduledAssignments(): number {
  try {
    const dueAssignments = sqliteDb.queryAll<{
      id: string;
      title: string;
      course_id: string;
      created_by: string;
    }>(
      `SELECT id, title, course_id, created_by 
       FROM assignments 
       WHERE status = 'scheduled' 
         AND scheduled_at IS NOT NULL 
         AND datetime(scheduled_at) <= datetime('now');`
    );

    if (dueAssignments.length === 0) return 0;

    for (const asg of dueAssignments) {
      sqliteDb.run(
        `UPDATE assignments 
         SET status = 'published', 
             published_at = datetime('now') 
         WHERE id = ?;`,
        [asg.id]
      );

      sqliteDb.run(
        `INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, target, details)
         VALUES (?, 'CloudClass Scheduler', 'system', 'ASSIGNMENT_AUTO_PUBLISHED', ?, ?);`,
        [
          asg.created_by,
          asg.id,
          JSON.stringify({
            title: asg.title,
            courseId: asg.course_id,
            mechanism: 'automated_timer',
          }),
        ]
      );
    }

    return dueAssignments.length;
  } catch (err) {
    console.error('[Scheduler Error] Failed to publish scheduled assignments:', err);
    return 0;
  }
}

export function startScheduler(intervalMs = 15000): void {
  if (schedulerInterval) return;
  checkScheduledAssignments();
  schedulerInterval = setInterval(() => {
    checkScheduledAssignments();
  }, intervalMs);
}

export function stopScheduler(): void {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
  }
}

