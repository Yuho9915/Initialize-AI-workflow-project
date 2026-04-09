import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDb } from './index.js';
import { STAGES } from '../constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadRoot = path.resolve(__dirname, '..', '..', process.env.UPLOAD_DIR || './uploads');

const DEMO_PROJECT = {
  name: 'AI工作流演示项目',
  description: '内置演示项目，支持全环节AI生成与文件管理',
  deadline: '2026-04-25'
};

const DEMO_STAGE_DATA = {
  requirement: {
    status: 'confirmed',
    title: '电商后台管理系统需求说明书.md',
    placeholderName: '示例需求文档.txt',
    fileContent: '该文件为系统自动创建的演示需求附件，占位用于功能演示，不包含任何真实业务数据。',
    finalContent: `# 电商后台管理系统需求说明书

## 一、项目背景
为提升电商业务运营效率，计划建设一套统一的后台管理系统，供运营、客服、商品、仓储及管理人员协同使用。系统需覆盖商品上架、订单处理、用户管理与经营分析等核心场景，帮助团队降低人工沟通成本，提升日常管理效率。

## 二、建设目标
1. 建立统一的后台工作台，集中处理商品、订单、用户与统计数据。
2. 支持关键业务流程线上化，减少手工表格与重复录入。
3. 为后续接入 AI 辅助生成文案、分析异常数据与输出业务建议预留能力。

## 三、核心功能模块
### 1. 用户管理
- 支持用户列表查询、筛选、分页查看。
- 支持查看用户注册信息、历史订单、会员等级、收货地址。
- 支持用户状态维护，如启用、停用、标签管理。
- 支持客服备注与风险用户标记。

### 2. 商品管理
- 支持商品新增、编辑、上下架、删除。
- 支持分类、品牌、SKU、库存、价格配置。
- 支持商品主图、详情图、图文描述维护。
- 支持批量导入导出商品资料。

### 3. 订单管理
- 支持订单检索、详情查看、状态流转。
- 支持待付款、待发货、已发货、售后中等状态管理。
- 支持发货单号录入、退款审核、售后处理记录。
- 支持按时间、渠道、支付方式进行筛选统计。

### 4. 数据统计
- 提供销售额、订单量、客单价、复购率等基础指标。
- 支持按日、周、月查看趋势图。
- 支持商品销量排行、用户增长趋势、转化漏斗分析。
- 支持导出经营数据用于汇报。

## 四、非功能需求
- 系统需支持常见 PC 浏览器访问，页面响应流畅。
- 关键列表查询在常规数据量下响应时间不超过 3 秒。
- 操作日志需可追踪，便于问题排查。
- 不同角色需具备差异化功能权限。
- 系统需支持演示环境与正式环境独立运行。

## 五、角色与权限说明
- 超级管理员：拥有全部模块管理权限。
- 运营人员：负责商品维护、活动配置、数据查看。
- 客服人员：负责用户信息查看、售后与订单沟通记录。
- 仓储人员：负责发货、库存更新与出入库确认。

## 六、原型说明
- 首页提供核心经营指标概览与快捷入口。
- 商品管理页包含筛选区、商品表格与商品编辑抽屉。
- 订单管理页突出订单状态与售后处理入口。
- 数据统计页以卡片指标 + 趋势图表为主。

## 七、验收标准
1. 用户、商品、订单、统计四大模块可正常访问。
2. 各模块支持基础增删改查与筛选。
3. 角色权限生效，未经授权用户不可访问受限功能。
4. 可从项目详情进入 AI 编辑页进行需求内容查看与调整。`
  },
  design: {
    status: 'confirmed',
    title: '电商后台管理系统产品设计文档.md',
    placeholderName: '示例设计稿说明.txt',
    fileContent: '该文件为系统自动创建的演示设计附件，占位用于功能演示，不包含任何真实设计稿。',
    finalContent: `# 电商后台管理系统产品设计文档

## 一、产品架构
系统采用后台工作台模式，整体分为登录鉴权层、业务功能层、数据分析层与系统配置层。

- 登录与权限：负责账号登录、角色校验、菜单授权。
- 业务功能：覆盖用户管理、商品管理、订单管理。
- 数据分析：提供经营看板、趋势分析、导出能力。
- 系统配置：用于字典配置、角色管理、日志追踪。

## 二、页面原型设计
### 1. 登录页
- 展示系统名称、账号密码输入框、登录按钮。
- 支持错误提示与记住账号。

### 2. 首页看板
- 顶部展示销售额、订单量、活跃用户数等核心指标。
- 中部展示趋势图和快捷入口卡片。
- 底部展示待处理事项，如待发货订单、库存预警。

### 3. 商品管理页
- 左侧为商品分类筛选，右侧为商品列表。
- 支持新增商品、编辑商品、批量上下架。
- 商品详情采用抽屉式编辑，减少页面跳转。

### 4. 订单管理页
- 顶部为状态筛选与关键词检索。
- 中间展示订单表格，包含买家、金额、支付状态、物流状态。
- 订单详情弹窗包含商品清单、收货信息、售后记录。

### 5. 用户管理页
- 支持用户标签、会员等级、累计消费等信息展示。
- 支持查看用户订单轨迹与客服备注。

## 三、交互流程
1. 运营人员登录后进入首页看板。
2. 从首页快捷入口进入商品管理，完成商品新增或修改。
3. 客服人员进入订单页查看异常订单并处理售后。
4. 管理人员进入统计页查看经营数据并导出报表。

## 四、权限设计
- 超级管理员：可访问所有页面和操作。
- 运营：可管理商品、查看统计、查看订单。
- 客服：可查看用户、处理订单与售后，不可修改系统设置。
- 仓储：可查看订单与库存，不可访问经营分析。

## 五、接口设计
- 用户模块：用户列表查询、用户详情查询、用户状态更新。
- 商品模块：商品列表、商品详情、商品新增、商品编辑、商品上下架。
- 订单模块：订单列表、订单详情、发货处理、退款审核。
- 统计模块：销售概览、趋势图、商品排行、用户增长。

## 六、设计结论
当前产品设计已完成信息架构、关键页面原型与角色权限定义，可直接作为前后端实施依据。`
  },
  development: {
    status: 'confirmed',
    title: '电商后台管理系统前端技术方案.md',
    placeholderName: '示例前端技术文档.txt',
    fileContent: '该文件为系统自动创建的演示前端附件，占位用于功能演示，不包含任何真实前端项目代码。',
    finalContent: `# 电商后台管理系统前端技术方案

## 一、技术选型
- Vue 3：负责组件化开发与响应式状态管理。
- Vite：提供快速启动、热更新与构建能力。
- Element Plus：用于后台管理系统组件库。
- Axios：负责接口请求封装。

## 二、页面架构
- 首页看板：展示经营指标、快捷入口与待办事项。
- 商品管理：列表页 + 编辑抽屉组合，提高操作效率。
- 订单管理：表格筛选、详情弹窗、状态处理面板。
- 用户管理：用户信息、标签、订单轨迹与备注展示。
- AI 编辑页：支持生成、编辑、确认同步的双栏布局。

## 三、组件设计
- 卡片组件：统一指标展示风格。
- 表格组件：承载筛选、分页、状态标签与操作按钮。
- 对话框组件：用于预览文件、上传附件、查看详情。
- AI 编辑容器：左侧对话、右侧最终文件，支持持续编辑。

## 四、路由规划
- /：项目列表页
- /projects/:id：项目详情页
- /projects/:id/ai-edit?stage=xxx：对应环节 AI 编辑页

## 五、打包与部署方案
- 本地开发通过 Vite Dev Server 启动。
- 生产构建输出静态资源文件。
- 前端通过代理或反向代理访问后端 API。
- 可配合 Nginx 进行静态资源托管与接口转发。

## 六、实施结论
前端方案已完成页面结构、组件划分、路由规划与部署思路定义，可直接进入页面开发与联调阶段。`
  },
  backend: {
    status: 'confirmed',
    title: '电商后台管理系统后端技术方案.md',
    placeholderName: '示例后端技术文档.txt',
    fileContent: '该文件为系统自动创建的演示后端附件，占位用于功能演示，不包含任何真实后端代码资产。',
    finalContent: `# 电商后台管理系统后端技术方案

## 一、技术选型
- Node.js：作为服务运行环境。
- Express：负责路由组织与接口处理。
- SQLite：用于轻量级数据持久化。
- Multer：负责文件上传处理。

## 二、系统架构
- API 层：提供项目、AI、文件等接口。
- 服务层：封装 AI 生成、文件预览等能力。
- 数据层：通过 SQLite 存储项目、任务与附件信息。
- 静态资源层：提供上传文件访问与下载能力。

## 三、数据库设计
- projects：存储项目基础信息。
- workflow_tasks：按环节保存 AI 原始内容、最终文件与状态。
- project_products：保存附件元数据与预览信息。

## 四、接口文档
- 项目接口：创建项目、查询列表、读取详情、删除项目。
- AI 接口：需求、设计、前端、后端、测试、运营环节生成与确认。
- 文件接口：上传、预览、下载、删除、压缩包提取。

## 五、安全设计
- 基础请求体大小限制，避免异常大请求。
- 可选演示密码保护 API 访问。
- 静态文件目录隔离，避免不同项目附件混用。
- 错误响应统一输出，降低信息泄露风险。

## 六、进程守护方案
- 开发环境通过 nodemon 自动重启。
- 生产环境可使用 PM2 管理进程生命周期。
- 配合日志输出与健康检查接口判断服务状态。

## 七、实施结论
后端方案已覆盖服务结构、数据模型、接口范围、安全策略与进程守护方式，可直接进入编码与联调阶段。`
  },
  testing: {
    status: 'confirmed',
    title: '电商后台管理系统测试用例.md',
    placeholderName: '示例测试用例.txt',
    fileContent: '该文件为系统自动创建的演示测试附件，占位用于功能演示，不包含任何真实测试记录。',
    finalContent: `# 电商后台管理系统测试用例

## 一、测试范围
本次测试覆盖用户管理、商品管理、订单管理、数据统计、文件上传与 AI 编辑确认流程。

## 二、功能测试用例
### 1. 登录模块
- 输入正确账号密码，验证可成功登录。
- 输入错误密码，验证出现错误提示。
- 未输入必填项，验证前端提示生效。

### 2. 商品管理
- 新增商品后，列表可正常显示。
- 编辑商品价格、库存后，详情同步更新。
- 下架商品后，前台不可见状态正确。

### 3. 订单管理
- 按订单状态筛选，结果正确。
- 订单详情中可查看商品、金额、收货信息。
- 发货后订单状态流转正确。

### 4. 用户管理
- 用户列表支持分页与关键词查询。
- 用户标签编辑后可保存并回显。

### 5. AI 编辑流程
- 可进入各环节 AI 页面查看最终文件。
- 最终文件可编辑并执行确认同步。
- 环节内容加载正确，详情页与编辑页数据一致。

## 三、接口测试用例
- 项目列表接口返回结构完整。
- 项目详情接口返回项目、阶段、附件信息。
- 文件上传接口支持正常文件与异常文件校验。
- AI 生成接口在超时或异常时返回可读错误信息。

## 四、性能测试计划
- 核心列表接口在常规数据量下响应时间小于 3 秒。
- 文件上传 50MB 内场景需稳定完成。
- 前端首页首次加载时间控制在可接受范围。

## 五、Bug 管理方案
- 按严重程度分为阻断、严重、一般、建议四级。
- 阻断问题需立即修复并回归验证。
- 每日汇总缺陷状态，跟踪关闭率与遗留风险。`
  },
  operations: {
    status: 'confirmed',
    title: '电商后台管理系统运营方案.md',
    placeholderName: '示例运营方案.txt',
    fileContent: '该文件为系统自动创建的演示运营附件，占位用于功能演示，不包含任何真实运营数据。',
    finalContent: `# 电商后台管理系统运营方案

## 一、上线计划
1. 完成需求、设计、前端、后端与测试验收后进入上线准备。
2. 上线前完成账号开通、菜单授权与基础数据初始化。
3. 选择低峰时段进行系统切换，并安排技术与业务人员值守。

## 二、用户培训
- 面向运营人员开展商品管理与活动配置培训。
- 面向客服人员开展订单处理与售后流程培训。
- 面向管理层培训经营数据看板使用方法。
- 提供标准操作手册与常见问题说明。

## 三、数据监控
- 持续关注登录成功率、接口响应时间、异常日志数量。
- 监控日订单量、支付转化率、退款率、库存预警数量。
- 对关键异常设置告警规则，确保问题可及时定位。

## 四、迭代规划
- 第一阶段：优先保障商品、订单、用户核心流程稳定。
- 第二阶段：接入更多自动化报表与智能分析能力。
- 第三阶段：结合业务反馈优化审批流与权限策略。

## 五、运营指标
- 系统日活跃后台用户数
- 商品维护及时率
- 订单处理时效
- 售后处理完成率
- 数据报表使用频率

## 六、推广与支持
- 建立问题反馈群，收集一线用户建议。
- 每周整理改进清单，按优先级排入迭代。
- 对重点岗位安排专人支持，保障系统平稳落地。`
  }
};

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function writeDemoAttachment(projectId, fileName, content) {
  const projectDir = path.join(uploadRoot, String(projectId));
  ensureDir(projectDir);

  const storedName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.txt`;
  const absolutePath = path.join(projectDir, storedName);
  fs.writeFileSync(absolutePath, content, 'utf8');

  return {
    storedName,
    relativePath: `${projectId}/${storedName}`,
    size: Buffer.byteLength(content, 'utf8'),
    originalName: fileName,
    previewText: content
  };
}

export async function initDemoData() {
  const db = await getDb();
  const projectCountRow = await db.get('SELECT COUNT(*) AS count FROM projects');

  if (Number(projectCountRow?.count || 0) > 0) {
    return;
  }

  ensureDir(uploadRoot);
  await db.exec('BEGIN');

  try {
    const result = await db.run(
      `INSERT INTO projects (name, description, deadline, selected_stages)
       VALUES (?, ?, ?, ?)`,
      [DEMO_PROJECT.name, DEMO_PROJECT.description, DEMO_PROJECT.deadline, STAGES.join(',')]
    );

    for (const stage of STAGES) {
      const stageData = DEMO_STAGE_DATA[stage];
      await db.run(
        `INSERT INTO workflow_tasks (project_id, stage, ai_raw_content, final_content, status)
         VALUES (?, ?, ?, ?, ?)`,
        [result.lastID, stage, stageData.finalContent, stageData.finalContent, stageData.status]
      );

      const attachment = writeDemoAttachment(result.lastID, stageData.placeholderName, stageData.fileContent);
      await db.run(
        `INSERT INTO project_products
        (project_id, stage, product_name, original_name, stored_name, mime_type, size, relative_path, preview_type, preview_text)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          result.lastID,
          stage,
          stageData.title,
          attachment.originalName,
          attachment.storedName,
          'text/plain',
          attachment.size,
          attachment.relativePath,
          'text',
          attachment.previewText
        ]
      );
    }

    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }
}
