import express from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { getDb } from '../db/index.js';
import { detectPreviewType, readTextPreview } from '../services/fileService.js';
import { extractZipContentById } from '../utils/fileReader.js';

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadRoot = path.resolve(__dirname, '..', '..', process.env.UPLOAD_DIR || './uploads');

if (!fs.existsSync(uploadRoot)) {
  fs.mkdirSync(uploadRoot, { recursive: true });
}

function sendError(res, error, fallback = '请求失败') {
  const status = Number(error?.statusCode) || 400;
  const message = error?.message || fallback;
  return res.status(status).json({ message });
}

function ensureProjectDir(projectId) {
  const dir = path.join(uploadRoot, String(projectId));
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    // 先存临时目录，body解析完后在路由处理器里移动
    const tmpDir = path.join(uploadRoot, '_tmp');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    cb(null, tmpDir);
  },
  filename: (_req, file, cb) => {
    const timestamp = Date.now();
    // 修复multer latin1编码问题，还原中文文件名
    const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    file.originalname = originalName;
    // 磁盘存储名只保留安全字符，原始名保存到数据库
    const ext = path.extname(originalName) || '';
    const safeName = `${timestamp}${ext}`;
    cb(null, safeName);
  }
});

const upload = multer({ storage, limits: { fileSize: 200 * 1024 * 1024 } }); // 200MB max

router.post('/upload', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ message: '文件过大，最大支持200MB' });
      }
      return res.status(400).json({ message: err.message || '文件上传失败' });
    }
    next();
  });
}, async (req, res) => {
  try {
    const projectId = req.body?.projectId || req.query?.projectId;
    const stage = req.body?.stage || req.query?.stage || '';

    if (!projectId) {
      return res.status(400).json({ message: '缺少 projectId' });
    }
    if (!req.file) {
      return res.status(400).json({ message: '未接收到文件' });
    }

    const db = await getDb();
    const project = await db.get('SELECT id FROM projects WHERE id = ?', [projectId]);
    if (!project) return res.status(404).json({ message: '项目不存在' });

    // 将文件从临时目录移动到项目目录
    const projectDir = ensureProjectDir(projectId);
    const destPath = path.join(projectDir, req.file.filename);
    if (req.file.path !== destPath) {
      fs.renameSync(req.file.path, destPath);
      req.file.path = destPath;
    }

    const relativePath = path.join(String(projectId), req.file.filename).replace(/\\/g, '/');
    const absolutePath = req.file.path;

    const previewType = detectPreviewType(absolutePath, req.file.originalname, req.file.mimetype);
    const previewText = previewType === 'text' ? readTextPreview(absolutePath) : '';

    const result = await db.run(
      `INSERT INTO project_products
      (project_id, stage, product_name, original_name, stored_name, mime_type, size, relative_path, preview_type, preview_text)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        projectId,
        stage,
        req.file.originalname,
        req.file.originalname,
        req.file.filename,
        req.file.mimetype || '',
        req.file.size || 0,
        relativePath,
        previewType,
        previewText
      ]
    );

    const inserted = await db.get('SELECT * FROM project_products WHERE id = ?', [result.lastID]);
    return res.json(inserted);
  } catch (error) {
    return sendError(res, error, '上传文件失败');
  }
});

router.get('/:id/download', async (req, res) => {
  try {
    const db = await getDb();
    const file = await db.get('SELECT * FROM project_products WHERE id = ?', [req.params.id]);
    if (!file) return res.status(404).json({ message: '文件不存在' });

    const absolutePath = path.join(uploadRoot, file.relative_path);
    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ message: '文件已丢失' });
    }

    return res.download(absolutePath, file.original_name);
  } catch (error) {
    return sendError(res, error, '下载文件失败');
  }
});

router.get('/:id/preview', async (req, res) => {
  try {
    const db = await getDb();
    const file = await db.get('SELECT * FROM project_products WHERE id = ?', [req.params.id]);
    if (!file) return res.status(404).json({ message: '文件不存在' });

    const absolutePath = path.join(uploadRoot, file.relative_path);
    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ message: '文件已丢失' });
    }

    if (file.preview_type === 'image') {
      return res.sendFile(absolutePath);
    }

    if (file.preview_type === 'text') {
      return res.json({ previewType: 'text', previewText: file.preview_text });
    }

    return res.json({ previewType: 'download', message: '该文件类型不支持在线预览，请下载查看。' });
  } catch (error) {
    return sendError(res, error, '预览文件失败');
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const db = await getDb();
    const file = await db.get('SELECT * FROM project_products WHERE id = ?', [req.params.id]);
    if (!file) return res.status(404).json({ message: '文件不存在' });
    const absolutePath = path.join(uploadRoot, file.relative_path);
    if (fs.existsSync(absolutePath)) {
      fs.unlinkSync(absolutePath);
    }
    await db.run('DELETE FROM project_products WHERE id = ?', [req.params.id]);
    return res.json({ message: '删除成功' });
  } catch (error) {
    return sendError(res, error, '删除文件失败');
  }
});

router.get('/:id/extract', async (req, res) => {
  try {
    const fileId = Number(req.params.id);
    console.log(`[extract] 开始提取 fileId=${fileId}`);
    const result = await extractZipContentById(fileId);
    console.log(`[extract] 提取结果:`, result ? `fileName=${result.fileName}, contentLen=${result.content?.length}` : 'null');
    if (!result) return res.status(404).json({ message: '文件不存在或无法解析' });
    // 即使内容为空也返回200，让前端知道提取了但没有可读文本
    return res.json({ fileName: result.fileName, content: result.content || '' });
  } catch (error) {
    console.error('[extract] 提取失败:', error);
    return sendError(res, error, '压缩包内容提取失败');
  }
});

export default router;
