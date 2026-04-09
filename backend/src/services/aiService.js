import axios from 'axios';
import dotenv from 'dotenv';
import { STAGE_LABELS } from '../constants.js';
import { readAttachmentContent } from '../utils/fileReader.js';

dotenv.config();

const apiKey = process.env.ARK_API_KEY || '';
const apiUrl = process.env.ARK_API_URL || 'https://ark.cn-beijing.volces.com/api/v3/chat/completions';
const endpoint = process.env.DOUBAO_ENDPOINT || 'ep-20260121115833-nw6t4';
const model = process.env.DOUBAO_MODEL || 'doubao-seed-1.6';

const aiClient = axios.create({
  baseURL: apiUrl,
  timeout: 600000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${apiKey}`,
    'X-Endpoint': endpoint
  }
});

const OUTPUT_RULE_SUFFIX = `【⚠️ 输出格式铁律·绝对禁止项】
🚫 严禁输出任何冗余结尾内容：禁止出现 --- 分隔线、（完）、EOF、End Of File、文档结束、输出完成、谢谢使用、Final、All Done、完毕、Thank You、版本号、日期、版权声明、检查通过、落款等所有非核心内容
🚫 严禁重复输出结束标识，严禁追加任何装饰性符号、注释、话术
🚫 仅输出核心业务内容/代码/文案正文，内容输出完毕立即终止，不追加任何额外文字
🚫 输出内容保持纯净、无多余字符、无无关后缀、无任何装饰性内容
【✅ 唯一输出规则】
只返回用户需要的核心结果，无任何多余后缀、无分隔线、无结束话术、无落款、无版本信息`;

function appendOutputRule(prompt) {
  const base = String(prompt || '').trim();
  if (!base) return OUTPUT_RULE_SUFFIX;
  if (base.includes('【⚠️ 输出格式铁律·绝对禁止项】')) return base;
  return `${base}\n\n${OUTPUT_RULE_SUFFIX}`;
}

export async function generateStageContent({ projectName, projectDescription, stage, extraPrompt }) {
  if (!apiKey) {
    throw new Error('ARK_API_KEY 未配置');
  }

  const stageLabel = STAGE_LABELS[stage] || stage;

  const stageSystemPrompts = {
    requirement: `你是专业的产品需求分析师。你的任务是生成「需求」阶段文档，包含：用户故事、功能需求列表、非功能需求、边界条件。
严格禁止输出任何技术实现、代码、架构设计、UI设计、测试用例、运营方案等内容。
输出使用中文，结构清晰，包含小标题和要点。`,
    design: `你是专业的UI/UX设计师和系统架构师。你的任务是生成「设计」阶段文档，包含：界面设计方案、交互流程、信息架构、视觉规范、系统架构设计。
严格禁止输出任何具体代码实现、测试用例、运营方案等内容。不要重复需求内容，直接输出设计方案。
输出使用中文，结构清晰，包含小标题和要点。`,
    development: `你是专业的软件工程师。你的任务是生成「研发」阶段文档，包含：技术选型、模块划分、接口设计、数据库设计、关键实现方案、开发排期。
严格禁止输出测试用例、运营方案等内容。不要重复需求和设计内容，直接输出研发方案。
输出使用中文，结构清晰，包含小标题和要点。`,
    testing: `你是专业的QA测试工程师。你的任务是生成「测试」阶段文档，包含：测试策略、测试用例、测试环境、缺陷管理、验收标准。
严格禁止输出代码实现、运营方案等内容。
输出使用中文，结构清晰，包含小标题和要点。`,
    operations: `你是专业的运营专家。你的任务是生成「运营」阶段文档，包含：上线计划、监控方案、用户运营策略、数据指标、迭代计划。
严格禁止输出代码、测试用例等技术内容。
输出使用中文，结构清晰，包含小标题和要点。`
  };

  const systemPrompt = appendOutputRule(
    stageSystemPrompts[stage] || `你是专业的项目协同助手，请基于输入内容，生成高质量的${stageLabel}阶段文档。输出使用中文，结构清晰，包含小标题和要点。`
  );

  // 解析 extraPrompt 中携带的上环节附件 fileId，读取真实内容注入 prompt
  let attachmentSection = '';
  try {
    const fileIdMatches = String(extraPrompt || '').matchAll(/上环节附件[^：]*：([^\n]+)\n?[\s\S]*?fileId[=:]\s*(\d+)/g);
    const foundIds = new Set();
    // 方式1：从结构化标注提取 fileId
    for (const m of fileIdMatches) {
      if (m[2]) foundIds.add(Number(m[2]));
    }
    // 方式2：直接扫描 extraPrompt 里的 contextItems JSON 格式 fileId 字段
    const jsonIdMatches = String(extraPrompt || '').matchAll(/"fileId"\s*:\s*(\d+)/g);
    for (const m of jsonIdMatches) {
      if (m[1]) foundIds.add(Number(m[1]));
    }
    // 方式3：扫描对话框上传附件格式 fileId=xxx（纯数字，非结构化）
    const inlineIdMatches = String(extraPrompt || '').matchAll(/\bfileId=(\d+)/g);
    for (const m of inlineIdMatches) {
      if (m[1]) foundIds.add(Number(m[1]));
    }
    if (foundIds.size > 0) {
      const parts = [];
      const imageResults = [];
      for (const fid of foundIds) {
        const result = await readAttachmentContent(fid);
        if (result) {
          if (result.isImage) {
            imageResults.push(result);
            console.log(`[aiService] 图片附件已收集: ${result.fileName}`);
          } else {
            parts.push(`文件名：${result.fileName}\n内容：\n${result.content}`);
            console.log(`[aiService] 附件内容已注入prompt: ${result.fileName}`);
          }
        }
      }
      if (parts.length > 0) {
        attachmentSection = `\n\n【上环节附件内容】\n${parts.join('\n\n---\n')}`;
      }

      if (imageResults.length > 0) {
        const cleanExtraPrompt = String(extraPrompt || '')
          .split('\n')
          .filter((line) => !line.match(/fileId[=:]/i))
          .join('\n')
          .trim();
        const textContent = appendOutputRule(`【当前任务】：生成「${stageLabel}」阶段文档，请严格聚焦本阶段内容。\n\n项目名称：${projectName}\n项目描述：${projectDescription || '暂无'}\n\n【上环节产物与要求】\n${cleanExtraPrompt || '无'}${attachmentSection}\n\n请综合以上文字内容和下方图片附件，生成可直接落地执行的${stageLabel}阶段内容。`);
        const userMessageContent = [
          { type: 'text', text: textContent },
          ...imageResults.map((img) => ({
            type: 'image_url',
            image_url: { url: img.content, detail: 'high' }
          }))
        ];

        const candidateModels = [endpoint, model];
        let lastError = null;
        for (const modelName of candidateModels) {
          try {
            const payload = {
              model: modelName,
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userMessageContent }
              ]
            };
            const response = await aiClient.post('', payload);
            const content = response.data?.choices?.[0]?.message?.content;
            if (content) return content;
            lastError = new Error('AI 返回内容为空');
          } catch (error) {
            lastError = error;
            if (error.code === 'ECONNABORTED' || String(error.message || '').includes('timeout')) {
              const timeoutError = new Error('AI请求超时，请稍后重试');
              timeoutError.statusCode = 504;
              throw timeoutError;
            }
          }
        }
        const detail = lastError?.response?.data?.error?.message || lastError?.response?.data?.message || lastError?.message || '未知错误';
        const aiError = new Error(`AI 调用失败：${detail}`);
        aiError.statusCode = 502;
        throw aiError;
      }
    }
  } catch (err) {
    console.warn('[aiService] 附件内容读取异常:', err.message);
  }

  const cleanExtraForText = String(extraPrompt || '')
    .split('\n')
    .filter((line) => !line.match(/fileId[=:]/i))
    .join('\n')
    .trim();
  const userPrompt = appendOutputRule(`【当前任务】：生成「${stageLabel}」阶段文档，请严格聚焦本阶段内容。\n\n项目名称：${projectName}\n项目描述：${projectDescription || '暂无'}\n\n【上环节产物与附加要求】\n${cleanExtraForText || '无'}${attachmentSection}\n\n请生成可直接落地执行的${stageLabel}阶段内容。`);

  const candidateModels = [endpoint, model];
  let lastError = null;

  for (const modelName of candidateModels) {
    try {
      const payload = {
        model: modelName,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      };

      const response = await aiClient.post('', payload);
      const content = response.data?.choices?.[0]?.message?.content;

      if (content) {
        return content;
      }

      lastError = new Error('AI 返回内容为空');
    } catch (error) {
      lastError = error;

      if (error.code === 'ECONNABORTED' || String(error.message || '').includes('timeout')) {
        const timeoutError = new Error('AI请求超时，请稍后重试');
        timeoutError.statusCode = 504;
        throw timeoutError;
      }
    }
  }

  const detail =
    lastError?.response?.data?.error?.message ||
    lastError?.response?.data?.message ||
    lastError?.message ||
    '未知错误';

  const aiError = new Error(`AI 调用失败：${detail}`);
  aiError.statusCode = 502;
  throw aiError;
}
