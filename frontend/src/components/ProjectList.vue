<template>
  <el-card class="card" shadow="never">
    <template #header>
      <div class="card-header">
        <span>项目列表</span>
      </div>
    </template>

    <el-table
      :data="projects"
      size="small"
      stripe
      height="360"
      empty-text="暂无项目，先创建一个吧"
      @row-click="(row) => $emit('select', row)"
    >
      <el-table-column prop="id" label="ID" width="72" />
      <el-table-column prop="name" label="名称" min-width="180" show-overflow-tooltip />
      <el-table-column prop="updated_at" label="更新时间" min-width="160" />
    </el-table>
  </el-card>
</template>

<script setup>
defineProps({
  projects: {
    type: Array,
    default: () => []
  }
});

defineEmits(['select']);
</script>
