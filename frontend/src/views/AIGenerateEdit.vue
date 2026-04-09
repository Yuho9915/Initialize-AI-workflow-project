<template>
  <div class="page ai-page">
    <div class="ai-header">
      <el-page-header @back="goBack" class="ai-back-header" />
      <div class="ai-title-wrap">
        <h2>AI生成与编辑确认</h2>
        <p>{{ stageLabelMap[currentStage] }} · 项目ID：{{ projectId }}</p>
      </div>
    </div>

    <div class="split-layout" ref="splitRef">
      <section class="left-pane" :style="{ width: leftWidth + '%' }">
        <div class="pane-title">AI 对话区</div>
        <div class="chat-list" ref="chatListRef">
          <div v-for="msg in messages" :key="msg.id" :class="['chat-item', msg.role]">
            <div class="chat-msg-col">
              <div class="chat-bubble">
                <template v-if="msg.isAnalyzing">
                  <span class="inline-analyzing-wrap">
                    <span class="analyzing-spinner"></span>
                    <span>分析中</span>
                  </span>
                </template>
                <template v-else>
                  {{ msg.content }}
                </template>
              </div>
              <div v-if="msg.refs && msg.refs.length" class="msg-refs">
                <div v-for="(ref, ri) in msg.refs" :key="ref.id" class="msg-ref-item">
                  <template v-if="ref.isImage">
                    <div class="msg-image-wrap">
                      <img
                        v-show="getMessageImageState(msg, ref) !== 'error'"
                        :src="getMessageImageUrl(msg, ref)"
                        class="ref-thumb msg-ref-thumb"
                        :title="ref.name"
                        crossorigin="anonymous"
                        referrerpolicy="no-referrer"
                        @click="openPreview(getMessageImageUrl(msg, ref))"
                        @load="onMessageImageLoad(msg, ref)"
                        @error="onMessageImageError(msg, ref)"
                      />
                      <div v-if="getMessageImageState(msg, ref) === 'loading'" class="msg-img-loading">
                        <span class="analyzing-spinner"></span>
                        <span>加载中</span>
                      </div>
                      <div v-else-if="getMessageImageState(msg, ref) === 'error'" class="msg-img-error">
                        <span>图片加载失败</span>
                        <button class="msg-img-retry" type="button" @click="retryMessageImage(msg, ref)">重试</button>
                      </div>
                    </div>
                  </template>
                  <template v-else>
                    <el-icon class="ref-file-icon" :title="ref.name"><Document /></el-icon>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="chat-input-wrap">
          <!-- 引用文件展示区 -->
          <div v-if="attachedRefs.length" class="ref-list">
            <div v-for="(ref, idx) in attachedRefs" :key="ref.id" class="ref-item">
              <el-icon class="ref-close" @click="removeRef(idx)"><Close /></el-icon>
              <template v-if="ref.isImage">
                <img
                  :src="ref.previewUrl"
                  class="ref-thumb"
                  :title="ref.name"
                  @click="openPreview(ref.previewUrl)"
                />
              </template>
              <template v-else>
                <el-icon class="ref-file-icon"><Document /></el-icon>
                <span class="ref-name" :title="ref.name">{{ ref.name }}</span>
              </template>
            </div>
          </div>
          <el-input
            v-model="userInput"
            type="textarea"
            :rows="3"
            resize="none"
            :disabled="isAnalyzing"
            placeholder="输入本阶段附加要求，可上传参考文件后发送"
          />
          <div class="send-btn-wrap">
            <el-upload
              :auto-upload="false"
              :on-change="onRefFileChange"
              :show-file-list="false"
              multiple
              accept="*"
              :disabled="isAnalyzing"
            >
              <template #trigger>
                <button class="upload-icon-btn" :disabled="isAnalyzing" type="button" title="上传参考文件/图片">
                  <el-icon><Paperclip /></el-icon>
                </button>
              </template>
            </el-upload>

            <el-button class="send-btn" type="primary" circle @click="handleSendAction">
              <span v-if="isAnalyzing" class="stop-square-icon"></span>
              <el-icon v-else><Position /></el-icon>
            </el-button>
          </div>
        </div>

        <!-- 黑遮罩大图预览 -->
        <teleport to="body">
          <div v-if="imagePreviewVisible" class="img-preview-overlay" @click.self="imagePreviewVisible = false">
            <button class="img-preview-close" @click="imagePreviewVisible = false">
              <el-icon><Close /></el-icon>
            </button>
            <img :src="previewImageUrl" class="img-preview-img" />
          </div>
        </teleport>
      </section>

      <div class="splitter" @mousedown="startDrag" />

      <section class="right-pane" :style="{ width: 100 - leftWidth + '%' }">
        <div class="right-top-bar">
          <span class="pane-title">最终文件</span>
          <el-button class="confirm-highlight-btn" type="success" :loading="confirming" @click="confirmSync">确认同步</el-button>
        </div>
        <el-input
          v-model="finalContent"
          type="textarea"
          :rows="24"
          resize="none"
          placeholder="这里是用户最终版内容，可自由编辑"
        />
      </section>
    </div>
  </div>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Position, Close, Document, Paperclip } from '@element-plus/icons-vue';
