<template>
  <div class="login-page">
    <div class="login-card ui-card">
      <p class="login-kicker">AI WORKFLOW STUDIO</p>
      <h1>欢迎登录</h1>
      <p class="login-sub">请输入演示账号进入项目工作台</p>

      <el-form :model="form" label-position="top" @submit.prevent>
        <el-form-item label="用户名">
          <el-input v-model="form.username" placeholder="请输入用户名" clearable />
        </el-form-item>
        <el-form-item label="密码">
          <el-input v-model="form.password" type="password" show-password placeholder="请输入密码" clearable @keyup.enter="handleLogin" />
        </el-form-item>
        <el-button type="primary" class="login-btn" :loading="loading" @click="handleLogin">登录</el-button>
      </el-form>

      <p class="login-hint">演示账号：admin / 123456</p>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { login, saveAuthToken } from '../api';

const router = useRouter();
const loading = ref(false);
const form = reactive({
  username: 'admin',
  password: '123456'
});

const handleLogin = async () => {
  if (!form.username.trim() || !form.password.trim()) {
    ElMessage.warning('请输入用户名和密码');
    return;
  }

  loading.value = true;
  try {
    const { data } = await login({ username: form.username, password: form.password });
    saveAuthToken(data.token || 'demo-auth-token');
    ElMessage.success('登录成功');
    router.push('/');
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || '账号密码错误');
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.login-card {
  width: min(420px, 100%);
  padding: 32px;
}

.login-kicker {
  margin: 0 0 8px;
  font-size: 12px;
  letter-spacing: 0.24em;
  color: #7b61ff;
}

.login-card h1 {
  margin: 0;
  font-size: 32px;
}

.login-sub {
  margin: 10px 0 24px;
  color: #667085;
}

.login-btn {
  width: 100%;
}

.login-hint {
  margin: 16px 0 0;
  color: #98a2b3;
  font-size: 13px;
}
</style>
