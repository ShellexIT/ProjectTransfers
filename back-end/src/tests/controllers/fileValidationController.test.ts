import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Buffer } from 'buffer';
import { Request, Response } from 'express';
import type { MulterFile } from '../../types/express-multer';
import fileValidationController from '../../controllers/fileValidationController';
import fileValidationService from '../../services/fileValidationService';

// Mock the service
vi.mock('../../services/fileValidationService');

describe('FileValidationController', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let statusMock: any;
  let jsonMock: any;

  beforeEach(() => {
    // Setup mock response
    jsonMock = vi.fn();
    statusMock = vi.fn().mockReturnValue({ json: jsonMock });
    
    mockResponse = {
      status: statusMock,
      json: jsonMock
    };

    // Setup basic mock request
    mockRequest = {
      file: undefined as MulterFile | undefined,
      body: {}
    };

    // Clear all mocks
    vi.clearAllMocks();
    
    // Mock console methods to avoid cluttering test output
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('validateAndProcess - No file uploaded', () => {
    it('should return 400 when no file is uploaded', async () => {
      mockRequest.file = undefined;

      await fileValidationController.validateAndProcess(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith({
        success: false,
        message: 'No file uploaded'
      });
      expect(console.warn).toHaveBeenCalledWith('No file uploaded in request');
    });
  });

  describe('validateAndProcess - File validation failures', () => {
  const mockFile: MulterFile = {
      fieldname: 'document',
      originalname: 'test.pdf',
      encoding: '7bit',
      mimetype: 'application/pdf',
      buffer: Buffer.from('mock content'),
      size: 1024,
      stream: {} as any,
      destination: '',
      filename: '',
      path: ''
    };

    it('should return 400 when file type is invalid', async () => {
      mockRequest.file = mockFile;

      vi.mocked(fileValidationService.validateFileType).mockReturnValue({
        isValid: false,
        message: 'Invalid file type. Only .doc, .docx files are allowed.',
        fileExtension: '.pdf'
      });

      await fileValidationController.validateAndProcess(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(fileValidationService.validateFileType).toHaveBeenCalledWith(
        'test.pdf',
        'application/pdf'
      );
      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith({
        success: false,
        message: 'Invalid file type. Only .doc, .docx files are allowed.'
      });
      expect(console.warn).toHaveBeenCalledWith(
        'File validation failed: Invalid file type. Only .doc, .docx files are allowed.',
        { filename: 'test.pdf' }
      );
    });

    it('should return 400 when MIME type does not match', async () => {
      mockRequest.file = { ...mockFile, originalname: 'test.docx' };

      vi.mocked(fileValidationService.validateFileType).mockReturnValue({
        isValid: false,
        message: 'File type does not match expected MIME type',
        fileExtension: '.docx'
      });

      await fileValidationController.validateAndProcess(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith({
        success: false,
        message: 'File type does not match expected MIME type'
      });
    });
  });

  describe('validateAndProcess - File save failures', () => {
  const mockDocxFile: MulterFile = {
      fieldname: 'document',
      originalname: 'valid-document.docx',
      encoding: '7bit',
      mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  buffer: Buffer.from('mock docx content'),
      size: 2048,
      stream: {} as any,
      destination: '',
      filename: '',
      path: ''
    };

    it('should return 500 when file save fails', async () => {
      mockRequest.file = mockDocxFile;

      vi.mocked(fileValidationService.validateFileType).mockReturnValue({
        isValid: true,
        message: 'File validation successful',
        fileExtension: '.docx'
      });

      vi.mocked(fileValidationService.saveToSharedVolume).mockResolvedValue({
        success: false,
        error: 'Disk full'
      });

      await fileValidationController.validateAndProcess(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(fileValidationService.validateFileType).toHaveBeenCalled();
      expect(fileValidationService.saveToSharedVolume).toHaveBeenCalledWith(mockDocxFile);
      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        success: false,
        message: 'File validated but failed to save for processing',
        error: 'Disk full'
      });
      expect(console.error).toHaveBeenCalledWith(
        'Failed to save file to shared volume:',
        'Disk full'
      );
    });

    it('should return 500 when save fails with unknown error', async () => {
      mockRequest.file = mockDocxFile;

      vi.mocked(fileValidationService.validateFileType).mockReturnValue({
        isValid: true,
        message: 'File validation successful',
        fileExtension: '.docx'
      });

      vi.mocked(fileValidationService.saveToSharedVolume).mockResolvedValue({
        success: false,
        error: 'Permission denied'
      });

      await fileValidationController.validateAndProcess(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: 'File validated but failed to save for processing'
        })
      );
    });
  });

  describe('validateAndProcess - Successful validation and save', () => {
  const mockDocxFile: MulterFile = {
      fieldname: 'document',
      originalname: 'report.docx',
      encoding: '7bit',
      mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  buffer: Buffer.from('mock docx content'),
      size: 3072,
      stream: {} as any,
      destination: '',
      filename: '',
      path: ''
    };

    it('should return 200 when file is validated and saved successfully', async () => {
      mockRequest.file = mockDocxFile;

      vi.mocked(fileValidationService.validateFileType).mockReturnValue({
        isValid: true,
        message: 'File validation successful',
        fileExtension: '.docx'
      });

      vi.mocked(fileValidationService.saveToSharedVolume).mockResolvedValue({
        success: true,
        savedPath: '/app/shared/documents/report_1234567890_abc123.docx',
        filename: 'report_1234567890_abc123.docx'
      });

      await fileValidationController.validateAndProcess(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(fileValidationService.validateFileType).toHaveBeenCalledWith(
        'report.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      expect(fileValidationService.saveToSharedVolume).toHaveBeenCalledWith(mockDocxFile);
      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith({
        success: true,
        message: 'File validated and queued for processing',
        data: {
          originalFilename: 'report.docx',
          savedFilename: 'report_1234567890_abc123.docx',
          fileType: '.docx',
          status: 'queued'
        }
      });
    });

    it('should handle .doc files successfully', async () => {
      const mockDocFile = {
        ...mockDocxFile,
        originalname: 'legacy-document.doc',
        mimetype: 'application/msword'
      };
      mockRequest.file = mockDocFile;

      vi.mocked(fileValidationService.validateFileType).mockReturnValue({
        isValid: true,
        message: 'File validation successful',
        fileExtension: '.doc'
      });

      vi.mocked(fileValidationService.saveToSharedVolume).mockResolvedValue({
        success: true,
        savedPath: '/app/shared/documents/legacy-document_9876543210_xyz789.doc',
        filename: 'legacy-document_9876543210_xyz789.doc'
      });

      await fileValidationController.validateAndProcess(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith({
        success: true,
        message: 'File validated and queued for processing',
        data: {
          originalFilename: 'legacy-document.doc',
          savedFilename: 'legacy-document_9876543210_xyz789.doc',
          fileType: '.doc',
          status: 'queued'
        }
      });
    });

    it('should log successful validation', async () => {
      mockRequest.file = mockDocxFile;

      vi.mocked(fileValidationService.validateFileType).mockReturnValue({
        isValid: true,
        message: 'File validation successful',
        fileExtension: '.docx'
      });

      vi.mocked(fileValidationService.saveToSharedVolume).mockResolvedValue({
        success: true,
        savedPath: '/app/shared/documents/report_1234567890_abc123.docx',
        filename: 'report_1234567890_abc123.docx'
      });

      await fileValidationController.validateAndProcess(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(console.info).toHaveBeenCalledWith(
        expect.stringContaining('File validated: report.docx')
      );
      expect(console.info).toHaveBeenCalledWith(
        expect.stringContaining('File saved to shared volume: report_1234567890_abc123.docx')
      );
    });
  });

  describe('validateAndProcess - Unexpected errors', () => {
    it('should handle unexpected errors gracefully', async () => {
  const mockFile: MulterFile = {
        fieldname: 'document',
        originalname: 'error-test.docx',
        encoding: '7bit',
        mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  buffer: Buffer.from('content'),
        size: 1024,
        stream: {} as any,
        destination: '',
        filename: '',
        path: ''
      };

      mockRequest.file = mockFile;

      const error = new Error('Unexpected error occurred');
      vi.mocked(fileValidationService.validateFileType).mockImplementation(() => {
        throw error;
      });

      await fileValidationController.validateAndProcess(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        success: false,
        message: 'Internal server error during file validation',
        error: 'Unexpected error occurred'
      });
      expect(console.error).toHaveBeenCalledWith('File validation error:', error);
    });

    it('should handle errors without message property', async () => {
  const mockFile: MulterFile = {
        fieldname: 'document',
        originalname: 'test.docx',
        encoding: '7bit',
        mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  buffer: Buffer.from('content'),
        size: 512,
        stream: {} as any,
        destination: '',
        filename: '',
        path: ''
      };

      mockRequest.file = mockFile;

      vi.mocked(fileValidationService.validateFileType).mockImplementation(() => {
        throw 'String error';
      });

      await fileValidationController.validateAndProcess(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: 'Internal server error during file validation'
        })
      );
    });
  });

  describe('validateAndProcess - File metadata handling', () => {
    it('should extract file size from uploaded file', async () => {
  const largeFile: MulterFile = {
        fieldname: 'document',
        originalname: 'large-file.docx',
        encoding: '7bit',
        mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        buffer: Buffer.alloc(5 * 1024 * 1024), // 5MB
        size: 5 * 1024 * 1024,
        stream: {} as any,
        destination: '',
        filename: '',
        path: ''
      };

      mockRequest.file = largeFile;

      vi.mocked(fileValidationService.validateFileType).mockReturnValue({
        isValid: true,
        message: 'File validation successful',
        fileExtension: '.docx'
      });

      vi.mocked(fileValidationService.saveToSharedVolume).mockResolvedValue({
        success: true,
        savedPath: '/app/shared/documents/large-file_111_aaa.docx',
        filename: 'large-file_111_aaa.docx'
      });

      await fileValidationController.validateAndProcess(
        mockRequest as Request,
        mockResponse as Response
      );

      // Verify the service was called with the correct file object including size
      expect(fileValidationService.saveToSharedVolume).toHaveBeenCalledWith(
        expect.objectContaining({
          size: 5 * 1024 * 1024
        })
      );
    });

    it('should handle files with special characters in filename', async () => {
  const specialFile: MulterFile = {
        fieldname: 'document',
        originalname: 'special-chars_@#$%.docx',
        encoding: '7bit',
        mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        buffer: Buffer.from('content'),
        size: 1024,
        stream: {} as any,
        destination: '',
        filename: '',
        path: ''
      };

      mockRequest.file = specialFile;

      vi.mocked(fileValidationService.validateFileType).mockReturnValue({
        isValid: true,
        message: 'File validation successful',
        fileExtension: '.docx'
      });

      vi.mocked(fileValidationService.saveToSharedVolume).mockResolvedValue({
        success: true,
        savedPath: '/app/shared/documents/special-chars_@#$%_123_xyz.docx',
        filename: 'special-chars_@#$%_123_xyz.docx'
      });

      await fileValidationController.validateAndProcess(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            originalFilename: 'special-chars_@#$%.docx'
          })
        })
      );
    });
  });
});