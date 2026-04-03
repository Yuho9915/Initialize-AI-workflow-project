module.exports = {
  apps: [
    {
      name: 'ai-workflow-backend',
      cwd: 'd:/new/1/ai-workflow-platform/backend',
      script: 'src/index.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production'
      },
      out_file: 'd:/new/1/ai-workflow-platform/backend/logs/out.log',
      error_file: 'd:/new/1/ai-workflow-platform/backend/logs/error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    }
  ]
};
