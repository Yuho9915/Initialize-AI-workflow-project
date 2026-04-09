<template>
  <div class="page">
    <el-page-header @back="goBack" content="项目详情" class="mb-12" />

    <el-card class="ui-card detail-card" shadow="never">
      <div class="detail-top" v-if="project">
        <div>
          <h2>{{ project.name }}</h2>
          <p class="desc">{{ project.description || '暂无项目描述' }}</p>
          <div class="meta-line">
            <span>当前进度：{{ progressText }}</span>
            <span>人员名称：单人开发</span>
          </div>
          <div v-if="project.urgency" class="meta-line" style="margin-top:8px">
            <span>紧急度：</span>
            <el-tag :color="urgencyColorMap[project.urgency]" size="small" effect="dark" class="force-white-tag">{{ urgencyLabelMap[project.urgency] }}</el-tag>
          </div>
        </div>
      </div>
    </el-card>

    <el-card class="ui-card" shadow="never">
      <template #header>
        <div class="table-header">
          <span>项目管理表</span>
        </div>
      </template>

      <el-table :data="rows" stripe>
        <el-table-column prop="label" label="环节" width="120">
          <template #default="scope">
            <el-tag
              :color="stageColorMap[scope.row.stageKey]"
              size="small"
              effect="dark"
              class="force-white-tag"
            >{{ scope.row.label }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="statusText" label="状态" width="120">
          <template #default="scope">
            <el-tag
              :color="scope.row.statusText === '已完成' ? '#00B42A' : scope.row.statusText === '进行中' ? '#1677FF' : '#FF7D00'"
              size="small"
              effect="dark"
              class="force-white-tag"
            >{{ scope.row.statusText }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="deadline" label="截止时间" width="140" />
        <el-table-column prop="content" label="最终文件" min-width="320">
          <template #default="scope">
            <div class="content-preview-cell">
              <span class="content-title">{{ scope.row.content && scope.row.content !== '未确认' ? scope.row.label + '产物' : '未确认' }}</span>
              <el-button v-if="scope.row.content && scope.row.content !== '未确认'" size="small" link type="primary" @click="previewContent = scope.row.content; previewTitle = scope.row.label + '最终文件'; previewVisible = true">预览</el-button>
            </div>
          </template>
        </el-table-column>
        <el-table-column min-width="260">
          <template #header>
            <div class="attachment-header">
              <span class="link-header" @click="openUploadDialog">附件</span>
              <el-button class="upload-icon-btn" link type="primary" @click="openUploadDialog">
                <el-icon><Upload /></el-icon>
              </el-button>
            </div>
          </template>
          <template #default="scope">
            <div class="archive-cell">
              <span style="display:inline-flex;align-items:center;gap:0;min-width:0;overflow:hidden">
                <el-icon
                  v-if="scope.row.fileId"
                  class="file-delete-icon"
                  :title="'删除附件'"
                  @click.stop="handleDeleteFile(scope.row.fileId)"
                ><Close /></el-icon>
                <span :title="scope.row.fileName" style="margin-left:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px;display:inline-block;vertical-align:middle">{{ scope.row.fileName || '暂无' }}</span>
              </span>
              <el-button v-if="scope.row.fileId" size="small" link type="primary" @click="download(scope.row.fileId)">
                下载
              </el-button>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="scope">
            <el-button class="arrow-action-btn" link @click="goAiPageByStage(scope.row.stageKey)">
              <el-icon><Right /></el-icon>
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="previewVisible" :title="previewTitle" width="700px" destroy-on-close>
      <pre style="white-space:pre-wrap;word-break:break-all;max-height:60vh;overflow-y:auto;font-family:inherit;font-size:14px;line-height:1.7">{{ previewContent }}</pre>
      <template #footer>
        <el-button type="primary" @click="previewVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="uploadVisible" title="上传归档文件" width="560px" destroy-on-close :close-on-click-modal="!uploading" :close-on-press-escape="!uploading" :show-close="!uploading">
      <el-form label-position="top">
        <el-form-item label="归档环节">
          <el-select v-model="uploadStage" style="width: 100%" :disabled="uploading">
            <el-option v-for="stage in stageOptions" :key="stage.key" :label="stage.label" :value="stage.key" />
          </el-select>
        </el-form-item>
        <el-upload :auto-upload="false" :on-change="onFileChange" :limit="1" accept="*" :disabled="uploading">
          <template #trigger>
            <el-button plain type="primary" :disabled="uploading">选择文件</el-button>
          </template>
        </el-upload>
        <div v-if="uploading" style="margin-top:16px">
          <el-progress :percentage="uploadProgress" :stroke-width="10" status="" style="margin-bottom:6px" />
          <div style="font-size:13px;color:#667085;display:flex;justify-content:space-between">
            <span>进度 {{ uploadProgress }}%{{ uploadSpeed ? ' | ' + uploadSpeed : '' }}{{ uploadEta ? ' | 剩余 ' + uploadEta : '' }}</span>
            <span>上传中，请勿关闭页面</span>
          </div>
        </div>
      </el-form>
      <template #footer>
        <el-button :disabled="uploading" @click="uploadVisible = false">取消</el-button>
        <el-button type="primary" :disabled="!selectedFile || uploading" :loading="uploading" @click="submitUpload">上传</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Right, Upload, Close } from '@element-plus/icons-vue';
import { fetchProjectDetail, getFileDownloadUrl, uploadFile, deleteFile, extractZipContent } from '../api';

const route = useRoute();
const router = useRouter();
const projectId = Number(route.params.id);

const project = ref(null);
const stages = ref([]);
const files = ref([]);

const uploadVisible = ref(false);
const uploadStage = ref('requirement');
const selectedFile = ref(null);
const uploading = ref(false);
const uploadProgress = ref(0);
const uploadSpeed = ref('');
const uploadEta = ref('');

const decodeFileName = (name = '') => {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
};

const encodeFileForUpload = (rawFile) =>
  new File([rawFile], encodeURIComponent(rawFile.name), {
    type: rawFile.type,
    lastModified: rawFile.lastModified
  });

const stageOptions = [
  { key: 'requirement', label: '需求' },
  { key: 'design', label: '设计' },
  { key: 'development', label: '前端' },
  { key: 'backend', label: '后端' },
  { key: 'testing', label: '测试' },
  { key: 'operations', label: '运营' }
];

const urgencyColorMap = {
  low: '#86909C',
  not_urgent: '#1F84FF',
  important: '#FF7D00',
  critical: '#F53F3F'
};

const urgencyLabelMap = {
  low: '不重要不紧急',
  not_urgent: '不重要紧急',
  important: '重要不紧急',
  critical: '重要紧急'
};

const stageColorMap = {
  requirement: '#4E5969',
  design: '#13C2C2',
  development: '#EB2F96',
  backend: '#7B61FF',
  testing: '#597EF7',
  operations: '#0FC6C2'
};

const stageLabelMap = Object.fromEntries(stageOptions.map((s) => [s.key, s.label]));

const stageDependencyMap = {
  requirement: [],
  design: ['requirement'],
  development: ['requirement', 'design'],
  backend: ['requirement', 'design', 'development'],
  testing: ['requirement', 'design', 'development', 'backend'],
  operations: ['requirement']
};

const getDynamicPrevStage = (targetStage) => {
  const selectedStages = project.value && project.value.selected_stages
    ? project.value.selected_stages.split(',').filter(Boolean)
    : stageOptions.map((s) => s.key);
  const idx = selectedStages.indexOf(targetStage);
  if (idx <= 0) return null;
  return selectedStages[idx - 1];
};

const progressText = computed(() => {
  const selectedStages = project.value && project.value.selected_stages
    ? project.value.selected_stages.split(',').filter(Boolean)
    : stageOptions.map((s) => s.key);
  const total = selectedStages.length || 5;
  const done = stages.value.filter((s) => s.status === 'confirmed' && selectedStages.includes(s.stage)).length;
  return done + '/' + total;
});

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + d;
};

