
export interface Draft {
    id: number;
    userId: number;
    formData: any;
    lastModified: string;
}

export interface CreateDraftPayload {
    formData: any;
}

export interface UpdateDraftPayload {
    formData: any;
}

class DraftApiService {
    private baseUrl = '/api/drafts';

    async createDraft(request: CreateDraftPayload): Promise<Draft> {
        console.log("[DraftApiService] createDraft called with:", request);
        try {
            const response = await fetch(this.baseUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(request),
                credentials: 'include',
            });
            console.log("[DraftApiService] createDraft response status:", response.status);

            if (!response.ok) {
                const errorData = await response.json();
                console.error("[DraftApiService] createDraft failed:", errorData);
                throw new Error(errorData.error || errorData.message || 'Failed to create draft');
            }

            const result = await response.json();
            return result.data;
        } catch (error) {
            console.error('Create draft error:', error);
            throw error;
        }
    }

    async getDrafts(): Promise<Draft[]> {
        try {
            const response = await fetch(this.baseUrl, {
                method: 'GET',
                credentials: 'include',
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || errorData.message || 'Failed to get drafts');
            }

            const result = await response.json();
            return result.data || [];
        } catch (error) {
            console.error('Get drafts error:', error);
            return [];
        }
    }

    async getDraft(id: number): Promise<Draft | null> {
        try {
            const response = await fetch(`${this.baseUrl}/${id}`, {
                method: 'GET',
                credentials: 'include',
            });

            if (response.status === 404) return null;

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || errorData.message || 'Failed to get draft');
            }

            const result = await response.json();
            return result.data;
        } catch (error) {
            console.error('Get draft error:', error);
            throw error;
        }
    }

    async updateDraft(id: number, request: Partial<CreateDraftRequest>): Promise<Draft> {
        try {
            const response = await fetch(`${this.baseUrl}/${id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(request),
                credentials: 'include',
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || errorData.message || 'Failed to update draft');
            }

            const result = await response.json();
            return result.data;
        } catch (error) {
            console.error('Update draft error:', error);
            throw error;
        }
    }

    async deleteDraft(id: number): Promise<void> {
        try {
            const response = await fetch(`${this.baseUrl}/${id}`, {
                method: 'DELETE',
                credentials: 'include',
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || errorData.message || 'Failed to delete draft');
            }
        } catch (error) {
            console.error('Delete draft error:', error);
            throw error;
        }
    }
}

export const draftApiService = new DraftApiService();
