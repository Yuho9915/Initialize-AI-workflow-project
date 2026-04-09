<template>
  <div class="page projectlist-page">
    <section class="pl-hero ui-card">
      <div class="pl-hero-account-wrap">
        <el-dropdown trigger="click" placement="bottom-end" class="hero-menu-dropdown" @command="handleAccountCommand">
          <span class="hero-account-trigger" aria-label="账号菜单">
            <el-avatar :size="44" class="hero-account-avatar">A</el-avatar>
          </span>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="logout">退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
      <div class="pl-hero-left">
        <div class="pl-hero-topbar">
          <p class="pl-kicker">AI WORKFLOW STUDIO</p>
        </div>

        <h1>Think the Design<br />Design the Thinking</h1>
        <p class="pl-sub">统一管理项目全流程，覆盖需求、设计、研发、测试、运营，帮助你高效推进交付。</p>

        <div class="pl-metrics">
          <div class="pl-metric-card" @click="applyQuickFilter('all')">
            <span>总项目</span>
            <strong>{{ projects.length }}</strong>
            <span class="metric-arrow">
              <el-icon><Right /></el-icon>
            </span>
          </div>

          <div class="pl-metric-card" @click="applyQuickFilter('in_progress')">
            <span>进行中</span>
            <strong>{{ inProgressProjects }}</strong>
            <span class="metric-arrow">
              <el-icon><Right /></el-icon>
            </span>
          </div>

          <div class="pl-metric-card" @click="applyQuickFilter('not_started')">
            <span>未开始</span>
            <strong>{{ notStartedProjects }}</strong>
            <span class="metric-arrow">
              <el-icon><Right /></el-icon>
            </span>
          </div>
        </div>
      </div>

      <div class="pl-hero-illustration" aria-hidden="true">
        <img class="hero-figure-img" src="/images/product-manager.png" alt="产品经理插画" />
      </div>
    </section>

    <el-card class="ui-card pl-list-panel" shadow="never">
      <template #header>
        <div class="table-header pl-list-header">
          <div>
            <p class="pl-list-title">项目列表
              <span v-if="quickFilter === 'in_progress'" class="pl-title-suffix">-进行中</span>
              <span v-else-if="quickFilter === 'not_started'" class="pl-title-suffix">-未开始</span>
            </p>
          </div>
          <div class="pl-header-icons">
            <template v-if="!batchDeleteMode">
              <button class="header-action" type="button" @click="toggleIdSort">
                <span class="header-with-icon">ID <el-icon class="th-icon"><Sort /></el-icon></span>
              </button>
              <button class="header-action" type="button" @click="stageFilterVisible = true">
                <span class="header-with-icon">当前环节 <el-icon class="th-icon"><Filter /></el-icon></span>
              </button>
              <button class="header-action" type="button" @click="urgencyFilterVisible = true">
                <span class="header-with-icon">紧急度 <el-icon class="th-icon"><Filter /></el-icon></span>
              </button>
              <button class="header-action" type="button" @click="toggleDateSort">
                <span class="header-with-icon">截止时间 <el-icon class="th-icon"><Sort /></el-icon></span>
              </button>
            </template>
            <template v-else>
              <button
                class="header-action"
                type="button"
                :disabled="selectedProjects.size === 0"
                style="color:#E6162D"
                @click="deleteVisible = true"
              >
                <span>删除({{ selectedProjects.size }})</span>
              </button>
              <button
                class="header-action"
                type="button"
                @click="batchDeleteMode = false; selectedProjects.clear()"
              >
                <span>取消</span>
              </button>
            </template>
            <el-button
              link
              type="primary"
              size="small"
              @click="batchDeleteMode = !batchDeleteMode; if (!batchDeleteMode) selectedProjects.clear()"
              title="批量删除"
            ><el-icon><Operation /></el-icon></el-button>
          </div>
        </div>
      </template>

      <div class="pl-grid">
        <article class="pl-project-card pl-project-card--create" @click="createVisible = true">
          <span class="pl-plus">+</span>
        </article>

        <article
          v-for="item in filteredAndSortedProjects"
          :key="item.id"
          class="pl-project-card"
          :class="{ 'pl-project-card--selected': batchDeleteMode && selectedProjects.has(item.id) }"
          @click="batchDeleteMode && toggleSelectProject(item.id)"
        >
          <div class="pl-project-top">
            <span class="pl-id">#{{ item.id }}</span>
            <el-button
              v-if="batchDeleteMode"
              class="arrow-action-btn"
              link
              @click.stop="toggleSelectProject(item.id)"
            >
              <span v-if="selectedProjects.has(item.id)" style="font-size:24px;line-height:1">●</span>
              <span v-else style="font-size:24px;line-height:1">○</span>
            </el-button>
            <el-button v-else class="arrow-action-btn" link @click.stop="goDetail(item.id)">
              <el-icon><Right /></el-icon>
            </el-button>
          </div>

          <h4 class="pl-name">{{ item.name }}</h4>
          <p class="pl-desc">{{ item.description || '暂无项目描述' }}</p>

          <div class="pl-meta-row">
            <label>当前环节</label>
            <el-tag
              :color="getStateColor(item.id)"
              size="small"
              effect="dark"
              class="force-white-tag"
            >{{ projectStageMap[item.id] || '需求' }}</el-tag>
          </div>

          <div class="pl-meta-row">
            <label>截止时间</label>
            <span>{{ projectCompleteDateMap[item.id] || formatDate(item.updated_at) }}</span>
          </div>
          <div v-if="item.urgency" class="pl-meta-row">
            <label>紧急度</label>
            <el-tag
              :color="urgencyColorMap[item.urgency]"
              size="small"
              effect="dark"
              class="force-white-tag"
            >{{ urgencyLabelMap[item.urgency] }}</el-tag>
          </div>
        </article>
      </div>
    </el-card>

    <el-dialog v-model="stageFilterVisible" title="选择环节" width="380px">
      <el-select v-model="selectedStageFilter" style="width: 100%">
        <el-option v-for="opt in stageFilterOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
      </el-select>
      <template #footer>
        <el-button @click="stageFilterVisible = false">取消</el-button>
        <el-button type="primary" @click="stageFilterVisible = false">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="urgencyFilterVisible" title="筛选紧急度" width="380px">
      <el-select v-model="selectedUrgencyFilter" style="width: 100%" clearable placeholder="全部紧急度" popper-class="urgency-select-dropdown">
        <el-option v-for="opt in urgencyOptions" :key="opt.value" :label="opt.label" :value="opt.value">
          <div style="display:flex;align-items:center;justify-content:flex-start;width:100%;padding:2px 0">
            <span :style="{ display:'inline-flex', alignItems:'center', justifyContent:'center', height:'28px', padding:'0 12px', borderRadius:'14px', background: opt.color, color:'#fff', fontSize:'14px', margin:'4px 8px', whiteSpace:'nowrap', boxShadow:'0 2px 6px rgba(0,0,0,0.15)' }" class="urgency-pill">{{ opt.label }}</span>
          </div>
        </el-option>
      </el-select>
      <template #footer>
        <el-button @click="urgencyFilterVisible = false">取消</el-button>
        <el-button type="primary" @click="urgencyFilterVisible = false">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="createVisible" title="新建项目" width="520px" destroy-on-close>
      <el-form :model="form" label-position="top">
        <el-form-item label="项目名称">
          <el-input v-model="form.name" placeholder="请输入项目名称" clearable />
        </el-form-item>
        <el-form-item label="项目描述">
          <el-input v-model="form.description" type="textarea" :rows="4" placeholder="请输入项目描述" />
        </el-form-item>
        <el-form-item label="截止时间">
          <el-date-picker
            v-model="form.deadline"
            type="date"
            placeholder="请选择截止时间"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            placement="bottom"
            style="width:100%"
          />
        </el-form-item>
        <el-form-item label="紧急度">
          <el-select v-model="form.urgency" placeholder="请选择紧急度" style="width:100%" clearable popper-class="urgency-select-dropdown">
            <el-option v-for="opt in urgencyOptions" :key="opt.value" :label="opt.label" :value="opt.value">
              <div style="display:flex;align-items:center;justify-content:flex-start;width:100%;padding:2px 0">
                <span :style="{ display:'inline-flex', alignItems:'center', justifyContent:'center', height:'28px', padding:'0 12px', borderRadius:'14px', background: opt.color, color:'#fff', fontSize:'14px', margin:'4px 8px', whiteSpace:'nowrap', boxShadow:'0 2px 6px rgba(0,0,0,0.15)' }" class="urgency-pill">{{ opt.label }}</span>
              </div>
            </el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="环节选择">
          <el-checkbox-group v-model="form.selectedStages">
            <el-checkbox v-for="s in allStageOptions" :key="s.key" :value="s.key">{{ s.label }}</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="creating" @click="submitCreate">创建</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="deleteVisible" title="批量删除项目" width="360px" destroy-on-close>
      <p style="padding:8px 0">确定要删除选中的 {{ selectedProjects.size }} 个项目吗？此操作不可恢复。</p>
      <template #footer>
        <el-button @click="deleteVisible = false">取消</el-button>
        <el-button type="danger" :loading="deleting" @click="confirmBatchDelete">确认删除</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Filter, Operation, Right, Sort } from '@element-plus/icons-vue';