const getStatusText = (status) => {
  if (status === 'confirmed') return '已完成';
  if (status === 'generated') return '进行中';
  return '未开始';
};

const rows = computed(() => {
  const latestFileMap = {};
  for (const file of files.value) {
    if (file.stage && !latestFileMap[file.stage]) latestFileMap[file.stage] = file;
  }
  const selectedStages = project.value && project.value.selected_stages
    ? project.value.selected_stages.split(',').filter(Boolean)
    : null;
  const filteredStages = selectedStages && selectedStages.length
    ? stageOptions.filter((s) => selectedStages.includes(s.key))
    : stageOptions;
  return filteredStages.map((s) => {
    const stage = stages.value.find((row) => row.stage === s.key);
    const latestFile = latestFileMap[s.key];
    return {
      stageKey: s.key,
      label: s.label,
      statusText: getStatusText(stage && stage.status),
      deadline: (project.value && project.value.deadline) || formatDate(project.value && project.value.updated_at),
      content: (stage && stage.final_content) || '未确认',
      fileName: decodeFileName((latestFile && latestFile.original_name) || ''),
      fileId: (latestFile && latestFile.id) || null
    };
  });
});

const loadDetail = async () => {
  const { data } = await fetchProjectDetail(projectId);
  project.value = data.project;
  stages.value = data.stages;
  files.value = data.files;
};

