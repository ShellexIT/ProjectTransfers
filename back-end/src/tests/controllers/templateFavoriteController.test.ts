// tests/controllers/templateFavoriteController.test.ts
import { describe, it, expect, vi, beforeEach, Mock } from 'vitest';
import { Request, Response } from 'express';
import { TemplateFavoriteController } from '../../controllers/templateFavoriteController';
import { container } from '../../container';

// Mock the container
vi.mock('../../container', () => ({
  container: {
    templateFavoriteService: {
      addFavorite: vi.fn(),
      removeFavorite: vi.fn(),
      toggleFavorite: vi.fn(),
      getUserFavorites: vi.fn(),
      getFavoriteCount: vi.fn(),
      getFavoriteStatus: vi.fn(),
    },
  },
}));

describe('TemplateFavoriteController', () => {
  let controller: TemplateFavoriteController;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockJson: Mock;
  let mockStatus: Mock;

  const mockUserId = 1;
  const mockTemplateName = 'test-template.docx';
  const mockTemplatePath = 'templates/invoices/test-template.docx';

  const mockFavorite = {
    id: 1,
    userId: mockUserId,
    templateName: mockTemplateName,
    templatePath: mockTemplatePath,
    createdAt: new Date('2024-01-01'),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockJson = vi.fn().mockReturnThis();
    mockStatus = vi.fn().mockReturnValue({ json: mockJson });

    mockResponse = {
      status: mockStatus,
      json: mockJson,
    };

    mockRequest = {
      body: {},
    };

    controller = new TemplateFavoriteController();
  });

  describe('addFavorite', () => {
    it('should add a favorite successfully and return 201', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templateName: mockTemplateName,
          templatePath: mockTemplatePath,
        },
      } as any;

      (container.templateFavoriteService.addFavorite as Mock).mockResolvedValue(mockFavorite);

      await controller.addFavorite(mockRequest as Request, mockResponse as Response);

      expect(container.templateFavoriteService.addFavorite).toHaveBeenCalledWith(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );
      expect(mockStatus).toHaveBeenCalledWith(201);
      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        message: 'Template added to favorites',
        data: mockFavorite,
      });
    });

    it('should return 401 when userId is missing', async () => {
      mockRequest = {
        body: {
          templateName: mockTemplateName,
          templatePath: mockTemplatePath,
        },
      } as any;

      await controller.addFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Unauthorized',
      });
      expect(container.templateFavoriteService.addFavorite).not.toHaveBeenCalled();
    });

    it('should return 400 when templateName is missing', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templatePath: mockTemplatePath,
        },
      } as any;

      await controller.addFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Missing required fields: templateName and templatePath',
      });
    });

    it('should return 400 when templatePath is missing', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templateName: mockTemplateName,
        },
      } as any;

      await controller.addFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Missing required fields: templateName and templatePath',
      });
    });

    it('should return 409 when template is already in favorites', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templateName: mockTemplateName,
          templatePath: mockTemplatePath,
        },
      } as any;

      (container.templateFavoriteService.addFavorite as Mock).mockRejectedValue(
        new Error('Template already in favorites')
      );

      await controller.addFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(409);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Template already in favorites',
      });
    });

    it('should return 500 on unexpected error', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templateName: mockTemplateName,
          templatePath: mockTemplatePath,
        },
      } as any;

      (container.templateFavoriteService.addFavorite as Mock).mockRejectedValue(
        new Error('Database connection failed')
      );

      await controller.addFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Failed to add favorite',
        error: 'Database connection failed',
      });
    });
  });

  describe('removeFavorite', () => {
    it('should remove a favorite successfully and return 200', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templateName: mockTemplateName,
          templatePath: mockTemplatePath,
        },
      } as any;

      (container.templateFavoriteService.removeFavorite as Mock).mockResolvedValue({
        success: true,
      });

      await controller.removeFavorite(mockRequest as Request, mockResponse as Response);

      expect(container.templateFavoriteService.removeFavorite).toHaveBeenCalledWith(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );
      expect(mockStatus).toHaveBeenCalledWith(200);
      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        message: 'Template removed from favorites',
      });
    });

    it('should return 401 when userId is missing', async () => {
      mockRequest = {
        body: {
          templateName: mockTemplateName,
          templatePath: mockTemplatePath,
        },
      } as any;

      await controller.removeFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Unauthorized',
      });
    });

    it('should return 400 when required fields are missing', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {},
      } as any;

      await controller.removeFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Missing required fields: templateName and templatePath',
      });
    });

    it('should return 404 when favorite is not found', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templateName: mockTemplateName,
          templatePath: mockTemplatePath,
        },
      } as any;

      (container.templateFavoriteService.removeFavorite as Mock).mockRejectedValue(
        new Error('Failed to remove favorite: Favorite not found')
      );

      await controller.removeFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Favorite not found',
      });
    });

    it('should return 500 on unexpected error', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templateName: mockTemplateName,
          templatePath: mockTemplatePath,
        },
      } as any;

      (container.templateFavoriteService.removeFavorite as Mock).mockRejectedValue(
        new Error('Database error')
      );

      await controller.removeFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Failed to remove favorite',
        error: 'Database error',
      });
    });
  });

  describe('toggleFavorite', () => {
    it('should toggle favorite to true and return 200', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templateName: mockTemplateName,
          templatePath: mockTemplatePath,
        },
      } as any;

      (container.templateFavoriteService.toggleFavorite as Mock).mockResolvedValue({
        isFavorite: true,
      });

      await controller.toggleFavorite(mockRequest as Request, mockResponse as Response);

      expect(container.templateFavoriteService.toggleFavorite).toHaveBeenCalledWith(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );
      expect(mockStatus).toHaveBeenCalledWith(200);
      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        message: 'Template added to favorites',
        data: { isFavorite: true },
      });
    });

    it('should toggle favorite to false and return 200', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templateName: mockTemplateName,
          templatePath: mockTemplatePath,
        },
      } as any;

      (container.templateFavoriteService.toggleFavorite as Mock).mockResolvedValue({
        isFavorite: false,
      });

      await controller.toggleFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(200);
      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        message: 'Template removed from favorites',
        data: { isFavorite: false },
      });
    });

    it('should return 401 when userId is missing', async () => {
      mockRequest = {
        body: {
          templateName: mockTemplateName,
          templatePath: mockTemplatePath,
        },
      } as any;

      await controller.toggleFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Unauthorized',
      });
    });

    it('should return 400 when required fields are missing', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templateName: mockTemplateName,
          // missing templatePath
        },
      } as any;

      await controller.toggleFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Missing required fields: templateName and templatePath',
      });
    });

    it('should return 500 on service error', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templateName: mockTemplateName,
          templatePath: mockTemplatePath,
        },
      } as any;

      (container.templateFavoriteService.toggleFavorite as Mock).mockRejectedValue(
        new Error('Service unavailable')
      );

      await controller.toggleFavorite(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Failed to toggle favorite',
        error: 'Service unavailable',
      });
    });
  });

  describe('getUserFavorites', () => {
    it('should return user favorites successfully', async () => {
      const mockFavorites = [
        mockFavorite,
        {
          id: 2,
          userId: mockUserId,
          templateName: 'another.docx',
          templatePath: 'templates/another.docx',
          createdAt: new Date(),
        },
      ];

      mockRequest = {
        userId: mockUserId,
      } as any;

      (container.templateFavoriteService.getUserFavorites as Mock).mockResolvedValue(
        mockFavorites
      );

      await controller.getUserFavorites(mockRequest as Request, mockResponse as Response);

      expect(container.templateFavoriteService.getUserFavorites).toHaveBeenCalledWith(
        mockUserId
      );
      expect(mockStatus).toHaveBeenCalledWith(200);
      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: mockFavorites,
      });
    });

    it('should return empty array when user has no favorites', async () => {
      mockRequest = {
        userId: mockUserId,
      } as any;

      (container.templateFavoriteService.getUserFavorites as Mock).mockResolvedValue([]);

      await controller.getUserFavorites(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(200);
      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: [],
      });
    });

    it('should return 401 when userId is missing', async () => {
      mockRequest = {} as any;

      await controller.getUserFavorites(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Unauthorized',
      });
    });

    it('should return 500 on service error', async () => {
      mockRequest = {
        userId: mockUserId,
      } as any;

      (container.templateFavoriteService.getUserFavorites as Mock).mockRejectedValue(
        new Error('Database error')
      );

      await controller.getUserFavorites(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Failed to retrieve favorites',
        error: 'Database error',
      });
    });
  });

  describe('getFavoriteCount', () => {
    it('should return favorite count successfully', async () => {
      mockRequest = {
        userId: mockUserId,
      } as any;

      (container.templateFavoriteService.getFavoriteCount as Mock).mockResolvedValue(5);

      await controller.getFavoriteCount(mockRequest as Request, mockResponse as Response);

      expect(container.templateFavoriteService.getFavoriteCount).toHaveBeenCalledWith(
        mockUserId
      );
      expect(mockStatus).toHaveBeenCalledWith(200);
      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: { count: 5 },
      });
    });

    it('should return 0 when user has no favorites', async () => {
      mockRequest = {
        userId: mockUserId,
      } as any;

      (container.templateFavoriteService.getFavoriteCount as Mock).mockResolvedValue(0);

      await controller.getFavoriteCount(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(200);
      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: { count: 0 },
      });
    });

    it('should return 401 when userId is missing', async () => {
      mockRequest = {} as any;

      await controller.getFavoriteCount(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Unauthorized',
      });
    });

    it('should return 500 on service error', async () => {
      mockRequest = {
        userId: mockUserId,
      } as any;

      (container.templateFavoriteService.getFavoriteCount as Mock).mockRejectedValue(
        new Error('Database error')
      );

      await controller.getFavoriteCount(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Failed to retrieve favorite count',
        error: 'Database error',
      });
    });
  });

  describe('getFavoriteStatus', () => {
    const mockTemplates = [
      { name: 'template1.docx', path: 'templates/template1.docx' },
      { name: 'template2.docx', path: 'templates/template2.docx' },
    ];

    it('should return favorite status for templates successfully', async () => {
      const mockStatusMap = {
        'templates/template1.docx': true,
        'templates/template2.docx': false,
      };

      mockRequest = {
        userId: mockUserId,
        body: {
          templates: mockTemplates,
        },
      } as any;

      (container.templateFavoriteService.getFavoriteStatus as Mock).mockResolvedValue(
        mockStatusMap
      );

      await controller.getFavoriteStatus(mockRequest as Request, mockResponse as Response);

      expect(container.templateFavoriteService.getFavoriteStatus).toHaveBeenCalledWith(
        mockUserId,
        mockTemplates
      );
      expect(mockStatus).toHaveBeenCalledWith(200);
      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: { favorites: mockStatusMap },
      });
    });

    it('should return empty object for empty templates array', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templates: [],
        },
      } as any;

      (container.templateFavoriteService.getFavoriteStatus as Mock).mockResolvedValue({});

      await controller.getFavoriteStatus(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(200);
      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: { favorites: {} },
      });
    });

    it('should return 401 when userId is missing', async () => {
      mockRequest = {
        body: {
          templates: mockTemplates,
        },
      } as any;

      await controller.getFavoriteStatus(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Unauthorized',
      });
    });

    it('should return 400 when templates is missing', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {},
      } as any;

      await controller.getFavoriteStatus(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Missing or invalid templates array',
      });
    });

    it('should return 400 when templates is not an array', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templates: 'not-an-array',
        },
      } as any;

      await controller.getFavoriteStatus(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Missing or invalid templates array',
      });
    });

    it('should return 400 when templates is null', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templates: null,
        },
      } as any;

      await controller.getFavoriteStatus(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Missing or invalid templates array',
      });
    });

    it('should return 500 on service error', async () => {
      mockRequest = {
        userId: mockUserId,
        body: {
          templates: mockTemplates,
        },
      } as any;

      (container.templateFavoriteService.getFavoriteStatus as Mock).mockRejectedValue(
        new Error('Database error')
      );

      await controller.getFavoriteStatus(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        message: 'Failed to retrieve favorite status',
        error: 'Database error',
      });
    });
  });
});