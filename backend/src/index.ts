/**
 * CloudClass Lambda Entrypoint & API Gateway Router
 * Reference: Architecture.md §5 & §7, Rules.md §6.4
 */

import { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getDatabaseClient } from './lib/db.js';
import { S3StorageService } from './lib/s3.js';
import { handleGetMe } from './handlers/me.js';
import {
  handleCreateUser,
  handleCreateCourse,
  handleEnrollStudent,
  handleGetAuditLogs,
} from './handlers/admin.js';
import { handleGetCourses } from './handlers/courses.js';
import {
  handleCreateAssignment,
  handlePublishAssignment,
  handleGetCourseAssignments,
  handleGetAssignment,
} from './handlers/assignments.js';
import {
  handleRequestUpload,
  handleFinalizeSubmission,
  handleGetMySubmission,
  handleDownloadSubmission,
  handleListSubmissions,
} from './handlers/submissions.js';
import {
  handleSaveDraftEvaluation,
  handlePublishGrades,
  handleGetSubmissionEvaluation,
  handleGetStudentResults,
} from './handlers/evaluations.js';
import { AppError } from './lib/authorize.js';

const storage = new S3StorageService();

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Amz-Date',
};

function jsonResponse(statusCode: number, data: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(data),
  };
}

export async function handler(
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyResultV2> {
  const method = event.requestContext.http.method.toUpperCase();
  const rawPath = event.rawPath;

  // Handle CORS preflight
  if (method === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: CORS_HEADERS,
    };
  }

  const db = getDatabaseClient();

  try {
    // 1. Extract Cognito Identity from JWT claims or test headers
    const reqContext = event.requestContext as unknown as Record<string, unknown>;
    const authorizer = reqContext.authorizer as { jwt?: { claims?: Record<string, unknown> } } | undefined;
    const claims = authorizer?.jwt?.claims;
    const cognitoSub = ((claims?.sub as string) || event.headers['x-mock-cognito-sub']) ?? '';

    // 2. Load user identity for protected endpoints
    const requestingUser = cognitoSub
      ? (await handleGetMe({ cognitoSub }, db)).data
      : null;

    const body = event.body
      ? JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf-8') : event.body)
      : {};

    const pathParams = event.pathParameters || {};
    const queryParams = event.queryStringParameters || {};

    // 3. Routing Table
    // GET /me
    if (method === 'GET' && rawPath === '/me') {
      if (!cognitoSub) {
        throw new AppError('UNAUTHORIZED', 'Authentication token required', 401);
      }
      const res = await handleGetMe({ cognitoSub }, db);
      return jsonResponse(200, res);
    }

    // Protection check for remaining routes
    if (!requestingUser) {
      throw new AppError('UNAUTHORIZED', 'Authentication required', 401);
    }

    // Admin Routes
    if (method === 'POST' && rawPath === '/admin/users') {
      const res = await handleCreateUser(requestingUser, body, db);
      return jsonResponse(201, res);
    }

    if (method === 'POST' && rawPath === '/admin/courses') {
      const res = await handleCreateCourse(requestingUser, body, db);
      return jsonResponse(201, res);
    }

    if (method === 'PUT' && rawPath.startsWith('/admin/courses/') && rawPath.endsWith('/enrollments')) {
      const courseId = pathParams.id || rawPath.split('/')[3] || '';
      const res = await handleEnrollStudent(requestingUser, { ...body, courseId: courseId || body.courseId }, db);
      return jsonResponse(200, res);
    }

    if (method === 'GET' && rawPath === '/admin/audit') {
      const res = await handleGetAuditLogs(requestingUser, db);
      return jsonResponse(200, res);
    }

    // Courses
    if (method === 'GET' && rawPath === '/courses') {
      const res = await handleGetCourses(requestingUser, db);
      return jsonResponse(200, res);
    }

    // Assignments
    if (method === 'POST' && rawPath.startsWith('/courses/') && rawPath.endsWith('/assignments')) {
      const courseId = pathParams.id || rawPath.split('/')[2] || '';
      const res = await handleCreateAssignment(requestingUser, { ...body, courseId: courseId || body.courseId }, db);
      return jsonResponse(201, res);
    }


    if (method === 'POST' && rawPath.startsWith('/assignments/') && rawPath.endsWith('/publish')) {
      const assignmentId = pathParams.id || rawPath.split('/')[2] || '';
      const res = await handlePublishAssignment(requestingUser, assignmentId, db);
      return jsonResponse(200, res);
    }

    if (method === 'GET' && rawPath.startsWith('/courses/') && rawPath.endsWith('/assignments')) {
      const courseId = pathParams.id || rawPath.split('/')[2] || '';
      const res = await handleGetCourseAssignments(requestingUser, courseId, db);
      return jsonResponse(200, res);
    }

    if (method === 'GET' && rawPath.startsWith('/assignments/') && !rawPath.includes('/uploads') && !rawPath.includes('/submissions') && !rawPath.includes('/my-submission')) {
      const assignmentId = pathParams.id || rawPath.split('/')[2] || '';
      const res = await handleGetAssignment(requestingUser, assignmentId, db);
      return jsonResponse(200, res);
    }

    // Submissions
    if (method === 'POST' && rawPath.startsWith('/assignments/') && rawPath.endsWith('/uploads')) {
      const assignmentId = pathParams.id || rawPath.split('/')[2] || '';
      const res = await handleRequestUpload(requestingUser, assignmentId, body, db, storage);
      return jsonResponse(200, res);
    }

    if (method === 'POST' && rawPath.startsWith('/submissions/') && rawPath.endsWith('/finalize')) {
      const res = await handleFinalizeSubmission(requestingUser, body, db, storage);
      return jsonResponse(200, res);
    }

    if (method === 'GET' && rawPath.startsWith('/assignments/') && rawPath.endsWith('/my-submission')) {
      const assignmentId = pathParams.id || rawPath.split('/')[2] || '';
      const res = await handleGetMySubmission(requestingUser, assignmentId, db);
      return jsonResponse(200, res);
    }

    if (method === 'GET' && rawPath.startsWith('/submissions/') && rawPath.endsWith('/download')) {
      const submissionId = pathParams.id || rawPath.split('/')[2] || '';
      const version = queryParams.version ? parseInt(queryParams.version, 10) : undefined;
      const res = await handleDownloadSubmission(requestingUser, submissionId, version, db, storage);
      return jsonResponse(200, res);
    }

    if (method === 'GET' && rawPath.startsWith('/assignments/') && rawPath.endsWith('/submissions')) {
      const assignmentId = pathParams.id || rawPath.split('/')[2] || '';
      const res = await handleListSubmissions(requestingUser, assignmentId, db);
      return jsonResponse(200, res);
    }

    // Evaluations
    if (method === 'PUT' && rawPath.startsWith('/submissions/') && rawPath.endsWith('/evaluation')) {
      const submissionId = pathParams.id || rawPath.split('/')[2] || '';
      const res = await handleSaveDraftEvaluation(requestingUser, submissionId, body, db);
      return jsonResponse(200, res);
    }

    if (method === 'POST' && rawPath.startsWith('/assignments/') && rawPath.endsWith('/publish-grades')) {
      const assignmentId = pathParams.id || rawPath.split('/')[2] || '';
      const res = await handlePublishGrades(requestingUser, assignmentId, body, db);
      return jsonResponse(200, res);
    }

    if (method === 'GET' && rawPath.startsWith('/submissions/') && rawPath.endsWith('/evaluation')) {
      const submissionId = pathParams.id || rawPath.split('/')[2] || '';
      const res = await handleGetSubmissionEvaluation(requestingUser, submissionId, db);
      return jsonResponse(200, res);
    }

    if (method === 'GET' && (rawPath === '/my-results' || rawPath === '/results')) {
      const courseIdFilter = queryParams.courseId;
      const res = await handleGetStudentResults(requestingUser, db, courseIdFilter);
      return jsonResponse(200, res);
    }

    return jsonResponse(404, {
      error: {
        code: 'NOT_FOUND',
        message: `Route '${method} ${rawPath}' not found on CloudClass API`,
      },
    });
  } catch (err: unknown) {
    if (err instanceof AppError) {
      return jsonResponse(err.statusCode, err.toResponse());
    }

    const message = err instanceof Error ? err.message : 'Internal Server Error';
    return jsonResponse(500, {
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message,
      },
    });
  }
}
