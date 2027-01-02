/**
 * CloudClass Extended Data Models & Seed Data
 * Enforces course-student-teacher relations, scheduled releases, and document management.
 */

export interface AttachmentFile {
  id: string;
  name: string;
  sizeBytes: number;
  s3Key: string;
  type: string;
  uploadedAt: string;
}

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
  status: 'draft' | 'published' | 'scheduled' | 'closed';
  publishedAt: string | null;
  publishAt?: string | null; // For scheduled publishing at specific date/time
  deliveryMode?: 'pdf' | 'interactive';
  courseworkType?: 'assignment' | 'exam';
  timeLimitMinutes?: number;
  isTimed?: boolean;
  teacherId: string;
  teacherName: string;
  attachments?: AttachmentFile[];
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

export interface MockCourse {
  code: string;
  title: string;
  department: string;
  credits: number;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  enrolledCount: number;
  enrolledStudentIds: string[];
  scheduleDay: string;
  scheduleTime: string;
}

export interface MockUserRecord {
  id: string;
  fullName: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
  cognitoSub: string;
  status: 'active' | 'banned';
  department: string;
  studentOrFacultyId: string;
  joinedAt: string;
  password?: string;
}

export interface MockDocumentRecord {
  id: string;
  title: string;
  filename: string;
  fileSizeBytes: number;
  fileType: string;
  category: 'submission' | 'assignment_brief' | 'institutional';
  uploadedBy: string;
  uploadedAt: string;
  s3Key: string;
  courseCode?: string;
  assignmentId?: string;
  description?: string;
  targetRoles?: ('student' | 'teacher')[];
  displayDuration?: 'always' | 'until_date';
  expiresAt?: string | null;
  imageUrl?: string | null;
  pdfUrl?: string | null;
  fileDataUrl?: string | null;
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
    teacherId: 'b0000000-0000-0000-0000-000000000001',
    teacherName: 'Prof. Pratham Goyal',
    attachments: [
      {
        id: 'att-01',
        name: 'Serverless_Architecture_Specification_v2.pdf',
        sizeBytes: 1.8 * 1024 * 1024,
        s3Key: 'assignments/ccp-401/asg-01/attachments/Serverless_Architecture_Specification_v2.pdf',
        type: 'application/pdf',
        uploadedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      },
    ],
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
    teacherId: 'b0000000-0000-0000-0000-000000000001',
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
    teacherId: 'b0000000-0000-0000-0000-000000000001',
    teacherName: 'Prof. Pratham Goyal',
  },
  {
    id: 'asg-04',
    courseCode: 'CCP-401',
    courseTitle: 'Cloud Computing Practitioner',
    title: 'Distributed Event-Driven Ingestion with Amazon SQS & Lambda',
    description:
      'Design an asynchronous ingestion pipeline capable of throttling 10,000 document uploads/min with Dead Letter Queue handling and CloudWatch alarm triggers.',
    deadlineAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
    maxMarks: 80,
    latePolicy: 'accept_flag',
    allowedTypes: ['.pdf', '.docx'],
    maxSizeBytes: 10 * 1024 * 1024,
    status: 'scheduled',
    publishedAt: null,
    publishAt: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString(), // Scheduled tomorrow
    teacherId: 'b0000000-0000-0000-0000-000000000001',
    teacherName: 'Prof. Pratham Goyal',
  },
];

export const INITIAL_SUBMISSIONS: MockSubmission[] = [
  {
    id: 'sub-101',
    assignmentId: 'asg-03',
    studentId: 'c0000000-0000-0000-0000-000000000001', // Vasundhara Dixit
    studentName: 'Vasundhara Dixit',
    latestVersion: 1,
    isLate: true,
    filename: 'vasundhara_iam_policy.pdf',
    sizeBytes: 1.4 * 1024 * 1024,
    submittedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    s3Key: 'submissions/sec-302/asg-03/c0000000-0000-0000-0000-000000000001/sub-101/v1/vasundhara_iam_policy.pdf',
    status: 'late',
    evaluation: {
      marks: 71,
      feedback:
        'Thorough IAM role scoping with clear resource-level ARNs. Commendable negative test coverage for cross-student access prevention.',
      gradedBy: 'Prof. Pratham Goyal',
      publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // Published!
    },
  },
  {
    id: 'sub-102',
    assignmentId: 'asg-01',
    studentId: 'c0000000-0000-0000-0000-000000000002', // Aarav Sharma
    studentName: 'Aarav Sharma',
    latestVersion: 1,
    isLate: false,
    filename: 'aarav_serverless_brief.pdf',
    sizeBytes: 2.1 * 1024 * 1024,
    submittedAt: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
    s3Key: 'submissions/ccp-401/asg-01/c0000000-0000-0000-0000-000000000002/sub-102/v1/aarav_serverless_brief.pdf',
    status: 'submitted',
    evaluation: {
      marks: 94,
      feedback:
        'Excellent diagram and clear explanation of S3 presigned PUT URLs with Origin Access Control.',
      gradedBy: 'Prof. Pratham Goyal',
      publishedAt: null, // DRAFT: Hidden from student until published!
    },
  },
];

