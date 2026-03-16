import { Router } from 'express';
import { getReports, getReportWithArticles, getLatestReport, deleteReport } from '../db';
import { runAutoReport } from '../scheduler';

const router = Router();

// GET /api/reports — list recent reports
router.get('/', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit as string) || 14, 50);
  const offset = parseInt(req.query.offset as string) || 0;

  try {
    const { reports, total } = getReports(limit, offset);
    res.json({ reports, total, limit, offset });
  } catch (error) {
    console.error('[Reports Route] List error:', error);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

// GET /api/reports/latest — get the most recent report with articles
router.get('/latest', (_req, res) => {
  try {
    const report = getLatestReport();
    if (!report) {
      res.json(null);
      return;
    }
    res.json(report);
  } catch (error) {
    console.error('[Reports Route] Latest error:', error);
    res.status(500).json({ error: 'Failed to fetch latest report' });
  }
});

// GET /api/reports/:id — get a specific report with articles
router.get('/:id', (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: 'Invalid report ID' });
    return;
  }

  try {
    const report = getReportWithArticles(id);
    if (!report) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }
    res.json(report);
  } catch (error) {
    console.error('[Reports Route] Get error:', error);
    res.status(500).json({ error: 'Failed to fetch report' });
  }
});

// DELETE /api/reports/:id — delete a report
router.delete('/:id', (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: 'Invalid report ID' });
    return;
  }

  try {
    const deleted = deleteReport(id);
    if (!deleted) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }
    res.json({ message: 'Report deleted' });
  } catch (error) {
    console.error('[Reports Route] Delete error:', error);
    res.status(500).json({ error: 'Failed to delete report' });
  }
});

// POST /api/reports/generate — manually trigger report generation
router.post('/generate', async (req, res) => {
  const type = (req.body?.type as string) || 'pre-market';
  if (type !== 'pre-market' && type !== 'post-market') {
    res.status(400).json({ error: 'Type must be "pre-market" or "post-market"' });
    return;
  }

  const articleCount = Math.min(Math.max(parseInt(req.body?.articleCount) || 10, 3), 20);

  try {
    // Run in background, respond immediately
    res.json({ message: `${type} report generation started`, articleCount });
    await runAutoReport(type, articleCount);
  } catch (error) {
    console.error('[Reports Route] Generate error:', error);
  }
});

export default router;
