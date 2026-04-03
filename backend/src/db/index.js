import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { open } from 'sqlite';
import sqlite3 from 'sqlite3';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(__dirname, '..', '..', process.env.DB_PATH || './src/db/database.sqlite');

// 单例数据库连接，避免重复打开文件
let db;

function ensureDbDir() {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  // 强制创建主库文件，避免仅出现 -wal/-shm 导致重启后风险
  if (!fs.existsSync(dbPath)) {
    fs.closeSync(fs.openSync(dbPath, 'a'));
  }
}

export async function getDb() {
  if (db) return db;

  ensureDbDir();

  db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  await db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      status TEXT DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS workflow_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      stage TEXT NOT NULL,
      ai_raw_content TEXT DEFAULT '',
      final_content TEXT DEFAULT '',
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(project_id, stage),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      stage TEXT DEFAULT '',
      product_name TEXT DEFAULT '',
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT DEFAULT '',
      size INTEGER DEFAULT 0,
      relative_path TEXT NOT NULL,
      preview_type TEXT DEFAULT 'download',
      preview_text TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );
  `);

  // Migration: add deadline column if not exists
  await db.run(`ALTER TABLE projects ADD COLUMN deadline TEXT DEFAULT ''`).catch(() => {});
  // Migration: add urgency column if not exists
  await db.run(`ALTER TABLE projects ADD COLUMN urgency TEXT DEFAULT ''`).catch(() => {});
  // Migration: add selected_stages column if not exists
  await db.run(`ALTER TABLE projects ADD COLUMN selected_stages TEXT DEFAULT ''`).catch(() => {});

  // 强制WAL checkpoint，确保数据持久化到主库文件
  await db.run('PRAGMA wal_checkpoint(FULL)').catch(() => {});

  // 进程退出时执行checkpoint，防止数据丢失
  const checkpoint = async () => {
    try { await db.run('PRAGMA wal_checkpoint(TRUNCATE)'); } catch {}
    try { await db.close(); } catch {}
  };
  process.once('SIGINT', async () => { await checkpoint(); process.exit(0); });
  process.once('SIGTERM', async () => { await checkpoint(); process.exit(0); });

  return db;
}
