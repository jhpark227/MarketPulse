import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let db: Database.Database;

export function initializeDatabase() {
  const dbPath = path.join(__dirname, '..', 'data', 'newspulse.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      generated_at TEXT NOT NULL,
      market_summary TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS report_articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      link TEXT NOT NULL,
      pub_date TEXT,
      source TEXT,
      summary TEXT,
      investment_points TEXT,
      FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_reports_generated_at ON reports(generated_at);
    CREATE INDEX IF NOT EXISTS idx_reports_type ON reports(type);
  `);

  console.log('[DB] Initialized at', dbPath);
  return db;
}

export function getDB(): Database.Database {
  if (!db) throw new Error('Database not initialized. Call initializeDatabase() first.');
  return db;
}

export function saveReport(report: {
  type: string;
  generatedAt: string;
  marketSummary: string;
  articles: Array<{
    title: string;
    link: string;
    pubDate: string;
    source: string;
    summary?: string | null;
    investmentPoints?: string[];
  }>;
}): number {
  const d = getDB();
  const insertReport = d.prepare(
    'INSERT INTO reports (type, generated_at, market_summary) VALUES (?, ?, ?)'
  );
  const insertArticle = d.prepare(
    'INSERT INTO report_articles (report_id, title, link, pub_date, source, summary, investment_points) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );

  const transaction = d.transaction(() => {
    const result = insertReport.run(report.type, report.generatedAt, report.marketSummary);
    const reportId = Number(result.lastInsertRowid);

    for (const article of report.articles) {
      insertArticle.run(
        reportId,
        article.title,
        article.link,
        article.pubDate,
        article.source,
        article.summary || null,
        JSON.stringify(article.investmentPoints || [])
      );
    }

    return reportId;
  });

  return transaction() as number;
}

export function getReports(limit = 14, offset = 0) {
  const d = getDB();
  const reports = d.prepare(`
    SELECT r.*, COUNT(ra.id) as article_count
    FROM reports r
    LEFT JOIN report_articles ra ON ra.report_id = r.id
    GROUP BY r.id
    ORDER BY r.generated_at DESC
    LIMIT ? OFFSET ?
  `).all(limit, offset) as any[];

  const total = d.prepare('SELECT COUNT(*) as count FROM reports').get() as any;

  return { reports, total: total.count };
}

export function getReportWithArticles(id: number) {
  const d = getDB();
  const report = d.prepare('SELECT * FROM reports WHERE id = ?').get(id) as any;
  if (!report) return null;

  const articles = d.prepare(
    'SELECT * FROM report_articles WHERE report_id = ? ORDER BY id'
  ).all(id) as any[];

  return {
    ...report,
    articles: articles.map((a: any) => ({
      ...a,
      investment_points: JSON.parse(a.investment_points || '[]'),
    })),
  };
}

export function getLatestReport() {
  const d = getDB();
  const report = d.prepare(
    'SELECT * FROM reports ORDER BY generated_at DESC LIMIT 1'
  ).get() as any;
  if (!report) return null;
  return getReportWithArticles(report.id);
}

export function deleteReport(id: number): boolean {
  const d = getDB();
  d.pragma('foreign_keys = ON');
  const result = d.prepare('DELETE FROM reports WHERE id = ?').run(id);
  return result.changes > 0;
}

export function cleanupOldReports(keepDays = 30) {
  const d = getDB();
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - keepDays);
  const result = d.prepare('DELETE FROM reports WHERE generated_at < ?').run(cutoff.toISOString());
  if (result.changes > 0) {
    console.log(`[DB] Cleaned up ${result.changes} old reports`);
  }
}