import { createProject, deleteProject, fetchProjectDetail, fetchProjects, clearAuthToken } from '../api';
import { STAGES, STAGE_LABELS } from '../../../backend/src/constants.js';

const router = useRouter();
const projects = ref([]);
const creating = ref(false);
const createVisible = ref(false);

const form = reactive({
  name: '',
  description: '',
  deadline: '',
  urgency: '',
  selectedStages: []
});

const inProgressProjects = ref(0);
const notStartedProjects = ref(0);
const projectStageMap = ref({});
const projectCompleteDateMap = ref({});
const projectStateMap = ref({});

const idSortOrder = ref('');
const dateSortOrder = ref('');
const activeSortKey = ref('');
const stageFilterVisible = ref(false);
const selectedStageFilter = ref('all');
const quickFilter = ref('all');
const batchDeleteMode = ref(false);
const selectedProjects = ref(new Set());
const deleteVisible = ref(false);
const deleting = ref(false);

const stateColorMap = {
  not_started: '#FF7D00',
  in_progress: '#1677FF',
  completed: '#00B42A'
};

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

const urgencyOptions = [
  { value: 'critical', label: '重要紧急', color: '#F53F3F' },
  { value: 'important', label: '重要不紧急', color: '#FF7D00' },
  { value: 'not_urgent', label: '不重要紧急', color: '#1F84FF' },
  { value: 'low', label: '不重要不紧急', color: '#86909C' }
];

