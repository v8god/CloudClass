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

const PRESIGNED_EXPIRY_SECONDS = 300; // 5 minutes per Rules.md §4.4

export interface GenerateKeyParams {
  courseId: string;
  assignmentId: string;
  studentId: string;
  submissionId: string;
  version: number;
}

/**
 * Generates an immutable, backend-controlled S3 key.
 * Format: submissions/{courseId}/{assignmentId}/{studentId}/{submissionId}/v{n}/{uuid}
 */
export function generateSubmissionS3Key(params: GenerateKeyParams): string {
  const fileUuid = crypto.randomUUID();
  return `submissions/${params.courseId}/${params.assignmentId}/${params.studentId}/${params.submissionId}/v${params.version}/${fileUuid}`;
}

export class S3StorageService {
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

  /**
   * Create a short-lived presigned PUT URL for direct browser upload.
   */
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

  /**
   * Create a short-lived presigned GET URL for downloading submissions.
   */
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

  /**
   * Verify that an object exists in S3 (used during finalize).
   */
  async verifyObjectExists(key: string): Promise<{ exists: boolean; sizeBytes?: number; contentType?: string }> {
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
      // In development or test without live AWS, handle accordingly
      const error = err as { name?: string };
      if (error?.name === 'NotFound' || error?.name === 'NoSuchKey') {
        return { exists: false };
      }
      throw err;
    }
  }
}
