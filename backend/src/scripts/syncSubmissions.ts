import { getSqliteDb } from '../lib/sqliteDb.js';

export function syncAttemptsToSubmissions() {
  const db = getSqliteDb();

  // 1. Sync any existing submitted attempts into submissions & evaluations
  const attempts = db.prepare("SELECT * FROM assessment_attempts WHERE status IN ('submitted', 'evaluated')").all() as any[];
  for (const att of attempts) {
    const subId = 'sub-' + att.id.replace('att-', '');
    const submittedAt = att.submitted_at || att.started_at || new Date().toISOString();
    
    db.prepare(`
      INSERT INTO submissions (id, assignment_id, student_id, latest_version, is_late, status, created_at, updated_at)
      VALUES (?, ?, ?, 1, 0, ?, ?, ?)
      ON CONFLICT(assignment_id, student_id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at;
    `).run(subId, att.assignment_id, att.student_id, att.status === 'evaluated' ? 'graded' : 'submitted', submittedAt, submittedAt);

    const subRow = db.prepare('SELECT id FROM submissions WHERE assignment_id = ? AND student_id = ?').get(att.assignment_id, att.student_id) as any;
    const actualSubId = subRow?.id || subId;

    db.prepare(`
      INSERT INTO submission_versions (id, submission_id, version, original_filename, file_path, content_type, size_bytes, submitted_at)
      VALUES (?, ?, 1, ?, ?, 'application/json', 1024, ?)
      ON CONFLICT(submission_id, version) DO NOTHING;
    `).run('ver-' + att.id, actualSubId, `Interactive_Assessment_${att.id}.json`, `/data/submissions/${att.id}.json`, submittedAt);

    const scoreRow = db.prepare("SELECT SUM(COALESCE(manual_marks, auto_graded_marks, 0)) as total FROM assessment_answers WHERE attempt_id = ?").get(att.id) as any;
    const totalScore = scoreRow?.total ?? 0;

    const teacherId = 'b0000000-0000-0000-0000-000000000001';
    db.prepare(`
      INSERT INTO evaluations (id, submission_id, marks, feedback, graded_by, published_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(submission_id) DO UPDATE SET marks = excluded.marks, published_at = excluded.published_at;
    `).run('eval-' + att.id, actualSubId, totalScore, `Auto-evaluated interactive assessment attempt ${att.id}. Seal: ${att.attempt_seal || 'SEAL'}`, teacherId, submittedAt);
  }

  // 2. Repair any questions that had question_text = 'Question' with meaningful question statements
  const genericQuestions = db.prepare("SELECT * FROM assignment_questions WHERE question_text = 'Question'").all() as any[];
  for (const q of genericQuestions) {
    let newText = 'Analyze and evaluate the cloud computing concepts described in the section reference material.';
    let newType = q.question_type;

    if (q.instructions?.includes('Assertion')) {
      newText = 'Assertion (A): EC2 instances in a private subnet can initiate outbound HTTP requests to download OS updates without receiving unsolicited inbound connections.\nReason (R): A NAT Gateway performs network address translation and permits stateful outbound responses while rejecting unsolicited ingress traffic.';
      newType = 'assertion_reason';
    } else if (q.instructions?.includes('4 to 6 sentences') || q.instructions?.includes('comprehensive technical explanation')) {
      newText = 'Explain how AWS Auto Scaling integrates with an Application Load Balancer target group to maintain high availability and fault tolerance during sudden traffic surges.';
      newType = 'short_answer';
    } else if (q.instructions?.includes('Effect') && q.instructions?.includes('Resource')) {
      newText = 'Construct an AWS IAM Policy statement in JSON format that permits read-only access (s3:GetObject) strictly when the request originates from corporate CIDR block 198.51.100.0/24.';
      newType = 'code_editor';
    } else if (q.instructions?.includes('single correct option') || q.instructions?.includes('single most accurate')) {
      newText = 'Under the AWS Shared Responsibility Model, which component is strictly the customer\'s responsibility in an Amazon EC2 deployment?';
      newType = 'mcq_single';
    } else if (q.instructions?.includes('all correct statements')) {
      newText = 'Identify ALL characteristics that distinguish Amazon VPC Security Groups from Network ACLs:';
      newType = 'mcq_multiple';
    } else if (q.instructions?.includes('True or False')) {
      newText = 'In Amazon VPC, Network Access Control Lists (NACLs) are stateless and evaluate numerical rule order sequentially from lowest to highest.';
      newType = 'true_false';
    } else if (q.instructions?.includes('official AWS service name')) {
      newText = 'To connect an Amazon VPC directly to an on-premises data center with a dedicated private physical fiber connection, you deploy AWS _______.';
      newType = 'fill_blank';
    } else if (q.instructions?.includes('Column A')) {
      newText = 'Match each AWS compute or integration service to its fundamental architectural execution model:';
      newType = 'match_following';
    }

    db.prepare(`
      UPDATE assignment_questions
      SET question_text = ?, question_type = ?
      WHERE id = ?;
    `).run(newText, newType, q.id);
  }

  console.log(`Synced ${attempts.length} attempts to submissions and repaired ${genericQuestions.length} questions.`);
}

if (process.argv[1] && process.argv[1].includes('syncSubmissions')) {
  syncAttemptsToSubmissions();
}

