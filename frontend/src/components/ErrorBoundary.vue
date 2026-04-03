<template>
  <div v-if="hasError" class="error-boundary">
    <div class="error-boundary-inner">
      <div class="error-icon">⚠️</div>
      <h3>页面出现了一点小问题</h3>
      <p>{{ errorMsg }}</p>
      <button class="retry-btn" @click="reset">点击重试</button>
    </div>
  </div>
  <slot v-else />
</template>

<script setup>
import { ref, onErrorCaptured } from 'vue';

const hasError = ref(false);
const errorMsg = ref('');

onErrorCaptured((err) => {
  hasError.value = true;
  errorMsg.value = err?.message || '未知错误，请刷新页面重试';
  console.error('[ErrorBoundary]', err);
  return false;
});

const reset = () => {
  hasError.value = false;
  errorMsg.value = '';
  window.location.reload();
};
</script>

<style scoped>
.error-boundary {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  background: #f5f7fa;
}

.error-boundary-inner {
  text-align: center;
  padding: 48px 40px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 4px 24px rgba(0,0,0,0.08);
  max-width: 400px;
}

.error-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

h3 {
  font-size: 20px;
  font-weight: 700;
  color: #1d2233;
  margin-bottom: 8px;
}

p {
  font-size: 14px;
  color: #7a87a8;
  margin-bottom: 24px;
}

.retry-btn {
  padding: 10px 28px;
  background: #3a6ad4;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 15px;
  cursor: pointer;
  transition: background 0.15s;
}

.retry-btn:hover {
  background: #2a56c0;
}
</style>