import { confirmAiContent, fetchProjectDetail, generateAiContent, uploadFile, extractZipContent } from '../api';

const route = useRoute();
const router = useRouter();

const projectId = Number(route.params.id);
const currentStage = ref(route.query.stage || 'requirement');

const stageLabelMap = {
  requirement: '需求',
  design: '设计',
  development: '前端',
  backend: '后端',
  testing: '测试',
  operations: '运营'
};

const stageDependencyMap = {
  requirement: [],
  design: ['requirement'],
  development: ['requirement', 'design'],
  backend: ['requirement', 'design', 'development'],
  testing: ['requirement', 'design', 'development', 'backend'],
  operations: ['requirement']
};

const messages = ref([]);
const userInput = ref('');
const finalContent = ref('');
const upstreamContext = ref([]);
const upstreamContextText = ref('');
const sending = ref(false);
const confirming = ref(false);
const isAnalyzing = ref(false);
const activeAnalyzeId = ref(0);
let messageSeq = 0;

// AI输入框附件引用
const attachedRefs = ref([]);
const imagePreviewVisible = ref(false);
const previewImageUrl = ref('');
let refSeq = 0;

const openPreview = (url, ref) => {
  // Prefer backend URL over Blob URL for stability
  previewImageUrl.value = (ref && ref.backendUrl) ? ref.backendUrl : url;
  imagePreviewVisible.value = true;
};

const IMAGE_MIMES = new Set(['image/jpeg','image/jpg','image/png','image/gif','image/bmp','image/webp']);
const ZIP_EXTS = /\.(zip|rar|7z|tar|gz|bz2)$/i;
const getBackendBaseUrl = () => {
  const fromEnv = String(import.meta.env.VITE_BACKEND_URL || '').trim();
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  return `${window.location.protocol}//${window.location.hostname}:3002`;
};
const getStablePreviewUrl = (fileId) => {
  if (!fileId) return '';
  const base = getBackendBaseUrl();
  const demoPassword = String(import.meta.env.VITE_DEMO_PASSWORD || '').trim();
  const pwdQuery = demoPassword ? `?demoPassword=${encodeURIComponent(demoPassword)}` : '';
  return `${base}/api/files/${fileId}/preview${pwdQuery}`;
};
const getRefKey = (ref) => String(ref?.fileId || ref?.id || ref?.name || 'unknown');
const getMessageImageState = (msg, ref) => {
  const states = msg?.imgStates || {};
  return states[getRefKey(ref)] || 'loading';
};
const getMessageImageUrl = (msg, ref) => {
  const urlMap = msg?.imgUrls || {};
  const key = getRefKey(ref);
  const stable = getStablePreviewUrl(ref?.fileId);
  return urlMap[key] || stable || ref?.previewUrl || '';
};
const onMessageImageLoad = (msg, ref) => {
  const key = getRefKey(ref);
  msg.imgStates = { ...(msg.imgStates || {}), [key]: 'ok' };
};
const onMessageImageError = (msg, ref) => {
  const key = getRefKey(ref);
  msg.imgStates = { ...(msg.imgStates || {}), [key]: 'error' };
};
const retryMessageImage = (msg, ref) => {
  const key = getRefKey(ref);
  const base = getStablePreviewUrl(ref?.fileId) || ref?.previewUrl || '';
  const url = base ? `${base}${base.includes('?') ? '&' : '?'}_ts=${Date.now()}` : '';
  msg.imgUrls = { ...(msg.imgUrls || {}), [key]: url };
  msg.imgStates = { ...(msg.imgStates || {}), [key]: 'loading' };
};

