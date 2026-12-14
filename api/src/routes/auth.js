import express from 'express';

import {
  createSession,
  createToken,
  deleteSession
} from '../controllers/auth.js';

const router = express.Router();

// Clients de l'API : token dans la réponse
router.post('/tokens', createToken);

// Front : token dans un cookie httpOnly
router.post('/session', createSession);
router.delete('/session', deleteSession);

export default router;
