import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import type { MulterFile } from '../types/express-multer';
import logger from '../config/logger.config';

interface ValidationResult {
  isValid: boolean;
  message: string;
  fileExtension?: string;
}

interface SaveResult {
  success: boolean;
  savedPath?: string;
  filename?: string;
  error?: string;
}

function normalizeError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  try { return JSON.stringify(err); } catch { return 'Unknown error'; }
}

export class FileValidationService {
  private allowedExtensions = ['.doc', '.docx', '.csv', '.xls', '.xlsx'];
  //private sharedPath = process.env.SHARED_DOCUMENTS_PATH || '/app/shared/documents';

  private getSharedPath(): string {
    const p = process.env.SHARED_DOCUMENTS_PATH;
    return (typeof p === 'string' && p.length > 0) ? p : '/app/shared/documents';
  }

  /**
   * Validates if the uploaded file is a supported document format
   */
  validateFileType(filename: string, mimetype?: string): ValidationResult {
    const ext = path.extname(filename).toLowerCase();

    if (!this.allowedExtensions.includes(ext)) {
      return {
        isValid: false,
        message: `Invalid file type. Only ${this.allowedExtensions.join(', ')} files are allowed.`,
        fileExtension: ext
      };
    }

    // Additional MIME type validation
    const allowedMimeTypes = [
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];

    if (mimetype && !allowedMimeTypes.includes(mimetype)) {
      return {
        isValid: false,
        message: 'File type does not match expected MIME type',
        fileExtension: ext
      };
    }

    return {
      isValid: true,
      message: 'File validation successful',
      fileExtension: ext
    };
  }

  /**
   * Saves validated file to shared volume for data-feching container to process
   */
  async saveToSharedVolume(file: MulterFile): Promise<SaveResult> {
    try {
      const sharedPath = this.getSharedPath();
      // Ensure shared directory exists
      await fs.mkdir(sharedPath, { recursive: true });

      // Generate unique filename to avoid collisions
      const timestamp = Date.now();
      const uniqueId = uuidv4().slice(0, 8);
      const ext = path.extname(file.originalname);
      const baseName = path.basename(file.originalname, ext);
      
      // Format: originalname_timestamp_uniqueid.ext
      const uniqueFilename = `${baseName}_${timestamp}_${uniqueId}${ext}`;
      const filePath = path.join(sharedPath, uniqueFilename);

      // Write file to shared volume
      await fs.writeFile(filePath, file.buffer);

      logger.info(`File saved to shared volume: ${filePath}`);

      return {
        success: true,
        savedPath: filePath,
        filename: uniqueFilename
      };

    } catch (error: any) {
      logger.error('Error saving file to shared volume:', error);
      
      return {
        success: false,
        error: normalizeError(error),
      };
    }
  }
}

export default new FileValidationService();