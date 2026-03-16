import { Router } from 'express';

const router = Router();

// GET /api/news/search — proxy to Google News RSS
router.get('/search', async (req, res) => {
  const query = req.query.q as string;
  const hl = (req.query.hl as string) || 'en-US';
  const gl = (req.query.gl as string) || 'US';
  const ceid = (req.query.ceid as string) || 'US:en';

  if (!query) {
    res.status(400).json({ error: 'Missing query parameter "q"' });
    return;
  }

  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}&gl=${gl}&ceid=${ceid}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      res.status(response.status).json({ error: `RSS fetch failed: ${response.status}` });
      return;
    }

    const xml = await response.text();
    res.set('Content-Type', 'application/xml');
    res.send(xml);
  } catch (error) {
    console.error('[News Route] RSS fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch RSS feed' });
  }
});

export default router;