const buildStageContext = (targetStage) => {
  const dependencies = stageDependencyMap[targetStage] || [];
  const latestFileMap = {};
  for (const file of files.value) {
    if (file.stage && !latestFileMap[file.stage]) latestFileMap[file.stage] = file;
  }
  const contextItems = dependencies
    .map((stageKey) => {
      const stageRow = stages.value.find((row) => row.stage === stageKey);
      const stageContent = ((stageRow && stageRow.final_content) || (stageRow && stageRow.ai_raw_content) || '').trim();
      if (!stageContent) return null;
      const stageFile = latestFileMap[stageKey];
      return {
        stage: stageKey,
        label: stageLabelMap[stageKey] || stageKey,
        content: stageContent,
        attachment: stageFile
          ? { fileName: stageFile.original_name || '', fileId: stageFile.id || null }
          : null
      };
    })
    .filter(Boolean);
  return { contextItems };
};

const goAiPageByStage = async (stage) => {
  await loadDetail();
  const stageMap = {
    requirement: 'requirement', design: 'design', development: 'development',
    backend: 'backend', technology: 'development', testing: 'testing', operations: 'operations'
  };
  const targetStage = stageMap[stage] || 'requirement';
  const { contextItems } = buildStageContext(targetStage);
  const requiredPromptStage = getDynamicPrevStage(targetStage);
  if (requiredPromptStage) {
    const requiredStageRow = stages.value.find((row) => row.stage === requiredPromptStage);
    const requiredStageContent = ((requiredStageRow && requiredStageRow.final_content) || (requiredStageRow && requiredStageRow.ai_raw_content) || '').trim();
    if (!requiredStageContent) {
      const requiredStageLabel = stageLabelMap[requiredPromptStage] || '前置';
      ElMessage.warning('请先完成' + requiredStageLabel + '环节文件生成');
      return;
    }
  }
  const contextKey = 'ai-context:' + projectId + ':' + targetStage + ':' + Date.now();
  try { sessionStorage.setItem(contextKey, JSON.stringify(contextItems)); } catch (e) {}
  router.push('/projects/' + projectId + '/ai-edit?stage=' + targetStage + '&contextKey=' + encodeURIComponent(contextKey));
};

const openUploadDialog = () => { uploadVisible.value = true; };
const previewVisible = ref(false);
const previewTitle = ref('');
const previewContent = ref('');
const onFileChange = (file) => { selectedFile.value = file.raw || null; };

