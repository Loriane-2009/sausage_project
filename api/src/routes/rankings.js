import express from 'express';

import { listRankings } from '../controllers/rankings.js';
import { authenticate } from '../middlewares/authenticate.js';

const router = express.Router();

router.get('/', authenticate, listRankings);

export default router;