const selectedUrgencyFilter = ref('');
const urgencyFilterVisible = ref(false);

const allStageOptions = STAGES.map((key) => ({
  key,
  label: STAGE_LABELS[key]
}));

const stageColorMap = {
  requirement: '#4E5969',
  design: '#13C2C2',
  development: '#EB2F96',
  backend: '#7B61FF',
  testing: '#597EF7',
  operations: '#0FC6C2'
};

const getStateColor = (projectId) => {
  const state = projectStateMap.value[projectId];
  if (state === 'completed') return '#00B42A';
  const stageKey = Object.keys(stageLabelMap).find(
    (k) => stageLabelMap[k] === projectStageMap.value[projectId]
  );
  return (stageKey && stageColorMap[stageKey]) || '#4E5969';
};

const stageLabelMap = STAGE_LABELS;

const stageOptionsOrder = STAGES;

const stageFilterOptions = [
  { label: '全部环节', value: 'all' },
  ...STAGES.map((key) => ({ label: STAGE_LABELS[key], value: STAGE_LABELS[key] }))
];

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const applyQuickFilter = (type) => {
  quickFilter.value = type;
};

const cycleSort = (current) => {
  if (current === '') return 'asc';
  if (current === 'asc') return 'desc';
  return '';
};

const toggleIdSort = () => {
  idSortOrder.value = cycleSort(idSortOrder.value);
  dateSortOrder.value = '';
  activeSortKey.value = 'id';
};

const toggleDateSort = () => {
  dateSortOrder.value = cycleSort(dateSortOrder.value);
  idSortOrder.value = '';
  activeSortKey.value = 'date';
};

const filteredAndSortedProjects = computed(() => {
  let list = [...projects.value];

  if (quickFilter.value === 'in_progress') {
    list = list.filter((item) => projectStateMap.value[item.id] === 'in_progress');
  } else if (quickFilter.value === 'not_started') {
    list = list.filter((item) => projectStateMap.value[item.id] === 'not_started');
  }

  if (selectedStageFilter.value !== 'all') {
    list = list.filter((item) => projectStageMap.value[item.id] === selectedStageFilter.value);
  }

  if (selectedUrgencyFilter.value) {
    list = list.filter((item) => item.urgency === selectedUrgencyFilter.value);
  }

  if (activeSortKey.value === 'id' && idSortOrder.value) {
    list.sort((a, b) => (idSortOrder.value === 'asc' ? a.id - b.id : b.id - a.id));
  }

  if (activeSortKey.value === 'date' && dateSortOrder.value) {
    list.sort((a, b) => {
      const ta = new Date(projectCompleteDateMap.value[a.id] || a.updated_at).getTime();
      const tb = new Date(projectCompleteDateMap.value[b.id] || b.updated_at).getTime();
      return dateSortOrder.value === 'asc' ? ta - tb : tb - ta;
    });
  }

  // completed projects always go last, sorted by id desc within completed
  list.sort((a, b) => {
    const aCompleted = projectStateMap.value[a.id] === 'completed' ? 1 : 0;
    const bCompleted = projectStateMap.value[b.id] === 'completed' ? 1 : 0;
    if (aCompleted !== bCompleted) return aCompleted - bCompleted;
    if (aCompleted === 1) return b.id - a.id;
    return 0;
  });

  return list;
});

const goDetail = (id) => {
  router.push(`/projects/${id}`);
};

const handleAccountCommand = (command) => {
  if (command !== 'logout') return;
  clearAuthToken();
  router.push('/login');
};