const onRefFileChange = async (uploadFileObj) => {
  const raw = uploadFileObj.raw;
  if (!raw) return;
  // 参考文件最多5个，防止431请求过大
  if (attachedRefs.value.length >= 5) {
    ElMessage.warning('参考文件最多上传5个，请删除后再添加');
    return;
  }
  const isImg = IMAGE_MIMES.has(raw.type) || /\.(jpg|jpeg|png|gif|bmp|webp)$/i.test(raw.name);
  const refItem = {
    id: Date.now() + (++refSeq),
    name: raw.name,
    isImage: isImg,
    previewUrl: isImg ? URL.createObjectURL(raw) : '',
    fileId: null,
    content: ''
  };
  attachedRefs.value.push(refItem);
  // 上传到服务器获取fileId，用于AI读取内容（stage设为_ref，不关联项目环节附件）
  try {
    const formData = new FormData();
    formData.append('projectId', String(projectId));
    formData.append('stage', '_ref');
    formData.append('file', raw);
    const res = await uploadFile(formData);
    const uploaded = res?.data;
    if (uploaded?.id) {
      refItem.fileId = uploaded.id;
      // 图片：保存后端preview URL，防止Blob URL失效
      if (isImg) {
        refItem.backendUrl = getStablePreviewUrl(uploaded.id);
      }
      // 压缩包自动提取文本内容
      if (ZIP_EXTS.test(raw.name)) {
        try {
          const extractRes = await extractZipContent(uploaded.id);
          refItem.content = extractRes?.data?.content || '';
        } catch { /* 提取失败不影响引用 */ }
      }
    }
  } catch (err) {
    console.warn('[ref upload]', err);
  }
};

const removeRef = (idx) => {
  const ref = attachedRefs.value[idx];
  // 不立即撤销Blob URL：已发送的消息snapshot使用backendUrl，但保险起见延迟清理
  // 若有后端URL则Blob URL已不再被消息使用，可安全撤销
  if (ref?.previewUrl && ref.previewUrl.startsWith('blob:') && ref.backendUrl) {
    URL.revokeObjectURL(ref.previewUrl);
  }
  attachedRefs.value.splice(idx, 1);
};

onBeforeUnmount(() => {
  // 清理输入框Blob URL：仅清理有后端URL备份的（消息snapshot已用backendUrl），安全清理
  for (const ref of attachedRefs.value) {
    if (ref?.previewUrl && ref.previewUrl.startsWith('blob:') && ref.backendUrl) {
      URL.revokeObjectURL(ref.previewUrl);
    }
  }
});

const leftWidth = ref(50);
const dragging = ref(false);
const splitRef = ref(null);
const chatListRef = ref(null);

const getHistoryStorageKey = () => `ai_dialog_history_${projectId}_${currentStage.value}`;

