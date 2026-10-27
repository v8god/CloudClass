/**
 * CloudClass Mock Store & Interactive Client
 * Simulates the serverless backend, S3 presigned upload, and PostgreSQL database
 * strictly enforcing all PRD.md, Rules.md, and Architecture.md invariants!
 */

export interface MockAssignment {
  id: string;
  courseCode: string;
  courseTitle: string;
  title: string;
  description: string;
  deadlineAt: string; // ISO
  maxMarks: number;
  latePolicy: 'block' | 'accept_flag';
  allowedTypes: string[];
  maxSizeBytes: number;
  status: 'draft' | 'published' | 'closed';
  publishedAt: string | null;
  teacherId: string;
  teacherName: string;
}

export interface MockSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  latestVersion: number;
  isLate: boolean;
  filename: string;
  sizeBytes: number;
  submittedAt: string;
  s3Key: string;
  status: 'submitted' | 'late';
  evaluation?: {
    marks: number;
    feedback: string;
    gradedBy: string;
    publishedAt: string | null; // null = draft
  };
}

export interface MockAuditEntry {
  id: number;
  action: string;
  actor: string;
  target: string;
  timestamp: string;
}

export const INITIAL_ASSIGNMENTS: MockAssignment[] = [
  {
    id: 'asg-01',
    courseCode: 'CCP-401',
    courseTitle: 'Cloud Computing Practitioner',
    title: 'Cloud Architecture & Serverless Design Brief',
    description:
      'Design a production-grade serverless architecture for an educational institution. The solution must feature private S3 buckets with Origin Access Control (OAC), an Amazon Cognito User Pool for identity management, and an Amazon RDS PostgreSQL database residing within a private VPC subnet. Specify the least-privilege IAM roles and presigned URL mechanisms.',
    deadlineAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days in future
    maxMarks: 100,
    latePolicy: 'accept_flag',
    allowedTypes: ['.pdf', '.docx', '.zip'],
    maxSizeBytes: 10 * 1024 * 1024,
    status: 'published',
    publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    teacherId: 'teacher-01',
    teacherName: 'Prof. Pratham Goyal',
  },
  {
    id: 'asg-02',
    courseCode: 'CCP-401',
    courseTitle: 'Cloud Computing Practitioner',
    title: 'AWS Cost Optimization & Budgets Case Study',
    description:
      'Conduct an empirical cost analysis contrasting NAT Gateways with S3 Gateway VPC endpoints. Calculate monthly egress expenditure and establish automated AWS Budgets alerts for an academic department.',
    deadlineAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days in future
    maxMarks: 50,
    latePolicy: 'block',
    allowedTypes: ['.pdf', '.txt'],
    maxSizeBytes: 5 * 1024 * 1024,
    status: 'published',
    publishedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    teacherId: 'teacher-01',
    teacherName: 'Prof. Pratham Goyal',
  },
  {
    id: 'asg-03',
    courseCode: 'SEC-302',
    courseTitle: 'Cloud Security & IAM Governance',
    title: 'Cognito Token Validation & Least Privilege IAM Policy',
    description:
      'Draft an AWS SAM policy document restricting S3 PutObject and GetObject permissions to specific object prefixes. Write automated negative tests verifying that students cannot access sibling submissions.',
    deadlineAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), // Yesterday (Overdue)
    maxMarks: 75,
    latePolicy: 'accept_flag',
    allowedTypes: ['.pdf', '.zip'],
    maxSizeBytes: 10 * 1024 * 1024,
    status: 'published',
    publishedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    teacherId: 'teacher-01',
    teacherName: 'Prof. Pratham Goyal',
  },
];

export const INITIAL_SUBMISSIONS: MockSubmission[] = [
  {
    id: 'sub-101',
    assignmentId: 'asg-03',
    studentId: 'student-01',
    studentName: 'Vasundhara Dixit',
    latestVersion: 1,
    isLate: true,
    filename: 'vasundhara_iam_policy.pdf',
    sizeBytes: 1.4 * 1024 * 1024,
    submittedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    s3Key: 'submissions/sec-302/asg-03/student-01/sub-101/v1/9a41c2.pdf',
    status: 'late',
    evaluation: {
      marks: 71,
      feedback:
        'Thorough IAM role scoping with clear resource-level ARNs. The negative test coverage was commendable.',
      gradedBy: 'Prof. Pratham Goyal',
      publishedAt: new Date().toISOString(), // Published!
    },
  },
  {
    id: 'sub-102',
    assignmentId: 'asg-01',
    studentId: 'student-02',
    studentName: 'Aarav Sharma',
    latestVersion: 1,
    isLate: false,
    filename: 'aarav_serverless_brief.pdf',
    sizeBytes: 2.1 * 1024 * 1024,
    submittedAt: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
    s3Key: 'submissions/ccp-401/asg-01/student-02/sub-102/v1/8b31a1.pdf',
    status: 'submitted',
    evaluation: {
      marks: 94,
      feedback:
        'Excellent diagram and clear explanation of S3 presigned PUT URLs.',
      gradedBy: 'Prof. Pratham Goyal',
      publishedAt: null, // DRAFT: Hidden from student!
    },
  },
];

export const INITIAL_AUDIT_LOGS: MockAuditEntry[] = [
  {
    id: 1,
    action: 'GRADE_PUBLISHED',
    actor: 'Prof. Pratham Goyal (teacher)',
    target: 'Submission sub-101 (Vasundhara Dixit)',
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 2,
    action: 'SUBMISSION_FINALIZED',
    actor: 'Vasundhara Dixit (student)',
    target: 'Assignment asg-03 (v1)',
    timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 3,
    action: 'ASSIGNMENT_PUBLISHED',
    actor: 'Prof. Pratham Goyal (teacher)',
    target: 'Assignment asg-01 (Cloud Architecture)',
    timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 4,
    action: 'USER_CREATED',
    actor: 'System Admin',
    target: 'User vasundhara@cloudclass.edu (student)',
    timestamp: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
  },
];
