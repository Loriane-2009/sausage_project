import express from 'express';

const router = express.Router();

// Page d'accueil API -> où trouver la documentation
router.get('/', function (req, res) {
  res.send({ name: 'Sausage API', docs: '/api-docs' });
});

export default router;