const loadLocalHistory = () => {
  try {
    const raw = localStorage.getItem(getHistoryStorageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveLocalHistory = (list) => {
  try {
    localStorage.setItem(getHistoryStorageKey(), JSON.stringify(Array.isArray(list) ? list : []));
  } catch {
    // ignore storage errors
  }
};

const sanitizeAiContent = (text) => {
  if (!text) return '';
  return String(text)
    .replace(/原内容保持不变[，,]?略/g, '')
    .replace(/（内容省略）/g, '')
    .replace(/\(内容省略\)/g, '')
    .replace(/\b略\b/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const getLatestAiOutput = (list) => {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const msg = list[i];
    if (msg?.role === 'ai' && !msg?.isAnalyzing && msg?.content) {
      return sanitizeAiContent(msg.content);
    }
  }
  return '';
};

const parseContextFromRoute = () => {
  const contextKey = route.query.contextKey;
  if (contextKey) {
    try {
      const raw = sessionStorage.getItem(decodeURIComponent(String(contextKey)));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  const raw = route.query.context;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(decodeURIComponent(String(raw)));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const buildUpstreamContextText = (list) =>
  list
    .map((item) => {
      const content = String(item?.content || '').trim();
      if (!content) return '';
      const label = item?.label || stageLabelMap[item?.stage] || '前置环节';
      const attachmentLine = item?.attachment?.fileName
        ? `上环节附件（${label}）：${item.attachment.fileName}${item.attachment.fileId ? ` fileId=${item.attachment.fileId}` : ''}`
        : '';
      return [`上环节产物（${label}）：`, content, attachmentLine].filter(Boolean).join('\n');
    })
    .filter(Boolean)
    .join('\n\n');

const ensureStageContext = (projectData) => {
  const selectedStages = projectData?.project?.selected_stages
    ? projectData.project.selected_stages.split(',').filter(Boolean)
    : Object.keys(stageLabelMap);
  const idx = selectedStages.indexOf(currentStage.value);
  const prevStage = idx > 0 ? selectedStages[idx - 1] : null;
  if (!prevStage) return true;
  if (upstreamContext.value.length) return true;
  const prevLabel = stageLabelMap[prevStage] || '前置';
  ElMessage.warning(`请先完成${prevLabel}环节文件生成`);
  goBack();
  return false;
};

const buildContextFromDetailData = (data, targetStage) => {
  const selectedStages = data?.project?.selected_stages
    ? data.project.selected_stages.split(',').filter(Boolean)
    : Object.keys(stageLabelMap);
  const idx2 = selectedStages.indexOf(targetStage);
  const prevStage = idx2 > 0 ? selectedStages[idx2 - 1] : null;
  const dependencies = prevStage ? [prevStage] : [];
  const latestFileMap = {};
  for (const file of data?.files || []) {
    if (file.stage && !latestFileMap[file.stage]) latestFileMap[file.stage] = file;
  }
  return dependencies
    .map((stageKey) => {
      const stageRow = (data?.stages || []).find((row) => row.stage === stageKey);
      const content = (stageRow?.final_content || stageRow?.ai_raw_content || '').trim();
      if (!content) return null;
      const stageFile = latestFileMap[stageKey];
      return {
        stage: stageKey,
        label: stageLabelMap[stageKey] || stageKey,
        content,
        attachment: stageFile
          ? {
              fileName: stageFile.original_name || '',
              fileId: stageFile.id || null
            }
          : null
      };
    })
    .filter(Boolean);
};

const loadStage = async () => {
  upstreamContext.value = parseContextFromRoute();

  const { data } = await fetchProjectDetail(projectId);
  if (!upstreamContext.value.length) {
    upstreamContext.value = buildContextFromDetailData(data, currentStage.value);
  }
  upstreamContextText.value = buildUpstreamContextText(upstreamContext.value);
  if (!ensureStageContext(data)) return;

  const row = data.stages.find((s) => s.stage === currentStage.value);
  finalContent.value = sanitizeAiContent(row?.final_content || row?.ai_raw_content || '');

  const cachedMessages = loadLocalHistory();
  if (cachedMessages.length) {
    messages.value = cachedMessages.map((m) => {
      const normalized = m?.role === 'ai' && !m?.isAnalyzing
        ? { ...m, content: sanitizeAiContent(m.content), timestamp: m?.timestamp || Date.now() }
        : { ...m, timestamp: m?.timestamp || Date.now() };
      if (Array.isArray(normalized.refs)) {
        normalized.refs = normalized.refs.map((r) => {
          if (r?.isImage && r?.fileId) {
            return { ...r, previewUrl: getStablePreviewUrl(r.fileId) || r.previewUrl || '' };
          }
          return r;
        });
      }
      normalized.imgStates = normalized.imgStates || {};
      normalized.imgUrls = normalized.imgUrls || {};
      return normalized;
    });
    const latestAiOutput = getLatestAiOutput(cachedMessages);
    if (latestAiOutput) {
      finalContent.value = latestAiOutput;
    }
    return;
  }

  messages.value = [];
  if (row?.ai_raw_content) {
    messages.value.push({
      id: nextMessageId(),
      role: 'ai',
      content: sanitizeAiContent(row.ai_raw_content),
      timestamp: Date.now()
    });
    saveLocalHistory(messages.value);
  }
};

const scrollBottom = async () => {
  await nextTick();
  if (chatListRef.value) {
    chatListRef.value.scrollTop = chatListRef.value.scrollHeight;
  }
};

const nextMessageId = () => {
  messageSeq = (messageSeq + 1) % 1000;
  return Date.now() * 1000 + messageSeq;
};

const removeAnalyzingMessageById = (id) => {
  const idx = messages.value.findIndex((m) => m.id === id && m.isAnalyzing);
  if (idx !== -1) {
    messages.value.splice(idx, 1);
    saveLocalHistory(messages.value);
  }
};

const removeLastAnalyzingMessage = () => {
  const idx = [...messages.value].reverse().findIndex((m) => m.isAnalyzing);
  if (idx !== -1) {
    const realIndex = messages.value.length - 1 - idx;
    messages.value.splice(realIndex, 1);
    saveLocalHistory(messages.value);
  }
};

const REQUEST_TIMEOUT_MS = 600000;

const withTimeout = (promise, ms = REQUEST_TIMEOUT_MS) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout of ${ms}ms exceeded`)), ms);
    promise.then((res) => {
      clearTimeout(timer);
      resolve(res);
    }).catch((err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

const send = async () => {
  if (sending.value) return;

  removeLastAnalyzingMessage();

  const requestId = Date.now();
  const userMessageId = nextMessageId();
  const analyzingMessageId = nextMessageId();
  activeAnalyzeId.value = requestId;
  sending.value = true;
  isAnalyzing.value = true;

  try {
    const extraPrompt = userInput.value.trim();
    const latestArtifact = finalContent.value.trim() || getLatestAiOutput(messages.value);
    const basePrompt = latestArtifact
      ? `当前阶段最新产物如下：\n${latestArtifact}\n\n用户追加要求：\n${extraPrompt || '请基于最新产物继续优化。'}`
      : extraPrompt;
    // 附加引用文件内容
    const refTextSection = attachedRefs.value
      .filter(function(r) { return r.content; })
      .map(function(r) { var txt = r.content.length > 3000 ? r.content.slice(0,3000)+'...\n(内容过长已截断)' : r.content; return '【参考文件】' + r.name + ':\n' + txt; })
      .join('\n\n');
    // 所有有fileId但没有content的引用（图片+普通文件）都通过fileId让后端读取
    const refFileIdSection = attachedRefs.value
      .filter(function(r) { return r.fileId && (!r.content || r.isImage); })
      .map(function(r) { return 'fileId=' + r.fileId; })
      .join(' ');
    const baseWithRefs = [basePrompt, refTextSection, refFileIdSection].filter(Boolean).join("\n\n");
    const mergedPrompt = upstreamContextText.value
      ? `${upstreamContextText.value}\n\n${baseWithRefs || '请基于上环节产物生成当前阶段内容。'}`
      : baseWithRefs;
    const snapshotRefs = attachedRefs.value.map(function(r) {
      return {
        id: r.id,
        name: r.name,
        isImage: r.isImage,
        // 消息内图片强制使用后端稳定URL，避免输入框删除后裂图
        previewUrl: (r.isImage ? (getStablePreviewUrl(r.fileId) || r.backendUrl || '') : ''),
        fileId: r.fileId
      };
    });
    messages.value.push({ id: userMessageId, role: 'user', content: extraPrompt || '请直接生成该阶段内容', refs: snapshotRefs, timestamp: Date.now(), imgStates: {}, imgUrls: {} });
    messages.value.push({ id: analyzingMessageId, role: 'ai', content: '分析中', isAnalyzing: true, timestamp: Date.now() });
    saveLocalHistory(messages.value);
    await scrollBottom();

    const { data } = await withTimeout(
      generateAiContent({
        projectId,
        stage: currentStage.value,
        extraPrompt: mergedPrompt
      }),
      REQUEST_TIMEOUT_MS
    );

    if (activeAnalyzeId.value !== requestId) return;

    const idx = messages.value.findIndex((m) => m.id === analyzingMessageId && m.isAnalyzing);
    if (idx !== -1) {
      messages.value[idx] = { id: analyzingMessageId, role: 'ai', content: sanitizeAiContent(data.ai_raw_content || ''), timestamp: Date.now() };
    } else {
      messages.value.push({ id: nextMessageId(), role: 'ai', content: sanitizeAiContent(data.ai_raw_content || ''), timestamp: Date.now() });
    }

    messages.value = messages.value.filter((m) => !m.isAnalyzing);
    saveLocalHistory(messages.value);
    finalContent.value = sanitizeAiContent(data.ai_raw_content || '');
    userInput.value = '';
    attachedRefs.value = [];

    await scrollBottom();
    ElMessage.success('AI 生成成功');
  } catch (error) {
    if (activeAnalyzeId.value !== requestId) return;
    removeAnalyzingMessageById(analyzingMessageId);

    const isRequestTimeout = String(error?.message || '').includes(`timeout of ${REQUEST_TIMEOUT_MS}ms exceeded`);
    const isGatewayTimeout = Number(error?.response?.status) === 504;
    const isHeaderTooLarge = Number(error?.response?.status) === 431;

    if (isGatewayTimeout) {
      ElMessage.error('AI生成内容较长，处理超时，请重试');
    } else if (isHeaderTooLarge) {
      ElMessage.error('请求内容过长，请精简后重试');
    } else if (isRequestTimeout) {
      ElMessage.error('AI 请求超时，请稍后重试');
    } else {
      ElMessage.error(error?.response?.data?.message || error.message);
    }
  } finally {
    if (activeAnalyzeId.value === requestId) {
      activeAnalyzeId.value = 0;
      sending.value = false;
      isAnalyzing.value = false;
      removeLastAnalyzingMessage();
    }
  }
};

const interruptAnalysis = () => {
  if (!isAnalyzing.value) return;
  removeLastAnalyzingMessage();
  activeAnalyzeId.value = 0;
  sending.value = false;
  isAnalyzing.value = false;
};

const handleSendAction = () => {
  if (isAnalyzing.value) {
    interruptAnalysis();
    return;
  }
  send();
};

const confirmSync = async () => {
  if (!finalContent.value || !finalContent.value.trim()) {
    ElMessage.warning('最终文件不能为空，请先生成或编辑最终文件后再同步');
    return;
  }
  confirming.value = true;
  try {
    await confirmAiContent({
      projectId,
      stage: currentStage.value,
      finalContent: finalContent.value
    });
    ElMessage.success('已同步到项目管理表');
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error.message);
  } finally {
    confirming.value = false;
  }
};

const startDrag = () => {
  dragging.value = true;
};

const onMouseMove = (e) => {
  if (!dragging.value || !splitRef.value) return;
  const rect = splitRef.value.getBoundingClientRect();
  const percent = ((e.clientX - rect.left) / rect.width) * 100;
  leftWidth.value = Math.min(80, Math.max(20, percent));
};

const stopDrag = () => {
  dragging.value = false;
};

const goBack = () => {
  router.push(`/projects/${projectId}`);
};

watch(
  () => messages.value,
  (list) => {
    const latestAiOutput = getLatestAiOutput(list);
    if (latestAiOutput) {
      finalContent.value = latestAiOutput;
    }
    // 持久化对话历史到 localStorage
    saveLocalHistory(list);
  },
  { deep: true }
);

watch(
  () => [route.query.stage, route.query.contextKey, route.query.context],
  ([stageQuery]) => {
    currentStage.value = stageQuery || 'requirement';
    messages.value = [];
    loadStage();
  }
);

onMounted(() => {
  loadStage();
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', stopDrag);
});

onBeforeUnmount(() => {
  const contextKey = route.query.contextKey;
  if (contextKey) {
    try {
      sessionStorage.removeItem(decodeURIComponent(String(contextKey)));
    } catch {
      // ignore storage errors
    }
  }
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('mouseup', stopDrag);
});
</script>

<style scoped>
.ai-header {
  margin-bottom: 8px;
  padding: 6px 10px;
  border: none !important;
  box-shadow: none !important;
  background: transparent !important;
}

.confirm-highlight-btn.el-button--success {
  --el-button-bg-color: #c5cde6;
  --el-button-border-color: #c5cde6;
  --el-button-text-color: #2b3348;
  --el-button-hover-bg-color: #b6c1e0;
  --el-button-hover-border-color: #b6c1e0;
}

.chat-list {
  background: rgba(255, 255, 255, 0.64) !important;
  border-color: transparent !important;
  position: relative;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.inline-analyzing-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #8f9ab0;
}

.analyzing-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(145, 152, 170, 0.2);
  border-top-color: #9198aa;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.chat-item {
  display: flex;
  margin-bottom: 10px;
}

.chat-item.ai {
  justify-content: flex-start;
}

.chat-item.user {
  justify-content: flex-end;
}

.chat-bubble {
  max-width: 82%;
  white-space: pre-wrap;
  line-height: 1.55;
  padding: 10px 12px;
  border-radius: 12px;
  background: transparent;
  border: 1px solid transparent;
}

.chat-item.user .chat-bubble {
  background: rgba(197, 205, 230, 0.3);
  border: 1px solid rgba(197, 205, 230, 0.5);
}


.ref-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 4px 8px;
}

.ref-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #f0f2f7;
  border: 1px solid #e2e6f0;
  border-radius: 8px;
  padding: 4px 8px 4px 4px;
  max-width: 200px;
  font-size: 12px;
  color: #3a4460;
}

.ref-close {
  color: #aab0c2;
  cursor: pointer;
  font-size: 13px;
  flex-shrink: 0;
  transition: color 0.15s;
}

.ref-close:hover {
  color: #f53f3f;
}

.ref-thumb {
  width: 48px;
  height: 48px;
  object-fit: cover;
  border-radius: 6px;
  cursor: pointer;
  flex-shrink: 0;
}

.msg-image-wrap {
  width: 48px;
  height: 48px;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid #e2e6f0;
  background: #f7f9fc;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.msg-ref-thumb {
  width: 100%;
  height: 100%;
}

.msg-img-loading,
.msg-img-error {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 10px;
  color: #7a87a8;
  text-align: center;
  padding: 2px;
}

.msg-img-retry {
  border: none;
  border-radius: 4px;
  background: #e8edf7;
  color: #425271;
  font-size: 10px;
  padding: 1px 6px;
  cursor: pointer;
}

.ref-file-icon {
  font-size: 16px;
  color: #7a87a8;
  flex-shrink: 0;
}

.ref-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 130px;
}
.chat-input-wrap {
  position: sticky;
  bottom: 0;
  margin-top: 10px;
  border: 1px solid #e2e7f2;
  border-radius: 10px;
  padding: 8px;
  background: rgba(255, 255, 255, 0.2);
}

.send-btn-wrap {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-top: 6px;
}

.input-left-tools {
  display: flex;
  align-items: center;
  gap: 6px;
}

.upload-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid #dde2ef;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  color: #7a87a8;
  transition: background 0.15s, color 0.15s;
  flex-shrink: 0;
  margin-bottom: 2px;
  margin-left: 2px;
}

.upload-icon-btn:hover:not(:disabled) {
  background: #f0f2f7;
  color: #3a6ad4;
}

.upload-icon-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.send-btn {
  width: 34px;
  height: 34px;
  min-width: 34px;
  min-height: 34px;
  transition: none !important;
}

.stop-square-icon {
  width: 12px;
  height: 12px;
  border: 1.5px solid currentColor;
  border-radius: 1px;
}

.right-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.pane-title {
  font-size: 14px;
  font-weight: 700;
  margin-bottom: 10px;
  color: #253042;
}

.split-layout {
  flex: 1;
  display: flex;
  border: 1px solid #dfe7fb;
  border-radius: 12px;
  overflow: hidden;
  background: linear-gradient(180deg, #f9fcff 0%, #f3f7ff 100%);
  min-height: 0;
  box-shadow: 0 2px 8px rgba(16, 24, 40, 0.04);
}

.left-pane,
.right-pane {
  height: 100%;
  padding: 14px;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.64);
}

.splitter {
  width: 8px;
  cursor: col-resize;
  background: linear-gradient(180deg, #f5f6f9, #eceef4);
  border-left: 1px solid #e3e6ec;
  border-right: 1px solid #e3e6ec;
}

:deep(.chat-input-wrap .el-textarea__inner),
:deep(.right-pane .el-textarea__inner) {
  background: transparent !important;
  border-color: transparent !important;
  box-shadow: none !important;
}

:deep(.chat-input-wrap .el-textarea__inner:focus),
:deep(.right-pane .el-textarea__inner:focus) {
  box-shadow: none !important;
  border-color: transparent !important;
}

:deep(.right-pane .el-textarea) {
  flex: 1;
  min-height: 0;
  display: flex;
}

:deep(.right-pane .el-textarea__inner) {
  height: 100% !important;
  min-height: 0 !important;
  resize: none !important;
  overflow-y: auto !important;
}

.chat-list,
:deep(.right-pane .el-textarea__inner) {
  scrollbar-width: thin;
  scrollbar-color: rgba(145, 152, 170, 0.45) transparent;
}

.chat-list::-webkit-scrollbar,
:deep(.right-pane .el-textarea__inner::-webkit-scrollbar) {
  width: 6px;
  height: 6px;
}

.chat-list::-webkit-scrollbar-track,
:deep(.right-pane .el-textarea__inner::-webkit-scrollbar-track) {
  background: transparent;
}

.chat-list::-webkit-scrollbar-thumb,
:deep(.right-pane .el-textarea__inner::-webkit-scrollbar-thumb) {
  background: rgba(145, 152, 170, 0.45);
  border-radius: 999px;
}

.chat-list::-webkit-scrollbar-button,
:deep(.right-pane .el-textarea__inner::-webkit-scrollbar-button) {
  display: none;
  width: 0;
  height: 0;
}

.inline-analyzing-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.analyzing-spinner {
  display: inline-flex;
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid #f53f3f;
  border-top-color: transparent;
  animation: analyzing-spin 0.8s linear infinite;
}

@keyframes analyzing-spin {
  to { transform: rotate(360deg); }
}
</style>
