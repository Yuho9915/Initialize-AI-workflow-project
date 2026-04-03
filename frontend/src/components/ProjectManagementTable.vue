<template>
  <el-card class="card" shadow="never">
    <template #header>
      <div class="card-header">
        <span>项目管理表（5环节）</span>
      </div>
    </template>

    <el-table :data="tableRows" size="small" stripe border empty-text="暂无阶段数据">
      <el-table-column prop="label" label="环节" width="110" />
      <el-table-column prop="status" label="状态" width="120">
        <template #default="scope">
          <el-tag
            :color="tagColor(scope.row.status)"
            effect="dark"
            style="border:none;color:#fff"
          >{{ tagLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="content" label="最终产物" min-width="420">
        <template #default="scope">
          <div class="content-ellipsis">{{ scope.row.content || '未确认' }}</div>
        </template>
      </el-table-column>
      <el-table-column prop="fileName" label="归档文件（最新）" min-width="220" show-overflow-tooltip />
    </el-table>
  </el-card>
</template>

<script setup>
import { computed } from 'vue';

const STAGES = [
  { key: 'requirement', label: '需求' },
  { key: 'design', label: '设计' },
  { key: 'development', label: '研发' },
  { key: 'testing', label: '测试' },
  { key: 'operations', label: '运营' }
];

const props = defineProps({
  stagesData: {
    type: Array,
    default: () => []
  },
  files: {
    type: Array,
    default: () => []
  }
});

const stageMap = computed(() => {
  const map = {};
  for (const item of props.stagesData) map[item.stage] = item;
  return map;
});

const latestFileByStage = computed(() => {
  const map = {};
  for (const file of props.files) {
    if (file.stage && !map[file.stage]) map[file.stage] = file;
  }
  return map;
});

const tagColor = (status) => {
  if (status === 'confirmed') return '#00B42A';
  if (status === 'generated') return '#1677FF';
  return '#FF7D00';
};

const tagLabel = (status) => {
  if (status === 'confirmed') return '已完成';
  if (status === 'generated') return '处理中';
  return '待处理';
};

const tableRows = computed(() =>
  STAGES.map((s) => {
    const stage = stageMap.value[s.key];
    const latestFile = latestFileByStage.value[s.key];
    return {
      label: s.label,
      status: stage?.status || 'pending',
      content: stage?.final_content || '',
      fileName: latestFile?.original_name || '暂无'
    };
  })
);
</script>
