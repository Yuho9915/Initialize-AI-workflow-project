<template>
  <el-card class="card" shadow="never">
    <template #header>
      <div class="card-header">
        <span>新建项目</span>
      </div>
    </template>

    <el-form :model="form" label-position="top" class="create-form">
      <el-form-item label="项目名称">
        <el-input v-model="form.name" placeholder="例如：企业智能客服升级计划" clearable />
      </el-form-item>
      <el-form-item label="项目描述">
        <el-input
          v-model="form.description"
          type="textarea"
          :rows="4"
          maxlength="300"
          show-word-limit
          placeholder="输入项目目标、范围、关键里程碑等信息"
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" class="w-full" :loading="loading" @click="submit">创建并进入项目</el-button>
      </el-form-item>
    </el-form>
  </el-card>
</template>

<script setup>
import { reactive } from 'vue';
import { ElMessage } from 'element-plus';

defineProps({
  loading: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['submit']);

const form = reactive({
  name: '',
  description: ''
});

const submit = () => {
  if (!form.name.trim()) {
    ElMessage.warning('请先输入项目名称');
    return;
  }
  emit('submit', { ...form });
  form.name = '';
  form.description = '';
};
</script>
