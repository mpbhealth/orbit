/**
 * PM2 Ecosystem Configuration for MPB Orbit
 * A2 VPS Deployment
 * 
 * Usage:
 *   pm2 start ecosystem.config.js --env production
 *   pm2 restart orbit
 *   pm2 logs orbit
 *   pm2 monit
 */

module.exports = {
  apps: [
    {
      // Application name
      name: "orbit",
      
      // Start script
      script: "npm",
      args: "start",
      
      // Working directory (update to your deployment path)
      cwd: "/home/yourusername/public_html/orbit",
      
      // Environment variables
      env: {
        NODE_ENV: "development",
        PORT: 3000,
      },
      env_production: {
        NODE_ENV: "production",
        PORT: 3000,
      },
      
      // Process management
      instances: 1,                    // Number of instances (use 'max' for cluster mode)
      exec_mode: "fork",               // Use 'cluster' for load balancing
      autorestart: true,               // Auto restart on crash
      watch: false,                    // Don't watch files in production
      max_memory_restart: "500M",      // Restart if memory exceeds 500MB
      
      // Logging
      log_file: "./logs/orbit-combined.log",
      out_file: "./logs/orbit-out.log",
      error_file: "./logs/orbit-error.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      merge_logs: true,
      
      // Restart behavior
      min_uptime: "10s",               // Minimum uptime before considered started
      max_restarts: 10,                // Max restarts within min_uptime
      restart_delay: 4000,             // Delay between restarts (4 seconds)
      
      // Graceful shutdown
      kill_timeout: 5000,              // Time to wait for graceful shutdown
      listen_timeout: 8000,            // Time to wait for app to listen
      
      // Startup
      wait_ready: true,                // Wait for process.send('ready')
    },
  ],
};

