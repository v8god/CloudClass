import { getSqliteDb } from '../lib/sqliteDb.js';

async function main() {
  const db = getSqliteDb();

  // 1. Delete teacher attempts
  db.exec("DELETE FROM assessment_attempts WHERE student_id = 'b0000000-0000-0000-0000-000000000001';");
  db.exec("DELETE FROM submissions WHERE student_id = 'b0000000-0000-0000-0000-000000000001';");
  console.log('Removed teacher attempts & submissions.');

  // 2. Mark Vasundhara Dixit attempt on asg-aaaec4a9 as submitted if present
  const nowIso = new Date().toISOString();
  const seal = 'ccp_seal_' + Math.random().toString(16).substring(2, 10) + Math.random().toString(16).substring(2, 10);

  const asgCheck = db.prepare("SELECT id FROM assignments WHERE id = 'asg-aaaec4a9';").get();
  if (asgCheck) {
    const attemptStmt = db.prepare(`
      UPDATE assessment_attempts 
      SET status = 'submitted', submitted_at = ?, attempt_seal = ?, time_remaining_seconds = 0, updated_at = ?
      WHERE assignment_id = 'asg-aaaec4a9' AND student_id = 'c0000000-0000-0000-0000-000000000001';
    `);
    attemptStmt.run(nowIso, seal, nowIso);

    const subStmt = db.prepare(`
      INSERT INTO submissions (id, assignment_id, student_id, latest_version, is_late, status, created_at, updated_at)
      VALUES ('sub-asg-aaaec4a9-vasundhara', 'asg-aaaec4a9', 'c0000000-0000-0000-0000-000000000001', 1, 0, 'submitted', ?, ?)
      ON CONFLICT(assignment_id, student_id) DO UPDATE SET
        status = 'submitted',
        updated_at = excluded.updated_at;
    `);
    subStmt.run(nowIso, nowIso);
  }

  // 4. Update all assignments to be strictly untimed if coursework_type == 'assignment'
  db.exec(`
    UPDATE assignments 
    SET time_limit_minutes = 0, is_timed = 0 
    WHERE coursework_type = 'assignment' OR coursework_type IS NULL OR title LIKE '%bahsibcsah%';
  `);

  // 5. Zero out time_remaining_seconds for assignments
  db.exec(`
    UPDATE assessment_attempts 
    SET time_remaining_seconds = 0 
    WHERE assignment_id IN (SELECT id FROM assignments WHERE coursework_type = 'assignment' OR is_timed = 0);
  `);

  console.log('Database normalization completed successfully.');
}

main().catch(console.error);

