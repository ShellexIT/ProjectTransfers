import path from 'path';

interface ValidationResult {
  isValid: boolean;
  message: string;
  fileExtension?: string;
}

export class FileValidationService {
  private allowedExtensions = ['.doc', '.docx'];

  /**
   * Validates if the uploaded file is a Word document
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

    // Additional MIME type validation for extra security
    const allowedMimeTypes = [
      'application/msword', // .doc
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' // .docx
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
}

export default new FileValidationService();