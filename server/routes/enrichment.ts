import { Router } from 'express';
import { enrichArticlesServer } from '../services/geminiService.server';

const router = Router();

// POST /api/enrich — enrich articles with Gemini summaries
router.post('/', async (req, res) => {
  const { articles } = req.body;

  if (!articles || !Array.isArray(articles) || articles.length === 0) {
    res.status(400).json({ error: 'Missing or empty "articles" array in request body' });
    return;
  }

  try {
    const enrichments = await enrichArticlesServer(articles);
    res.json({ enrichments });
  } catch (error) {
    console.error('[Enrichment Route] Error:', error);
    res.status(500).json({ error: 'Failed to enrich articles' });
  }
});

export default router;
