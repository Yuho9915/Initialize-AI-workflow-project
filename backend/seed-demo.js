/**
 * 演示数据预置脚本
 * 运行: node seed-demo.js
 */
import { getDb } from './src/db/index.js';

const DEMO_NAME = '智能客服系统 · 演示项目';

const stages = [
  {
    stage: 'requirement',
    content: `# 需求分析文档\n\n## 用户故事\n- 用户希望7x24小时获得即时解答\n- 管理员希望自定义知识库\n- 运营人员希望查看满意度数据\n\n## 功能需求\n1. 智能多轮对话\n2. 知识库文档上传（PDF/Word/Excel）\n3. 会话历史管理\n4. 人工转接\n5. 满意度评分\n\n## 非功能需求\n- 首字延迟 ≤ 2s\n- 并发 ≥ 500\n- 可用性 99.9%`,
    status: 'confirmed'
  },
  {
    stage: 'design',
    content: `# 设计方案\n\n## 系统架构\n用户端 → API Gateway → 对话服务 / 知识库服务\n                              ↓\n                         LLM接口 + 向量数据库\n\n## 界面设计\n- 主色 #1677FF，圆角12px\n- 对话主界面：左侧历史，右侧对话区\n- AI回答流式输出（打字机效果）\n- Markdown语法渲染\n\n## 交互流程\n用户输入 → 检索知识库 → 拼接Prompt → LLM生成 → 流式返回`,
    status: 'confirmed'
  },
  {
    stage: 'development',
    content: `# 研发方案\n\n## 技术选型\n| 层级 | 技术 |\n|------|------|\n| 前端 | Vue 3 + TypeScript |\n| 后端 | Node.js + Fastify |\n| LLM | 豆包 Doubao-seed-1.6 |\n| 向量库 | Milvus |\n| 数据库 | PostgreSQL |\n\n## 核心接口\nPOST /api/chat/send → SSE流式返回\nPOST /api/knowledge/upload → 文档向量化\nGET /api/chat/history/:id → 历史记录\n\n## 排期\nWeek 1-2: 基础框架\nWeek 3-4: 核心功能\nWeek 5-6: 测试上线`,
    status: 'confirmed'
  },
  {
    stage: 'testing',
    content: `# 测试方案\n\n## 测试策略\n1. 单元测试（Vitest，覆盖率≥80%）\n2. 接口测试（Postman/Newman）\n3. E2E测试（Playwright）\n4. 性能测试（k6，500并发）\n\n## 核心用例\n| ID | 场景 | 预期 |\n|----|------|------|\n| TC-001 | 普通问答 | 2s内首字 |\n| TC-002 | 多轮上下文 | 正确理解前文 |\n| TC-003 | 图片附件 | AI描述图片 |\n| TC-004 | 知识库命中 | 引用原文回答 |\n\n## 验收标准\n- P0用例100%通过\n- P99响应 ≤ 3s\n- AI准确率 ≥ 85%`,
    status: 'confirmed'
  },
  {
    stage: 'operations',
    content: `# 运营方案\n\n## 上线计划\n1. Week 1: 内部灰度（100人）\n2. Week 2: VIP客户10%流量\n3. Week 3: 全量上线\n\n## 核心监控指标\n| 指标 | 告警阈值 |\n|------|----------|\n| 响应P99 | > 5s |\n| 错误率 | > 1% |\n| 满意度 | < 4.0 |\n\n## 6个月目标\n- 日活用户 2000\n- AI解决率 80%\n- 用户满意度 4.5/5\n- 人工转接率降至 20%`,
    status: 'confirmed'
  }
];

async function seed() {
  const db = await getDb();

  // 检查是否已有演示数据
  const existing = await db.get('SELECT id FROM projects WHERE name = ?', [DEMO_NAME]);
  if (existing) {
    console.log('演示数据已存在，跳过 (projectId=' + existing.id + ')');
    process.exit(0);
  }

  const result = await db.run(
    `INSERT INTO projects (name, description, urgency, selected_stages)
     VALUES (?, ?, ?, ?)`,
    [
      DEMO_NAME,
      '基于大语言模型的智能客服系统，支持知识库RAG检索、多轮对话、满意度评分。',
      'important',
      'requirement,design,development,testing,operations'
    ]
  );
  const projectId = result.lastID;
  console.log('创建演示项目 id=' + projectId);

  for (const s of stages) {
    await db.run(
      `INSERT INTO workflow_tasks (project_id, stage, ai_raw_content, final_content, status)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(project_id, stage) DO UPDATE SET
         ai_raw_content = excluded.ai_raw_content,
         final_content = excluded.final_content,
         status = excluded.status`,
      [projectId, s.stage, s.content, s.content, s.status]
    );
    console.log('  插入阶段:', s.stage);
  }

  console.log('\n演示数据预置完成！访问项目列表即可看到演示项目。');
  process.exit(0);
}

seed().catch(err => {
  console.error('seed失败:', err);
  process.exit(1);
});
