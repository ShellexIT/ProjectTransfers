import { Router } from 'express';
import { clientLogController } from '../controllers/clientLogController';

const router = Router();

// Single client log
router.post('/log', (req, res) => clientLogController.logFromClient(req, res));

// Batch client logs
router.post('/batch', (req, res) => clientLogController.batchLogFromClient(req, res));

export default router;
