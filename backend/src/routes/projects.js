import express from 'express';
import { getDb } from '../db/index.js';
import { STAGES } from '../constants.js';

const router = express.Router();

function sendError(res, error, fallback = '请求失败') {
  const status = Number(error?.statusCode) || 400;
  const message = error?.message || fallback;
  return res.status(status).json({ message });
}

async function ensureTaskRows(projectId) {
  const db = await getDb();
  for (const stage of STAGES) {
    await db.run(
      `INSERT OR IGNORE INTO workflow_tasks (project_id, stage, ai_raw_content, final_content, status)
       VALUES (?, ?, '', '', 'pending')`,
      [projectId, stage]
    );
  }
}

router.post('/', async (req, res) => {
  try {
    const { name, description = '', deadline = '', urgency = '', selected_stages = '' } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ message: '项目名称不能为空' });
    }

    const db = await getDb();
    const result = await db.run(
      'INSERT INTO projects (name, description, deadline, urgency, selected_stages) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), description.trim(), deadline, urgency, selected_stages]
    );

    await ensureTaskRows(result.lastID);
    const project = await db.get('SELECT * FROM projects WHERE id = ?', [result.lastID]);
    return res.json(project);
  } catch (error) {
    return sendError(res, error, '创建项目失败');
  }
});

router.get('/', async (_req, res) => {
  try {
    const db = await getDb();
    const rows = await db.all('SELECT * FROM projects ORDER BY id DESC');
    return res.json(rows);
  } catch (error) {
    return sendError(res, error, '读取项目列表失败');
  }
});

router.get('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const project = await db.get('SELECT * FROM projects WHERE id = ?', [req.params.id]);
    if (!project) {
      return res.status(404).json({ message: '项目不存在' });
    }

    await ensureTaskRows(project.id);

    const stages = await db.all(
      'SELECT stage, ai_raw_content, final_content, status, updated_at FROM workflow_tasks WHERE project_id = ? ORDER BY id ASC',
      [project.id]
    );

    const files = await db.all(
      'SELECT * FROM project_products WHERE project_id = ? ORDER BY id DESC',
      [project.id]
    );

    return res.json({ project, stages, files });
  } catch (error) {
    return sendError(res, error, '读取项目详情失败');
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const project = await db.get('SELECT id FROM projects WHERE id = ?', [req.params.id]);
    if (!project) return res.status(404).json({ message: '项目不存在' });
    await db.run('DELETE FROM workflow_tasks WHERE project_id = ?', [req.params.id]);
    await db.run('DELETE FROM project_products WHERE project_id = ?', [req.params.id]);
    await db.run('DELETE FROM projects WHERE id = ?', [req.params.id]);
    return res.json({ message: '删除成功' });
  } catch (error) {
    return sendError(res, error, '删除项目失败');
  }
});

export default router;