const submitUpload = async () => {
  if (!selectedFile.value || uploading.value) return;
  const formData = new FormData();
  formData.append('projectId', String(projectId));
  formData.append('stage', uploadStage.value);
  formData.append('file', selectedFile.value);
  const isZip = /\.(zip|rar|7z|tar|gz|bz2)$/i.test(selectedFile.value.name || '');
  uploading.value = true;
  uploadProgress.value = 0;
  uploadSpeed.value = '';
  uploadEta.value = '';
  const startTime = Date.now();
  try {
    // 上传前静默删除当前环节所有旧文件（无校验直接替换）
    const oldFiles = files.value.filter(f => f.stage === uploadStage.value);
    for (const oldFile of oldFiles) {
      try { await deleteFile(oldFile.id); } catch { /* 静默忽略删除失败 */ }
    }
    await uploadFile(formData, (progressEvent) => {
      if (progressEvent.total) {
        const pct = Math.round((progressEvent.loaded / progressEvent.total) * 100);
        uploadProgress.value = pct;
        const elapsed = (Date.now() - startTime) / 1000;
        if (elapsed > 0.5) {
          const speedBps = progressEvent.loaded / elapsed;
          const speedMB = (speedBps / 1024 / 1024).toFixed(1);
          uploadSpeed.value = `${speedMB}MB/s`;
          const remaining = progressEvent.total - progressEvent.loaded;
          const etaSec = Math.round(remaining / speedBps);
          uploadEta.value = etaSec > 60 ? `${Math.round(etaSec/60)}分${etaSec%60}秒` : `${etaSec}秒`;
        }
      }
    });
    ElMessage.success(isZip ? '压缩包上传成功' : '上传成功');
    uploadVisible.value = false;
    selectedFile.value = null;
    await loadDetail();
    // 压缩包自动提取内容（静默，供AI分析用）
    if (isZip) {
      const newFiles = (await fetchProjectDetail(projectId)).data.files;
      const newFile = newFiles.find(f => f.stage === uploadStage.value);
      if (newFile) {
        ElMessage.info('正在提取压缩包内容，请稍候...');
        try {
          const extractRes = await extractZipContent(newFile.id);
          const extractedContent = extractRes?.data?.content || '';
          if (extractedContent) {
            ElMessage.success('压缩包内容提取完成，AI可正常读取');
          } else {
            ElMessage.warning('压缩包内未发现可读文本文件，AI将忽略附件内容');
          }
          console.log('[extract zip] 提取完成，字符数:', extractedContent.length);
        } catch (extractErr) {
          const extractMsg = extractErr?.response?.data?.message || extractErr?.message || '';
          console.warn('[extract zip] 失败:', extractErr?.response?.status, extractMsg, extractErr);
          if (String(extractMsg).includes('timeout')) {
            ElMessage.warning('压缩包过大，建议拆分后上传');
          } else if (extractErr?.response?.status === 404) {
            ElMessage.warning('找不到刚上传的文件，请刷新后重试');
          } else {
            ElMessage.warning(`压缩包内容提取失败：${extractMsg || '请检查压缩包是否为标准ZIP格式'}`);
          }
        }
      }
    }
  } catch (error) {
    console.error('[upload error]', error);
    const status = error?.response?.status;
    const msg = error?.response?.data?.message || error?.message || '上传失败';
    if (status === 431) {
      ElMessage.error('请求头过大，请尝试重命名文件后上传');
    } else if (status === 413) {
      ElMessage.error('文件过大（最大200MB），请拆分后重试');
    } else if (String(msg).includes('timeout') || String(msg).includes('canceled')) {
      ElMessage.error(isZip ? '压缩包上传超时，请拆分后重试或检查网络' : '网络超时，请检查网络连接后重试');
    } else {
      ElMessage.error(msg);
    }
  } finally {
    uploading.value = false;
    uploadProgress.value = 0;
    uploadSpeed.value = '';
    uploadEta.value = '';
  }
};

const download = (fileId) => { window.open(getFileDownloadUrl(fileId), '_blank'); };

const handleDeleteFile = async (fileId) => {
  try {
    await ElMessageBox.confirm('确定要删除该附件吗？', '删除确认', {
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
      type: 'warning'
    });
    await deleteFile(fileId);
    ElMessage.success('附件删除成功');
    await loadDetail();
  } catch (e) {
    if (e !== 'cancel' && e?.toString() !== 'cancel') {
      ElMessage.error((e?.response?.data?.message) || e?.message || '删除失败');
    }
  }
};
const goBack = () => router.push('/');
onMounted(loadDetail);
</script>
