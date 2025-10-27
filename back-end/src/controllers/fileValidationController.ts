import { Request, Response } from 'express';
import fileValidationService from '../services/fileValidationService';

export class FileValidationController {
  async validateAndProcess(req: Request, res: Response) {
    try {
      // Check if file exists in request
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded'
        });
      }

      const { originalname, mimetype } = req.file;

      // Validate file type
      const validationResult = fileValidationService.validateFileType(
        originalname,
        mimetype
      );

      if (!validationResult.isValid) {
        return res.status(400).json({
          success: false,
          message: validationResult.message
        });
      }

      return res.status(200).json({
        success: true,
        message: 'File validated successfully',
        data: {
          filename: originalname,
          fileType: validationResult.fileExtension
        }
      });

    } catch (error) {
      console.error('File validation error:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal server error during file validation'
      });
    }
  }
}

export default new FileValidationController();