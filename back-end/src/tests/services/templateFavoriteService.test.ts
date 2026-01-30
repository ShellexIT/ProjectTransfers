// tests/services/templateFavoriteService.test.ts
import { describe, it, expect, vi, beforeEach, Mock } from 'vitest';
import { TemplateFavoriteService, TemplateFavorite } from '../../services/templateFavoriteService';
import { DocumentRepository } from '../../repositories/documentRepository';

// Mock the DocumentRepository
vi.mock('../../repositories/documentRepository');

describe('TemplateFavoriteService', () => {
  let service: TemplateFavoriteService;
  let mockDocumentRepository: {
    addTemplateFavorite: Mock;
    removeTemplateFavorite: Mock;
    getUserTemplateFavorites: Mock;
    isTemplateFavorite: Mock;
    getTemplateFavoriteCount: Mock;
    getTemplateFavoriteStatus: Mock;
  };

  const mockUserId = 1;
  const mockTemplateName = 'test-template.docx';
  const mockTemplatePath = 'templates/invoices/test-template.docx';

  const mockFavorite: TemplateFavorite = {
    id: 1,
    userId: mockUserId,
    templateName: mockTemplateName,
    templatePath: mockTemplatePath,
    createdAt: new Date('2024-01-01'),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockDocumentRepository = {
      addTemplateFavorite: vi.fn(),
      removeTemplateFavorite: vi.fn(),
      getUserTemplateFavorites: vi.fn(),
      isTemplateFavorite: vi.fn(),
      getTemplateFavoriteCount: vi.fn(),
      getTemplateFavoriteStatus: vi.fn(),
    };

    service = new TemplateFavoriteService(
      mockDocumentRepository as unknown as DocumentRepository
    );
  });

  describe('addFavorite', () => {
    it('should add a template to favorites successfully', async () => {
      mockDocumentRepository.addTemplateFavorite.mockResolvedValue(mockFavorite);

      const result = await service.addFavorite(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );

      expect(mockDocumentRepository.addTemplateFavorite).toHaveBeenCalledWith(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );
      expect(result).toEqual(mockFavorite);
    });

    it('should throw error when template is already in favorites', async () => {
      mockDocumentRepository.addTemplateFavorite.mockRejectedValue(
        new Error('Template already in favorites')
      );

      await expect(
        service.addFavorite(mockUserId, mockTemplateName, mockTemplatePath)
      ).rejects.toThrow('Template already in favorites');
    });

    it('should throw wrapped error for other repository errors', async () => {
      mockDocumentRepository.addTemplateFavorite.mockRejectedValue(
        new Error('Database connection failed')
      );

      await expect(
        service.addFavorite(mockUserId, mockTemplateName, mockTemplatePath)
      ).rejects.toThrow('Failed to add favorite: Database connection failed');
    });
  });

  describe('removeFavorite', () => {
    it('should remove a template from favorites successfully', async () => {
      mockDocumentRepository.removeTemplateFavorite.mockResolvedValue(true);

      const result = await service.removeFavorite(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );

      expect(mockDocumentRepository.removeTemplateFavorite).toHaveBeenCalledWith(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );
      expect(result).toEqual({ success: true });
    });

    it('should throw error when favorite is not found', async () => {
      mockDocumentRepository.removeTemplateFavorite.mockResolvedValue(false);

      await expect(
        service.removeFavorite(mockUserId, mockTemplateName, mockTemplatePath)
      ).rejects.toThrow('Failed to remove favorite: Favorite not found');
    });

    it('should throw wrapped error for repository errors', async () => {
      mockDocumentRepository.removeTemplateFavorite.mockRejectedValue(
        new Error('Database error')
      );

      await expect(
        service.removeFavorite(mockUserId, mockTemplateName, mockTemplatePath)
      ).rejects.toThrow('Failed to remove favorite: Database error');
    });
  });

  describe('getUserFavorites', () => {
    it('should return all user favorites', async () => {
      const mockFavorites: TemplateFavorite[] = [
        mockFavorite,
        {
          id: 2,
          userId: mockUserId,
          templateName: 'another-template.docx',
          templatePath: 'templates/quotes/another-template.docx',
          createdAt: new Date('2024-01-02'),
        },
      ];

      mockDocumentRepository.getUserTemplateFavorites.mockResolvedValue(mockFavorites);

      const result = await service.getUserFavorites(mockUserId);

      expect(mockDocumentRepository.getUserTemplateFavorites).toHaveBeenCalledWith(
        mockUserId
      );
      expect(result).toEqual(mockFavorites);
      expect(result).toHaveLength(2);
    });

    it('should return empty array when user has no favorites', async () => {
      mockDocumentRepository.getUserTemplateFavorites.mockResolvedValue([]);

      const result = await service.getUserFavorites(mockUserId);

      expect(result).toEqual([]);
    });
  });

  describe('isFavorite', () => {
    it('should return true when template is favorited', async () => {
      mockDocumentRepository.isTemplateFavorite.mockResolvedValue(true);

      const result = await service.isFavorite(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );

      expect(mockDocumentRepository.isTemplateFavorite).toHaveBeenCalledWith(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );
      expect(result).toBe(true);
    });

    it('should return false when template is not favorited', async () => {
      mockDocumentRepository.isTemplateFavorite.mockResolvedValue(false);

      const result = await service.isFavorite(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );

      expect(result).toBe(false);
    });
  });

  describe('toggleFavorite', () => {
    it('should add favorite and return isFavorite: true when not currently favorited', async () => {
      mockDocumentRepository.isTemplateFavorite.mockResolvedValue(false);
      mockDocumentRepository.addTemplateFavorite.mockResolvedValue(mockFavorite);

      const result = await service.toggleFavorite(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );

      expect(mockDocumentRepository.isTemplateFavorite).toHaveBeenCalledWith(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );
      expect(mockDocumentRepository.addTemplateFavorite).toHaveBeenCalledWith(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );
      expect(mockDocumentRepository.removeTemplateFavorite).not.toHaveBeenCalled();
      expect(result).toEqual({ isFavorite: true });
    });

    it('should remove favorite and return isFavorite: false when currently favorited', async () => {
      mockDocumentRepository.isTemplateFavorite.mockResolvedValue(true);
      mockDocumentRepository.removeTemplateFavorite.mockResolvedValue(true);

      const result = await service.toggleFavorite(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );

      expect(mockDocumentRepository.isTemplateFavorite).toHaveBeenCalledWith(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );
      expect(mockDocumentRepository.removeTemplateFavorite).toHaveBeenCalledWith(
        mockUserId,
        mockTemplateName,
        mockTemplatePath
      );
      expect(mockDocumentRepository.addTemplateFavorite).not.toHaveBeenCalled();
      expect(result).toEqual({ isFavorite: false });
    });

    it('should propagate error when add fails during toggle', async () => {
      mockDocumentRepository.isTemplateFavorite.mockResolvedValue(false);
      mockDocumentRepository.addTemplateFavorite.mockRejectedValue(
        new Error('Database error')
      );

      await expect(
        service.toggleFavorite(mockUserId, mockTemplateName, mockTemplatePath)
      ).rejects.toThrow('Failed to add favorite: Database error');
    });

    it('should propagate error when remove fails during toggle', async () => {
      mockDocumentRepository.isTemplateFavorite.mockResolvedValue(true);
      mockDocumentRepository.removeTemplateFavorite.mockResolvedValue(false);

      await expect(
        service.toggleFavorite(mockUserId, mockTemplateName, mockTemplatePath)
      ).rejects.toThrow('Failed to remove favorite: Favorite not found');
    });
  });

  describe('getFavoriteCount', () => {
    it('should return the count of user favorites', async () => {
      mockDocumentRepository.getTemplateFavoriteCount.mockResolvedValue(5);

      const result = await service.getFavoriteCount(mockUserId);

      expect(mockDocumentRepository.getTemplateFavoriteCount).toHaveBeenCalledWith(
        mockUserId
      );
      expect(result).toBe(5);
    });

    it('should return 0 when user has no favorites', async () => {
      mockDocumentRepository.getTemplateFavoriteCount.mockResolvedValue(0);

      const result = await service.getFavoriteCount(mockUserId);

      expect(result).toBe(0);
    });
  });

  describe('getFavoriteStatus', () => {
    it('should return favorite status for multiple templates', async () => {
      const templates = [
        { name: 'template1.docx', path: 'templates/template1.docx' },
        { name: 'template2.docx', path: 'templates/template2.docx' },
        { name: 'template3.docx', path: 'templates/template3.docx' },
      ];

      const mockStatus: Record<string, boolean> = {
        'templates/template1.docx': true,
        'templates/template2.docx': false,
        'templates/template3.docx': true,
      };

      mockDocumentRepository.getTemplateFavoriteStatus.mockResolvedValue(mockStatus);

      const result = await service.getFavoriteStatus(mockUserId, templates);

      expect(mockDocumentRepository.getTemplateFavoriteStatus).toHaveBeenCalledWith(
        mockUserId,
        templates
      );
      expect(result).toEqual(mockStatus);
    });

    it('should return empty object for empty template list', async () => {
      mockDocumentRepository.getTemplateFavoriteStatus.mockResolvedValue({});

      const result = await service.getFavoriteStatus(mockUserId, []);

      expect(result).toEqual({});
    });

    it('should handle templates with special characters in path', async () => {
      const templates = [
        { name: 'template-été.docx', path: 'templates/français/template-été.docx' },
      ];

      const mockStatus: Record<string, boolean> = {
        'templates/français/template-été.docx': true,
      };

      mockDocumentRepository.getTemplateFavoriteStatus.mockResolvedValue(mockStatus);

      const result = await service.getFavoriteStatus(mockUserId, templates);

      expect(result).toEqual(mockStatus);
    });
  });
});