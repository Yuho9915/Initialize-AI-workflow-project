import { createRouter, createWebHistory } from 'vue-router';
import ProjectList from '../views/ProjectList.vue';
import ProjectDetail from '../views/ProjectDetail.vue';
import AIGenerateEdit from '../views/AIGenerateEdit.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'project-list', component: ProjectList },
    { path: '/projects/:id', name: 'project-detail', component: ProjectDetail },
    { path: '/projects/:id/ai-edit', name: 'ai-generate-edit', component: AIGenerateEdit }
  ]
});

export default router;