const removeProjectDialogHistory = (projectId) => {
  try {
    const prefix = `ai_dialog_history_${projectId}_`;
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
};

const confirmDelete = async () => {
  if (!deletingId.value) return;
  deleting.value = true;
  try {
    await deleteProject(deletingId.value);
    removeProjectDialogHistory(deletingId.value);
    ElMessage.success('删除成功');
    deleteVisible.value = false;
    deletingId.value = null;
    await loadProjects();
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error.message);
  } finally {
    deleting.value = false;
  }
};

const toggleSelectProject = (projectId) => {
  if (selectedProjects.value.has(projectId)) {
    selectedProjects.value.delete(projectId);
  } else {
    selectedProjects.value.add(projectId);
  }
};

const confirmBatchDelete = async () => {
  if (selectedProjects.value.size === 0) {
    ElMessage.warning('请先选择要删除的项目');
    return;
  }
  deleting.value = true;
  try {
    for (const projectId of selectedProjects.value) {
      await deleteProject(projectId);
      removeProjectDialogHistory(projectId);
    }
    ElMessage.success(`成功删除 ${selectedProjects.value.size} 个项目`);
    deleteVisible.value = false;
    batchDeleteMode.value = false;
    selectedProjects.value.clear();
    await loadProjects();
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error.message);
  } finally {
    deleting.value = false;
  }
};

const loadProjects = async () => {
  const { data } = await fetchProjects();
  projects.value = data;

  const stageMap = {};
  const completeDateMap = {};
  const stateMap = {};
  let progressCount = 0;
  let notStartedCount = 0;

  for (const project of data) {
    const detail = await fetchProjectDetail(project.id);
    const stages = detail.data.stages || [];

    const orderedKeys = stageOptionsOrder;
    const statusByStage = {};
    for (const row of stages) {
      statusByStage[row.stage] = row.status;
    }

    const generatedStage = orderedKeys.find((key) => statusByStage[key] === 'generated');
    const firstUnconfirmedStage = orderedKeys.find((key) => statusByStage[key] !== 'confirmed');

    let currentStageKey = 'requirement';
    if (generatedStage) {
      currentStageKey = generatedStage;
    } else if (firstUnconfirmedStage) {
      currentStageKey = firstUnconfirmedStage;
    }

    const requirementStatus = statusByStage.requirement;
    const operationsStatus = statusByStage.operations;

    if (!requirementStatus || requirementStatus === 'pending') {
      stateMap[project.id] = 'not_started';
      notStartedCount += 1;
    } else if (operationsStatus !== 'confirmed') {
      stateMap[project.id] = 'in_progress';
      progressCount += 1;
    } else {
      stateMap[project.id] = 'completed';
    }

    stageMap[project.id] = stateMap[project.id] === 'completed' ? '已完成' : (stageLabelMap[currentStageKey] || '需求');
    completeDateMap[project.id] = project.deadline || formatDate(project.updated_at);
  }

  inProgressProjects.value = progressCount;
  notStartedProjects.value = notStartedCount;
  projectStageMap.value = stageMap;
  projectCompleteDateMap.value = completeDateMap;
  projectStateMap.value = stateMap;
};

const submitCreate = async () => {
  if (!form.name.trim()) {
    ElMessage.warning('请输入项目名称');
    return;
  }
  if (!form.selectedStages.length) {
    ElMessage.warning('请至少选择一个环节');
    return;
  }

  // 按固定顺序排序选中的环节
  const stageOrder = STAGES;
  const sortedStages = form.selectedStages.slice().sort(
    (a, b) => stageOrder.indexOf(a) - stageOrder.indexOf(b)
  );

  creating.value = true;
  try {
    await createProject({ name: form.name, description: form.description, deadline: form.deadline || '', urgency: form.urgency || '', selected_stages: sortedStages.join(',') });
    ElMessage.success('创建成功');
    createVisible.value = false;
    form.name = '';
    form.description = '';
    form.deadline = '';
    form.selectedStages = [];
    await loadProjects();
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error.message);
  } finally {
    creating.value = false;
  }
};

onMounted(loadProjects);
</script>

<style scoped>
.pl-hero {
  position: relative;
}

.pl-hero-account-wrap {
  position: absolute;
  top: 24px;
  right: 24px;
  z-index: 3;
}

.hero-menu-dropdown {
  display: inline-flex;
}

.hero-account-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.hero-account-avatar {
  background: linear-gradient(135deg, #7b61ff 0%, #5b8cff 100%);
  color: #fff;
  box-shadow: 0 12px 28px rgba(91, 140, 255, 0.22);
}

@media (max-width: 768px) {
  .pl-hero-account-wrap {
    top: 18px;
    right: 18px;
  }
}
</style>
