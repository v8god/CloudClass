/**
 * CloudClass S3 Helper & Presigned URL Generator
 * Reference: Rules.md §4.3–4.5, Architecture.md §8
 * 
 * Rules:
 * - Submissions bucket is private (Block Public Access ON).
 * - Presigned URLs are short-lived (expiry <= 5 min / 300 s).
 * - Object key is backend-generated: submissions/{courseId}/{assignmentId}/{studentId}/{submissionId}/v{n}/{uuid}
 * - User-supplied filename is never used directly as the S3 key.
 */

import crypto from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const PRESIGNED_EXPIRY_SECONDS = 300; // 5 minutes per Rules.md §4.4

export interface GenerateKeyParams {
  courseId: string;
  assignmentId: string;
  studentId: string;
  submissionId: string;
  version: number;
}

export interface StorageService {
  createPresignedPutUrl(
    key: string,
    contentType: string,
    expiresIn?: number
  ): Promise<{ uploadUrl: string; key: string; expiresIn: number }>;

  createPresignedGetUrl(
    key: string,
    originalFilename: string,
    expiresIn?: number
  ): Promise<{ downloadUrl: string; expiresIn: number }>;

  verifyObjectExists(
    key: string
  ): Promise<{ exists: boolean; sizeBytes?: number; contentType?: string }>;
}

/**
 * Generates an immutable, backend-controlled S3 key.
 * Format: submissions/{courseId}/{assignmentId}/{studentId}/{submissionId}/v{n}/{uuid}
 */
export function generateSubmissionS3Key(params: GenerateKeyParams): string {
  const fileUuid = crypto.randomUUID();
  return `submissions/${params.courseId}/${params.assignmentId}/${params.studentId}/${params.submissionId}/v${params.version}/${fileUuid}`;
}

export class S3StorageService implements StorageService {
  private client: S3Client;
  private bucketName: string;

  constructor(bucketName?: string, region?: string) {
    this.bucketName = bucketName || process.env.SUBMISSIONS_BUCKET || 'cloudclass-dev-submissions';
    const awsRegion = region || process.env.AWS_REGION || 'us-east-1';

    this.client = new S3Client({
      region: awsRegion,
      // Support custom endpoint / LocalStack if configured
      ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT, forcePathStyle: true } : {}),
    });
  }

  async createPresignedPutUrl(
    key: string,
    contentType: string,
    expiresIn = PRESIGNED_EXPIRY_SECONDS
  ): Promise<{ uploadUrl: string; key: string; expiresIn: number }> {
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(this.client, command, { expiresIn });
    return {
      uploadUrl,
      key,
      expiresIn,
    };
  }

  async createPresignedGetUrl(
    key: string,
    originalFilename: string,
    expiresIn = PRESIGNED_EXPIRY_SECONDS
  ): Promise<{ downloadUrl: string; expiresIn: number }> {
    const safeFilename = encodeURIComponent(originalFilename.replace(/["\r\n]/g, '_'));
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${safeFilename}"`,
    });

    const downloadUrl = await getSignedUrl(this.client, command, { expiresIn });
    return {
      downloadUrl,
      expiresIn,
    };
  }

  async verifyObjectExists(
    key: string
  ): Promise<{ exists: boolean; sizeBytes?: number; contentType?: string }> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });
      const response = await this.client.send(command);
      return {
        exists: true,
        sizeBytes: response.ContentLength,
        contentType: response.ContentType,
      };
    } catch (err: unknown) {
      const error = err as { name?: string };
      if (error?.name === 'NotFound' || error?.name === 'NoSuchKey') {
        return { exists: false };
      }
      throw err;
    }
  }
}

/**
 * Mock storage service for unit & integration testing without live AWS.
 */
export class MockStorageService implements StorageService {
  private objects: Map<string, { sizeBytes: number; contentType: string }> = new Map();

  public mockUpload(key: string, sizeBytes: number, contentType: string): void {
    this.objects.set(key, { sizeBytes, contentType });
  }

  public simulateUpload(key: string, sizeBytes = 1024, contentType = 'application/pdf'): void {
    this.mockUpload(key, sizeBytes, contentType);
  }

  async createPresignedPutUrl(
    key: string,
    _contentType: string,
    expiresIn = PRESIGNED_EXPIRY_SECONDS
  ): Promise<{ uploadUrl: string; key: string; expiresIn: number }> {
    return {
      uploadUrl: `https://s3.us-east-1.amazonaws.com/mock-submissions/${key}?X-Amz-Expires=${expiresIn}&mock=true`,
      key,
      expiresIn,
    };
  }

  async createPresignedGetUrl(
    key: string,
    originalFilename: string,
    expiresIn = PRESIGNED_EXPIRY_SECONDS
  ): Promise<{ downloadUrl: string; expiresIn: number }> {
    return {
      downloadUrl: `https://s3.us-east-1.amazonaws.com/mock-submissions/${key}?response-content-disposition=attachment%3Bfilename%3D${encodeURIComponent(originalFilename)}&X-Amz-Expires=${expiresIn}&mock=true`,
      expiresIn,
    };
  }

  async verifyObjectExists(
    key: string
  ): Promise<{ exists: boolean; sizeBytes?: number; contentType?: string }> {
    const obj = this.objects.get(key);
    if (!obj) {
      return { exists: false };
    }
    return {
      exists: true,
      sizeBytes: obj.sizeBytes,
      contentType: obj.contentType,
    };
  }
}
