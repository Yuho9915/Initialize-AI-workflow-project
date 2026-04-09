import { createRouter, createWebHistory } from 'vue-router';
import ProjectList from '../views/ProjectList.vue';
import ProjectDetail from '../views/ProjectDetail.vue';
import AIGenerateEdit from '../views/AIGenerateEdit.vue';
import Login from '../views/Login.vue';
import { isLoggedIn } from '../api';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: Login },
    { path: '/', name: 'project-list', component: ProjectList },
    { path: '/projects/:id', name: 'project-detail', component: ProjectDetail },
    { path: '/projects/:id/ai-edit', name: 'ai-generate-edit', component: AIGenerateEdit }
  ]
});

router.beforeEach((to, _from, next) => {
  const loggedIn = isLoggedIn();

  if (to.path === '/login') {
    if (loggedIn) {
      next('/');
      return;
    }
    next();
    return;
  }

  if (!loggedIn) {
    next('/login');
    return;
  }

  next();
});

export default router;
