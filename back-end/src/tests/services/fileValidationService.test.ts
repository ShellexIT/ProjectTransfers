import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import fileValidationService from '../../services/fileValidationService';
import type { MulterFile } from '../../types/express-multer';

// Mock fs/promises
vi.mock('fs/promises');

// Mock uuid
vi.mock('uuid', () => ({
  v4: () => 'mocked-uuid-1234-5678'
}));

describe('FileValidationService', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('validateFileType', () => {
    describe('Valid file types', () => {
      it('should validate .docx file with correct extension', () => {
        const result = fileValidationService.validateFileType('document.docx');

        expect(result.isValid).toBe(true);
        expect(result.message).toBe('File validation successful');
        expect(result.fileExtension).toBe('.docx');
      });

      it('should validate .doc file with correct extension', () => {
        const result = fileValidationService.validateFileType('document.doc');

        expect(result.isValid).toBe(true);
        expect(result.message).toBe('File validation successful');
        expect(result.fileExtension).toBe('.doc');
      });

      it('should validate .DOCX file with uppercase extension', () => {
        const result = fileValidationService.validateFileType('DOCUMENT.DOCX');

        expect(result.isValid).toBe(true);
        expect(result.fileExtension).toBe('.docx');
      });

      it('should validate .DOC file with uppercase extension', () => {
        const result = fileValidationService.validateFileType('report.DOC');

        expect(result.isValid).toBe(true);
        expect(result.fileExtension).toBe('.doc');
      });

      it('should validate with correct .docx MIME type', () => {
        const result = fileValidationService.validateFileType(
          'document.docx',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        );

        expect(result.isValid).toBe(true);
        expect(result.message).toBe('File validation successful');
      });

      it('should validate with correct .doc MIME type', () => {
        const result = fileValidationService.validateFileType(
          'document.doc',
          'application/msword'
        );

        expect(result.isValid).toBe(true);
        expect(result.message).toBe('File validation successful');
      });

      it('should validate .csv file', () => {
        const result = fileValidationService.validateFileType('data.csv');

        expect(result.isValid).toBe(true);
        expect(result.fileExtension).toBe('.csv');
      });

      it('should validate .xls file', () => {
        const result = fileValidationService.validateFileType('spreadsheet.xls');

        expect(result.isValid).toBe(true);
        expect(result.fileExtension).toBe('.xls');
      });

      it('should validate .xlsx file', () => {
        const result = fileValidationService.validateFileType('spreadsheet.xlsx');

        expect(result.isValid).toBe(true);
        expect(result.fileExtension).toBe('.xlsx');
      });
    });

    describe('Invalid file types', () => {
      it('should reject .pdf file', () => {
        const result = fileValidationService.validateFileType('document.pdf');

        expect(result.isValid).toBe(false);
        expect(result.message).toBe('Invalid file type. Only .doc, .docx, .csv, .xls, .xlsx files are allowed.');
        expect(result.fileExtension).toBe('.pdf');
      });

      it('should reject .txt file', () => {
        const result = fileValidationService.validateFileType('document.txt');

        expect(result.isValid).toBe(false);
        expect(result.message).toBe('Invalid file type. Only .doc, .docx, .csv, .xls, .xlsx files are allowed.');
        expect(result.fileExtension).toBe('.txt');
      });


      it('should reject file with no extension', () => {
        const result = fileValidationService.validateFileType('noextension');

        expect(result.isValid).toBe(false);
        expect(result.message).toBe('Invalid file type. Only .doc, .docx, .csv, .xls, .xlsx files are allowed.');
        expect(result.fileExtension).toBe('');
      });

      it('should reject .docx file with incorrect MIME type', () => {
        const result = fileValidationService.validateFileType(
          'document.docx',
          'application/pdf'
        );

        expect(result.isValid).toBe(false);
        expect(result.message).toBe('File type does not match expected MIME type');
        expect(result.fileExtension).toBe('.docx');
      });

      it('should reject .doc file with incorrect MIME type', () => {
        const result = fileValidationService.validateFileType(
          'document.doc',
          'text/plain'
        );

        expect(result.isValid).toBe(false);
        expect(result.message).toBe('File type does not match expected MIME type');
      });
    });

    describe('Edge cases', () => {
      it('should handle filename with multiple dots', () => {
        const result = fileValidationService.validateFileType('my.file.name.docx');

        expect(result.isValid).toBe(true);
        expect(result.fileExtension).toBe('.docx');
      });

      it('should handle filename with path', () => {
        const result = fileValidationService.validateFileType('folder/subfolder/document.docx');

        expect(result.isValid).toBe(true);
        expect(result.fileExtension).toBe('.docx');
      });

      it('should handle mixed case extension', () => {
        const result = fileValidationService.validateFileType('document.DoCx');

        expect(result.isValid).toBe(true);
        expect(result.fileExtension).toBe('.docx');
      });
    });
  });

  describe('saveToSharedVolume', () => {
  const mockFile: MulterFile = {
      fieldname: 'document',
      originalname: 'test-document.docx',
      encoding: '7bit',
      mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: Buffer.from('mock file content'),
      size: 1024,
      stream: {} as any,
      destination: '',
      filename: '',
      path: ''
    };

    beforeEach(() => {
      // Mock Date.now() for consistent timestamps
      vi.spyOn(Date, 'now').mockReturnValue(1234567890);
    });

    describe('Successful saves', () => {
      it('should save file to shared volume successfully', async () => {
        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        vi.mocked(fs.writeFile).mockResolvedValue(undefined);

        const result = await fileValidationService.saveToSharedVolume(mockFile);

        expect(result.success).toBe(true);
        expect(result.filename).toBe('test-document_1234567890_mocked-u.docx');
        expect(result.savedPath).toContain('test-document_1234567890_mocked-u.docx');
      });

      it('should create directory if it does not exist', async () => {
        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        vi.mocked(fs.writeFile).mockResolvedValue(undefined);

        await fileValidationService.saveToSharedVolume(mockFile);

        expect(fs.mkdir).toHaveBeenCalledWith(
          expect.any(String),
          { recursive: true }
        );
      });

      it('should write file with correct buffer content', async () => {
        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        vi.mocked(fs.writeFile).mockResolvedValue(undefined);

        await fileValidationService.saveToSharedVolume(mockFile);

        expect(fs.writeFile).toHaveBeenCalledWith(
          expect.stringContaining('test-document_1234567890'),
          mockFile.buffer
        );
      });

      it('should generate unique filename with timestamp and UUID', async () => {
        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        vi.mocked(fs.writeFile).mockResolvedValue(undefined);

        const result = await fileValidationService.saveToSharedVolume(mockFile);

        expect(result.filename).toMatch(/test-document_\d+_[a-z0-9-]+\.docx/);
      });

      it('should preserve original file extension', async () => {
        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        vi.mocked(fs.writeFile).mockResolvedValue(undefined);

        const docFile = { ...mockFile, originalname: 'report.doc' };
        const result = await fileValidationService.saveToSharedVolume(docFile);

        expect(result.filename).toMatch(/\.doc$/);
      });

      it('should handle filenames with multiple dots', async () => {
        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        vi.mocked(fs.writeFile).mockResolvedValue(undefined);

        const complexFile = { ...mockFile, originalname: 'my.complex.file.name.docx' };
        const result = await fileValidationService.saveToSharedVolume(complexFile);

        expect(result.success).toBe(true);
        expect(result.filename).toMatch(/my\.complex\.file\.name_\d+_[a-z0-9-]+\.docx/);
      });
    });

    describe('Error handling', () => {
      it('should handle mkdir error', async () => {
        const error = new Error('Permission denied');
        vi.mocked(fs.mkdir).mockRejectedValue(error);

        const result = await fileValidationService.saveToSharedVolume(mockFile);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Permission denied');
      });

      it('should handle writeFile error', async () => {
        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        const error = new Error('Disk full');
        vi.mocked(fs.writeFile).mockRejectedValue(error);

        const result = await fileValidationService.saveToSharedVolume(mockFile);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Disk full');
      });

      it('should handle unknown error', async () => {
        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        vi.mocked(fs.writeFile).mockRejectedValue('Unknown error');

        const result = await fileValidationService.saveToSharedVolume(mockFile);

        expect(result.success).toBe(false);
        expect(result.error).toBeDefined();
      });
    });

    describe('Path handling', () => {
      it('should use environment variable for shared path if set', async () => {
        const originalEnv = process.env.SHARED_DOCUMENTS_PATH;
        process.env.SHARED_DOCUMENTS_PATH = '/custom/path';

        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        vi.mocked(fs.writeFile).mockResolvedValue(undefined);

        const result = await fileValidationService.saveToSharedVolume(mockFile);

        expect(path.normalize(result.savedPath!)).toContain(path.normalize('/custom/path'));

        // Restore original env
        process.env.SHARED_DOCUMENTS_PATH = originalEnv;
      });

      it('should use default path if environment variable not set', async () => {
        const originalEnv = process.env.SHARED_DOCUMENTS_PATH;
        delete process.env.SHARED_DOCUMENTS_PATH;

        vi.mocked(fs.mkdir).mockResolvedValue(undefined);
        vi.mocked(fs.writeFile).mockResolvedValue(undefined);

        const result = await fileValidationService.saveToSharedVolume(mockFile);

        expect(path.normalize(result.savedPath!)).toContain(path.normalize('/app/shared/documents'));

        // Restore original env
        process.env.SHARED_DOCUMENTS_PATH = originalEnv;
      });
    });
  });
});