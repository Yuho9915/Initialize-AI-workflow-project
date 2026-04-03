<template>
  <el-card class="card" shadow="never">
    <template #header>
      <div class="card-header">
        <span>AI 生成与编辑确认</span>
      </div>
    </template>

    <el-tabs v-model="activeStage" type="card" class="stage-tabs">
      <el-tab-pane v-for="s in stages" :key="s.key" :name="s.key" :label="s.label">
        <el-space direction="vertical" alignment="stretch" class="stage-space">
          <el-alert
            title="AI生成后可二次编辑，点击“确认并同步”后才会写入项目管理表"
            type="info"
            :closable="false"
            show-icon
          />

          <el-input
            v-model="prompts[s.key]"
            type="textarea"
            :rows="2"
            placeholder="可输入该阶段附加要求（可选）"
          />

          <div class="stage-actions">
            <el-button type="primary" :disabled="!projectId" :loading="loadingStage === s.key" @click="generate(s.key)">
              生成 {{ s.label }} 内容
            </el-button>
            <el-button type="success" :disabled="!projectId" @click="confirm(s.key)">确认并同步</el-button>
          </div>

          <el-row :gutter="14" class="stage-editor-row">
            <el-col :xs="24" :sm="24" :md="12">
              <div class="sub-title">AI 原始版（自动留存）</div>
              <el-input
                :model-value="stageMap[s.key]?.ai_raw_content || ''"
                type="textarea"
                :rows="12"
                readonly
              />
            </el-col>
            <el-col :xs="24" :sm="24" :md="12">
              <div class="sub-title">用户最终版（可编辑）</div>
              <el-input
                v-model="editor[s.key]"
                type="textarea"
                :rows="12"
                placeholder="可编辑后确认同步到项目管理表"
              />
            </el-col>
          </el-row>
        </el-space>
      </el-tab-pane>
    </el-tabs>
  </el-card>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { confirmAiContent, generateAiContent } from '../api';

const STAGES = [
  { key: 'requirement', label: '需求' },
  { key: 'design', label: '设计' },
  { key: 'development', label: '研发' },
  { key: 'testing', label: '测试' },
  { key: 'operations', label: '运营' }
];

const props = defineProps({
  projectId: Number,
  stagesData: {
    type: Array,
    default: () => []
  }
});

const emit = defineEmits(['updated']);
const activeStage = ref('requirement');
const loadingStage = ref('');

const prompts = reactive({
  requirement: '',
  design: '',
  development: '',
  testing: '',
  operations: ''
});

const editor = reactive({
  requirement: '',
  design: '',
  development: '',
  testing: '',
  operations: ''
});

const clearedAfterConfirm = reactive({
  requirement: false,
  design: false,
  development: false,
  testing: false,
  operations: false
});

const stages = STAGES;

const stageMap = computed(() => {
  const map = {};
  for (const item of props.stagesData) map[item.stage] = item;
  return map;
});

watch(
  () => props.stagesData,
  () => {
    for (const stage of STAGES) {
      if (clearedAfterConfirm[stage.key]) continue;
      const row = stageMap.value[stage.key];
      editor[stage.key] = row?.final_content || row?.ai_raw_content || '';
    }
  },
  { immediate: true }
);

const generate = async (stage) => {
  if (!props.projectId) return;
  loadingStage.value = stage;
  try {
    const { data } = await generateAiContent({
      projectId: props.projectId,
      stage,
      extraPrompt: prompts[stage]
    });

    // 每次重新生成时，强制覆盖编辑框为最新 AI 生成结果
    clearedAfterConfirm[stage] = false;
    editor[stage] = data?.ai_raw_content || '';

    ElMessage.success('AI 生成成功');
    emit('updated');
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error.message);
  } finally {
    loadingStage.value = '';
  }
};

const confirm = async (stage) => {
  if (!props.projectId) return;

  // 确保提交的是当前编辑框最新内容
  const latestFinalContent = editor[stage] || '';

  try {
    await confirmAiContent({
      projectId: props.projectId,
      stage,
      finalContent: latestFinalContent
    });

    // 确认后清空附加输入与编辑框，避免残留
    prompts[stage] = '';
    editor[stage] = '';
    clearedAfterConfirm[stage] = true;

    ElMessage.success('已确认并同步');
    emit('updated');
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error.message);
  }
};
</script>
