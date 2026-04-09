import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { getDb } from './db/index.js';
import { initDemoData } from './db/initDemoData.js';
import projectRoutes from './routes/projects.js';
import aiRoutes from './routes/ai.js';
import fileRoutes from './routes/files.js';
import authRoutes from './routes/auth.js';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3001);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadRoot = path.resolve(__dirname, '..', process.env.UPLOAD_DIR || './uploads');

if (!fs.existsSync(uploadRoot)) {
  fs.mkdirSync(uploadRoot, { recursive: true });
}

app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));
app.use('/uploads', express.static(uploadRoot));

// 可选：单用户演示认证（仅在 DEMO_PASSWORD 配置时启用）
const demoPassword = String(process.env.DEMO_PASSWORD || '').trim();
if (demoPassword) {
  app.use('/api', (req, res, next) => {
    if (req.path === '/health') return next();
    const pwd = String(req.headers['x-demo-password'] || req.query.demoPassword || '').trim();
    if (pwd !== demoPassword) {
      return res.status(401).json({ message: '未授权访问，请提供演示密码' });
    }
    next();
  });
}

// 全链路超时兜底（10分钟）
app.all('*', (req, res, next) => {
  req.setTimeout(600000);
  res.setTimeout(600000);
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    message: 'ok',
    port,
    env: {
      hasApiKey: Boolean(process.env.ARK_API_KEY),
      model: process.env.DOUBAO_MODEL || 'doubao-seed-1.6',
      endpoint: process.env.DOUBAO_ENDPOINT || ''
    }
  });
});

app.use('/api/projects', projectRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/files', fileRoutes);
app.use('/api', authRoutes);

app.use((_req, res) => {
  return res.status(404).json({ message: '接口不存在，请检查 /api 路径' });
});

app.use((err, _req, res, _next) => {
  const status = Number(err?.statusCode) || 400;
  const message = err?.message || '请求处理失败';
  return res.status(status).json({ message });
});

async function bootstrap() {
  try {
    await getDb();
    await initDemoData();
    const server = app.listen(port, () => {
      console.log(`Backend started: http://localhost:${port}`);
    });

    // 大文件上传必须在listen后立即设置，防止ERR_CONNECTION_RESET
    server.timeout = 600000;
    server.keepAliveTimeout = 620000;
    server.headersTimeout = 630000;
    server.maxHeadersCount = 2000;

    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`端口 ${port} 已被占用，请释放后重启后端。`);
        return;
      }
      console.error(`Backend server error: ${error.message}`);
    });
  } catch (error) {
    console.error(`Backend bootstrap failed: ${error.message}`);
  }
}

bootstrap();
