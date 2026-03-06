// controllers/systemSettingsController.ts
import { Request, Response } from "express";
import { container } from "../container";

export class SystemSettingsController {

    /**
     * Get all system settings
     * GET /api/admin/settings
     */
    async getAllSettings(req: Request, res: Response): Promise<void> {
        try {
            const settings = await container.systemSettingsService.getAllSettings();
            res.status(200).json({ success: true, settings });
        } catch (error) {
            console.error("Error fetching system settings:", error);
            res.status(500).json({
                error: "Failed to fetch system settings",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    /**
     * Update multiple system settings
     * PUT /api/admin/settings
     * Body: { settings: { [key: string]: any } }
     */
    async updateSettings(req: Request, res: Response): Promise<void> {
        try {
            const { settings } = req.body;
            const adminId = (req as any).userId; // Provided by authMiddleware

            if (!settings || typeof settings !== 'object') {
                res.status(400).json({ error: "Invalid request payload. Expected 'settings' object." });
                return;
            }

            // Transform { KEY: val, ... } to [{ key: KEY, value: val }] for the service
            const updates = Object.entries(settings).map(([key, value]) => ({ key, value }));

            if (updates.length === 0) {
                res.status(200).json({ success: true, message: "No settings to update" });
                return;
            }

            await container.systemSettingsService.updateSettings(updates, adminId);

            res.status(200).json({
                success: true,
                message: "System settings updated successfully"
            });
        } catch (error) {
            console.error("Error updating system settings:", error);
            res.status(500).json({
                error: "Failed to update system settings",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    /**
     * Get audit logs for system settings
     * GET /api/admin/settings/audit?limit=50&offset=0
     */
    async getAuditLogs(req: Request, res: Response): Promise<void> {
        try {
            const limit = Number.parseInt(req.query.limit as string, 10) || 50;
            const offset = Number.parseInt(req.query.offset as string, 10) || 0;

            const logs = await container.systemSettingsService.getAuditLogs(limit, offset);

            res.status(200).json({
                success: true,
                logs,
                pagination: { limit, offset, count: logs.length }
            });
        } catch (error) {
            console.error("Error fetching setting audit logs:", error);
            res.status(500).json({
                error: "Failed to fetch audit logs",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }
}
