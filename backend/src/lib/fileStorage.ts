/**
 * CloudClass Server File Storage Service
 * Manages persistent storage of submission files, briefs, and institutional attachments on server disk.
 */

import path from 'node:path';
import fs from 'node:fs';

const UPLOADS_ROOT = path.resolve(process.cwd(), 'backend', 'data', 'uploads');

export function getUploadsRootDir(): string {
  if (!fs.existsSync(UPLOADS_ROOT)) {
    fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
  }
  return UPLOADS_ROOT;
}

export function saveUploadedBuffer(subPath: string, buffer: Buffer): string {
  const root = getUploadsRootDir();
  const normalizedSubPath = subPath.replace(/^[\/\\]+/, '');
  const destination = path.join(root, normalizedSubPath);

  const dir = path.dirname(destination);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(destination, buffer);
  return destination;
}

export function getFilePath(subPath: string): string | null {
  const root = getUploadsRootDir();
  const normalized = subPath.replace(/^[\/\\]+/, '');
  const fullPath = path.join(root, normalized);

  if (fs.existsSync(fullPath)) {
    return fullPath;
  }
  return null;
}

export function deleteFile(subPath: string): boolean {
  const fullPath = getFilePath(subPath);
  if (fullPath && fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

