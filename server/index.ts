import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { initializeDatabase } from './db';
// import { startScheduler } from './scheduler'; // 자동 실행 일시 중단
import newsRouter from './routes/news';
import enrichmentRouter from './routes/enrichment';
import reportsRouter from './routes/reports';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '.env.local') });

const app = express();
app.use(express.json());

// API routes
app.use('/api/news', newsRouter);
app.use('/api/enrich', enrichmentRouter);
app.use('/api/reports', reportsRouter);

// In production, serve frontend static files
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', 'dist')));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'));
  });
}

// Initialize database and scheduler
initializeDatabase();
// startScheduler(); // 자동 실행 일시 중단

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`[Server] Running on port ${PORT}`);
});
