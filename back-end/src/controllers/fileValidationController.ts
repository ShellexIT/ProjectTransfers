import { Request, Response } from 'express';
import fileValidationService from '../services/fileValidationService';
import logger from '../config/logger.config';
import { container } from '../container';

export class FileValidationController {
  async validateAndProcess(req: Request, res: Response) {
    try {
      // Check if file exists
      if (!req.file) {
        logger.warn('No file uploaded in request');
        return res.status(400).json({
          success: false,
          message: 'No file uploaded'
        });
      }

      const { originalname, mimetype, size } = req.file;

      // Step 1: Validate file type
      const validationResult = fileValidationService.validateFileType(
        originalname,
        mimetype
      );

      if (!validationResult.isValid) {
        logger.warn(`File validation failed: ${validationResult.message}`, {
          filename: originalname
        });

        return res.status(400).json({
          success: false,
          message: validationResult.message
        });
      }

      // Check MAX_UPLOAD_SIZE_MB limit (0 = unlimited)
      const maxSizeSetting = await container.systemSettingsService.getSetting('MAX_UPLOAD_SIZE_MB');
      const maxSizeMb = Number(maxSizeSetting);
      if (maxSizeMb > 0) {
        const fileSizeMb = size / (1024 * 1024);
        if (fileSizeMb > maxSizeMb) {
          logger.warn(`File too large: ${fileSizeMb.toFixed(2)} MB, limit is ${maxSizeMb} MB`);
          return res.status(413).json({
            success: false,
            errorCode: 'FILE_TOO_LARGE',
            message: `File size (${fileSizeMb.toFixed(1)} MB) exceeds the maximum allowed upload size of ${maxSizeMb} MB.`
          });
        }
      }

      logger.info(`✓ File validated: ${originalname}`);

      // Step 2: Save to shared volume for Python container
      const saveResult = await fileValidationService.saveToSharedVolume(req.file);

      if (!saveResult.success) {
        logger.error('Failed to save file to shared volume:', saveResult.error);

        return res.status(500).json({
          success: false,
          message: 'File validated but failed to save for processing',
          error: saveResult.error
        });
      }

      logger.info(`✓ File saved to shared volume: ${saveResult.filename}`);

      return res.status(200).json({
        success: true,
        message: 'File validated and queued for processing',
        data: {
          originalFilename: originalname,
          savedFilename: saveResult.filename,
          fileType: validationResult.fileExtension,
          status: 'queued'
        }
      });

    } catch (error: any) {
      logger.error('File validation error:', error);

      return res.status(500).json({
        success: false,
        message: 'Internal server error during file validation',
        error: error.message
      });
    }
  }
}

export default new FileValidationController();