export const INITIAL_COURSES: MockCourse[] = [
  {
    code: 'CCP-401',
    title: 'Cloud Computing Practitioner',
    department: 'School of Cloud & Distributed Systems',
    credits: 4,
    teacherId: 'b0000000-0000-0000-0000-000000000001',
    teacherName: 'Prof. Pratham Goyal',
    teacherEmail: 'pratham@cloudclass.edu',
    enrolledCount: 42,
    enrolledStudentIds: [
      'c0000000-0000-0000-0000-000000000001',
      'c0000000-0000-0000-0000-000000000002',
    ],
    scheduleDay: 'Monday & Thursday',
    scheduleTime: '10:00 AM - 11:30 AM',
  },
  {
    code: 'SEC-302',
    title: 'Cloud Security & IAM Governance',
    department: 'Cybersecurity & Cryptographic Architecture',
    credits: 3,
    teacherId: 'b0000000-0000-0000-0000-000000000001',
    teacherName: 'Prof. Pratham Goyal',
    teacherEmail: 'pratham@cloudclass.edu',
    enrolledCount: 38,
    enrolledStudentIds: [
      'c0000000-0000-0000-0000-000000000001',
    ],
    scheduleDay: 'Tuesday & Friday',
    scheduleTime: '02:00 PM - 03:30 PM',
  },
  {
    code: 'NET-204',
    title: 'Enterprise VPC Networking & Direct Connect',
    department: 'Network Engineering & Telecommunications',
    credits: 4,
    teacherId: 'b0000000-0000-0000-0000-000000000001',
    teacherName: 'Prof. Pratham Goyal',
    teacherEmail: 'pratham@cloudclass.edu',
    enrolledCount: 29,
    enrolledStudentIds: [],
    scheduleDay: 'Wednesday',
    scheduleTime: '11:00 AM - 01:00 PM',
  },
];

export const INITIAL_USERS: MockUserRecord[] = [
  {
    id: 'c0000000-0000-0000-0000-000000000001',
    fullName: 'Vasundhara Dixit',
    email: 'vasundhara@cloudclass.edu',
    role: 'student',
    cognitoSub: 'sub-student-1001',
    status: 'active',
    department: 'Computer Science & Engineering',
    studentOrFacultyId: 'A2345924066',
    joinedAt: '2026-08-15T09:00:00.000Z',
  },
  {
    id: 'b0000000-0000-0000-0000-000000000001',
    fullName: 'Prof. Pratham Goyal',
    email: 'pratham@cloudclass.edu',
    role: 'teacher',
    cognitoSub: 'sub-teacher-1001',
    status: 'active',
    department: 'Cloud Computing Practitioner Faculty',
    studentOrFacultyId: 'A2345924079',
    joinedAt: '2026-07-01T09:00:00.000Z',
  },
  {
    id: 'a0000000-0000-0000-0000-000000000001',
    fullName: 'System Administrator',
    email: 'admin@cloudclass.edu',
    role: 'admin',
    cognitoSub: 'sub-admin-1000',
    status: 'active',
    department: 'Academic Governance & IT Services',
    studentOrFacultyId: 'ADM-2026-001',
    joinedAt: '2026-01-10T09:00:00.000Z',
  },
  {
    id: 'c0000000-0000-0000-0000-000000000002',
    fullName: 'Aarav Sharma',
    email: 'aarav@cloudclass.edu',
    role: 'student',
    cognitoSub: 'sub-student-1002',
    status: 'active',
    department: 'Computer Science & Engineering',
    studentOrFacultyId: 'A2345924088',
    joinedAt: '2026-08-16T09:00:00.000Z',
  },
];

export const INITIAL_DOCUMENTS: MockDocumentRecord[] = [
  {
    id: 'doc-001',
    title: 'Serverless Architecture Specification v2',
    filename: 'Serverless_Architecture_Specification_v2.pdf',
    fileSizeBytes: 1.8 * 1024 * 1024,
    fileType: 'application/pdf',
    category: 'assignment_brief',
    uploadedBy: 'Prof. Pratham Goyal',
    uploadedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    s3Key: 'assignments/ccp-401/asg-01/attachments/Serverless_Architecture_Specification_v2.pdf',
    courseCode: 'CCP-401',
    assignmentId: 'asg-01',
  },
  {
    id: 'doc-002',
    title: 'Vasundhara Dixit - IAM Policy Submission (v1)',
    filename: 'vasundhara_iam_policy.pdf',
    fileSizeBytes: 1.4 * 1024 * 1024,
    fileType: 'application/pdf',
    category: 'submission',
    uploadedBy: 'Vasundhara Dixit',
    uploadedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    s3Key: 'submissions/sec-302/asg-03/c0000000-0000-0000-0000-000000000001/sub-101/v1/vasundhara_iam_policy.pdf',
    courseCode: 'SEC-302',
    assignmentId: 'asg-03',
  },
  {
    id: 'doc-003',
    title: 'Aarav Sharma - Serverless Design Submission (v1)',
    filename: 'aarav_serverless_brief.pdf',
    fileSizeBytes: 2.1 * 1024 * 1024,
    fileType: 'application/pdf',
    category: 'submission',
    uploadedBy: 'Aarav Sharma',
    uploadedAt: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
    s3Key: 'submissions/ccp-401/asg-01/c0000000-0000-0000-0000-000000000002/sub-102/v1/aarav_serverless_brief.pdf',
    courseCode: 'CCP-401',
    assignmentId: 'asg-01',
  },
  {
    id: 'doc-004',
    title: 'Academic Integrity & Cloud Lab Policies 2026-27',
    filename: 'Academic_Integrity_Guidelines.pdf',
    fileSizeBytes: 0.8 * 1024 * 1024,
    fileType: 'application/pdf',
    category: 'institutional',
    uploadedBy: 'System Administrator',
    uploadedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    s3Key: 'institutional/guidelines/Academic_Integrity_Guidelines.pdf',
    description: 'All enrolled students and faculty members must strictly adhere to the CloudClass Academic Integrity Policy. Unsanctioned peer collaboration, code plagiarism, or credential sharing on cloud laboratory infrastructure is strictly prohibited.',
    targetRoles: ['student', 'teacher'],
    displayDuration: 'always',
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
