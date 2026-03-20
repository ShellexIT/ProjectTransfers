// routes/adminRoutes.ts
import { Router, Request, Response, NextFunction } from "express";
import { container } from "../container";
import { adminMiddleware } from "../middlewares/adminMiddleware";

const router: Router = Router();

const { adminController } = container;

// Async error handler
const asyncHandler =
    <T = any>(
        fn: (req: Request, res: Response, next?: NextFunction) => Promise<T>
    ) =>
        (req: Request, res: Response, next: NextFunction) => {
            Promise.resolve(fn(req, res, next)).catch(next);
        };

// All routes in this file require admin privileges
// authMiddleware is applied in index.ts, we only need to add adminMiddleware

import { superAdminMiddleware } from "../middlewares/superAdminMiddleware";

// User Management Routes
router.get(
    "/users",
    adminMiddleware,
    asyncHandler(adminController.getAllUsers.bind(adminController))
);

router.patch(
    "/users/:id/role",
    superAdminMiddleware,
    asyncHandler(adminController.updateUserRole.bind(adminController))
);

router.get(
    "/users/role-audit",
    adminMiddleware,
    asyncHandler(adminController.getUserRoleAuditLogs.bind(adminController))
);


// System Statistics
router.get(
    "/stats",
    adminMiddleware,
    asyncHandler(adminController.getSystemStats.bind(adminController))
);

// Document Management Routes
router.get(
    "/documents",
    adminMiddleware,
    asyncHandler(adminController.getAllDocuments.bind(adminController))
);

router.post(
    "/documents/:id/grant-access",
    adminMiddleware,
    asyncHandler(adminController.grantDocumentAccess.bind(adminController))
);

router.post(
    "/documents/:id/revoke-access",
    adminMiddleware,
    asyncHandler(adminController.revokeDocumentAccess.bind(adminController))
);

router.get(
    "/documents/:id/access",
    adminMiddleware,
    asyncHandler(adminController.getDocumentAccessList.bind(adminController))
);

// Download a document (no ownership check)
router.get(
    "/documents/:id/download",
    adminMiddleware,
    asyncHandler(adminController.downloadDocument.bind(adminController))
);

// Delete a document (no ownership check)
router.delete(
    "/documents/:id",
    adminMiddleware,
    asyncHandler(adminController.deleteDocument.bind(adminController))
);

// Archive a document (no ownership check)
router.post(
    "/documents/:id/archive",
    adminMiddleware,
    asyncHandler(adminController.archiveDocument.bind(adminController))
);

// Unarchive a document (no ownership check)
router.post(
    "/documents/:id/unarchive",
    adminMiddleware,
    asyncHandler(adminController.unarchiveDocument.bind(adminController))
);

// System Settings Routes
router.get(
    "/settings",
    adminMiddleware,
    asyncHandler(container.systemSettingsController.getAllSettings.bind(container.systemSettingsController))
);

router.put(
    "/settings",
    adminMiddleware,
    asyncHandler(container.systemSettingsController.updateSettings.bind(container.systemSettingsController))
);

router.get(
    "/settings/audit",
    adminMiddleware,
    asyncHandler(container.systemSettingsController.getAuditLogs.bind(container.systemSettingsController))
);

export default router;
