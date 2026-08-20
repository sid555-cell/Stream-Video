module.exports = {
  apps: [
    {
      name: 'streamwave',
      script: 'node_modules/.bin/next',
      args: 'start',
      instances: 1, // Single instance is highly recommended when using SQLite to avoid db write locking
      exec_mode: 'fork',
      watch: false,
      max_memory_restart: '1G',
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000
      }
    }
  ]
};
