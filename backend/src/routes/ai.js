import express from 'express';
import { getDb } from '../db/index.js';
import { generateStageContent } from '../services/aiService.js';

const router = express.Router();

const STAGE_BY_PATH = {
  require: 'requirement',
  design: 'design',
  dev: 'development',
  test: 'testing',
  operate: 'operations'
};

function sendError(res, error, fallback = '请求失败') {
  const status = Number(error?.statusCode) || 400;
  const message = error?.message || fallback;
  return res.status(status).json({ message });
}

async function generateByStage(req, res, stage) {
  try {
    const { projectId, extraPrompt = '' } = req.body;
    if (!projectId) {
      return res.status(400).json({ message: '参数不合法：缺少 projectId' });
    }

    const db = await getDb();
    const project = await db.get('SELECT * FROM projects WHERE id = ?', [projectId]);
    if (!project) {
      return res.status(404).json({ message: '项目不存在' });
    }

    const aiRawContent = await generateStageContent({
      projectName: project.name,
      projectDescription: project.description,
      stage,
      extraPrompt
    });

    // 需求环节：二次生成时直接更新用户最终版；其他环节保持原逻辑
    const generatedFinalContent = stage === 'requirement' ? aiRawContent : '';

    await db.run(
      `INSERT INTO workflow_tasks (project_id, stage, ai_raw_content, final_content, status)
       VALUES (?, ?, ?, ?, 'generated')
       ON CONFLICT(project_id, stage)
       DO UPDATE SET
         ai_raw_content = excluded.ai_raw_content,
         final_content = CASE
           WHEN excluded.stage = 'requirement' THEN excluded.ai_raw_content
           ELSE workflow_tasks.final_content
         END,
         status = 'generated',
         updated_at = CURRENT_TIMESTAMP`,
      [projectId, stage, aiRawContent, generatedFinalContent]
    );

    const stageRow = await db.get(
      'SELECT stage, ai_raw_content, final_content, status, updated_at FROM workflow_tasks WHERE project_id = ? AND stage = ?',
      [projectId, stage]
    );

    return res.json(stageRow);
  } catch (error) {
    if (error?.statusCode === 504 || String(error?.message || '').includes('超时')) {
      return res.status(504).json({ message: 'AI请求超时，请稍后重试' });
    }
    error.statusCode = error.statusCode || 502;
    return sendError(res, error, 'AI 生成失败');
  }
}

router.post('/require', async (req, res) => generateByStage(req, res, STAGE_BY_PATH.require));
router.post('/design', async (req, res) => generateByStage(req, res, STAGE_BY_PATH.design));
router.post('/dev', async (req, res) => generateByStage(req, res, STAGE_BY_PATH.dev));
router.post('/test', async (req, res) => generateByStage(req, res, STAGE_BY_PATH.test));
router.post('/operate', async (req, res) => generateByStage(req, res, STAGE_BY_PATH.operate));

router.post('/confirm', async (req, res) => {
  try {
    const { projectId, stage, finalContent = '' } = req.body;

    if (!projectId || !Object.values(STAGE_BY_PATH).includes(stage)) {
      return res.status(400).json({ message: '参数不合法' });
    }

    const db = await getDb();
    const existing = await db.get(
      'SELECT * FROM workflow_tasks WHERE project_id = ? AND stage = ?',
      [projectId, stage]
    );

    if (!existing) {
      return res.status(404).json({ message: '阶段记录不存在，请先生成' });
    }

    await db.run(
      `UPDATE workflow_tasks
       SET final_content = ?, status = 'confirmed', updated_at = CURRENT_TIMESTAMP
       WHERE project_id = ? AND stage = ?`,
      [finalContent, projectId, stage]
    );

    const stageRow = await db.get(
      'SELECT stage, ai_raw_content, final_content, status, updated_at FROM workflow_tasks WHERE project_id = ? AND stage = ?',
      [projectId, stage]
    );

    return res.json(stageRow);
  } catch (error) {
    return sendError(res, error, '确认阶段内容失败');
  }
});

export default router;
