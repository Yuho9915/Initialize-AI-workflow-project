<template>
  <el-card class="card" shadow="never">
    <template #header>
      <div class="card-header">
        <span>文件上传与归档</span>
      </div>
    </template>

    <div class="file-toolbar">
      <el-form inline>
        <el-form-item label="归档阶段">
          <el-select v-model="uploadStage" placeholder="选择阶段" style="width: 180px">
            <el-option v-for="s in stages" :key="s.key" :label="s.label" :value="s.key" />
          </el-select>
        </el-form-item>
      </el-form>

      <el-upload :auto-upload="false" :show-file-list="true" :on-change="onFileChange" :limit="1" accept="*">
        <template #trigger>
          <el-button type="primary" plain>选择文件</el-button>
        </template>
        <el-button style="margin-left: 10px" type="success" :disabled="!selectedFile || !projectId" @click="submitUpload">
          上传并归档
        </el-button>
      </el-upload>
    </div>

    <el-divider />

    <el-table :data="displayFiles" size="small" stripe max-height="320" empty-text="暂无归档文件">
      <el-table-column prop="id" label="ID" width="72" />
      <el-table-column prop="stage" label="阶段" width="120" />
      <el-table-column prop="decoded_name" label="文件名" min-width="260" show-overflow-tooltip />
      <el-table-column prop="preview_type" label="预览类型" width="110" />
      <el-table-column label="操作" width="220">
        <template #default="scope">
          <el-button size="small" @click="preview(scope.row)">预览</el-button>
          <el-button size="small" type="primary" plain @click="download(scope.row)">下载</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="previewVisible" title="文件预览" width="66%" destroy-on-close>
      <div v-if="previewData.type === 'image'" class="preview-image-wrap">
        <img :src="previewData.src" alt="preview" class="preview-image" />
      </div>
      <div v-else-if="previewData.type === 'text'">
        <el-input :model-value="previewData.text" type="textarea" :rows="18" readonly />
      </div>
      <div v-else>
        <el-empty description="该类型不支持在线预览，请下载查看" />
      </div>
    </el-dialog>
  </el-card>
</template>

<script setup>
import { computed, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { getFileDownloadUrl, getFilePreview, uploadFile } from '../api';

const stages = [
  { key: 'requirement', label: '需求' },
  { key: 'design', label: '设计' },
  { key: 'development', label: '研发' },
  { key: 'testing', label: '测试' },
  { key: 'operations', label: '运营' }
];

const props = defineProps({
  projectId: Number,
  files: {
    type: Array,
    default: () => []
  }
});

const emit = defineEmits(['updated']);

const uploadStage = ref('requirement');
const selectedFile = ref(null);
const previewVisible = ref(false);
const previewData = ref({ type: 'download', text: '', src: '' });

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

const displayFiles = computed(() =>
  props.files.map((file) => ({
    ...file,
    decoded_name: decodeFileName(file.original_name || '')
  }))
);

const onFileChange = (file) => {
  selectedFile.value = file.raw ? encodeFileForUpload(file.raw) : null;
};

const submitUpload = async () => {
  if (!props.projectId || !selectedFile.value) {
    ElMessage.warning('请先选择项目与文件');
    return;
  }

  const formData = new FormData();
  formData.append('projectId', String(props.projectId));
  formData.append('stage', uploadStage.value);
  formData.append('file', selectedFile.value, selectedFile.value.name);

  try {
    await uploadFile(formData);
    selectedFile.value = null;
    ElMessage.success('文件上传成功');
    emit('updated');
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error.message);
  }
};

const preview = async (file) => {
  try {
    if (file.preview_type === 'image') {
      previewData.value = {
        type: 'image',
        src: `/uploads/${file.relative_path}`,
        text: ''
      };
      previewVisible.value = true;
      return;
    }

    const { data } = await getFilePreview(file.id);
    if (data.previewType === 'text') {
      previewData.value = { type: 'text', text: data.previewText || '', src: '' };
    } else {
      previewData.value = { type: 'download', text: '', src: '' };
    }
    previewVisible.value = true;
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error.message);
  }
};

const download = (file) => {
  window.open(getFileDownloadUrl(file.id), '_blank');
};
</script>
