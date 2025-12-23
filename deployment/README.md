# MPB Orbit - A2 VPS Deployment Guide

## 📋 Prerequisites

- A2 VPS hosting with SSH access
- Node.js 18+ (will be installed via NVM)
- Apache with mod_proxy enabled
- PM2 process manager

## 🚀 Quick Deployment

### 1. First-Time Server Setup

SSH into your A2 VPS and run:

```bash
# Upload and run the setup script
scp deployment/setup-server.sh user@your-server.com:~/
ssh user@your-server.com "chmod +x setup-server.sh && ./setup-server.sh"
```

### 2. Configure Environment Variables

Create `.env.local` on your server:

```bash
# On the server
cd ~/public_html/orbit
nano .env.local

# Paste contents from dist/.env.production and update values
```

### 3. Deploy the Application

From your local machine:

```bash
# Edit deploy.sh with your server details first
nano deployment/deploy.sh

# Make executable and run
chmod +x deployment/deploy.sh
./deployment/deploy.sh
```

## 📁 File Structure

```
deployment/
├── .htaccess               # Apache config (copy to public_html)
├── env.production.template # Environment template (rename to .env.local)
├── ecosystem.config.js     # PM2 configuration
├── deploy.sh               # Automated deployment script
├── setup-server.sh         # One-time server setup
└── README.md               # This file
```

## ⚙️ Configuration Files

### .htaccess

The `.htaccess` file configures Apache to:
- Reverse proxy requests to Node.js (port 3000)
- Handle WebSocket connections
- Add security headers
- Enable gzip compression
- Set browser caching rules

**Copy to your Apache document root:**
```bash
cp deployment/.htaccess ~/public_html/.htaccess
```

### ecosystem.config.js

PM2 configuration for process management:
- Auto-restart on crash
- Memory limit monitoring
- Log rotation
- Graceful shutdown

**Update the `cwd` path** to match your deployment directory.

## 🔧 Apache Module Requirements

Ensure these modules are enabled:

```bash
# For A2 VPS with root access:
a2enmod proxy proxy_http proxy_wstunnel rewrite headers expires deflate

# Restart Apache
systemctl restart apache2
```

**For A2 Shared Hosting:** Contact A2 support to enable proxy modules.

## 📝 PM2 Commands

```bash
# Start application
pm2 start ecosystem.config.js --env production

# View logs
pm2 logs orbit

# Monitor
pm2 monit

# Restart
pm2 restart orbit

# Stop
pm2 stop orbit

# Save current process list
pm2 save

# View status
pm2 status
```

## 🔒 SSL Certificate

For HTTPS (required for production):

### Option 1: A2 AutoSSL (cPanel)
- Go to cPanel → SSL/TLS Status
- Enable AutoSSL for your domain

### Option 2: Let's Encrypt (SSH)
```bash
certbot --apache -d orbit.yourdomain.com
```

After SSL is configured, uncomment the HTTPS redirect in `.htaccess`.

## 🩺 Troubleshooting

### Application not loading
```bash
# Check if Node.js process is running
pm2 status

# View application logs
pm2 logs orbit --lines 100

# Check Apache error log
tail -f /var/log/apache2/error.log
```

### 502 Bad Gateway
- Ensure the Node.js app is running on port 3000
- Check if mod_proxy is enabled
- Verify firewall allows localhost:3000

### WebSocket connection failed
- Ensure mod_proxy_wstunnel is enabled
- Check .htaccess WebSocket rules

## 📞 Support

For A2 Hosting issues: support@a2hosting.com
For application issues: Check GitHub repository issues

---

Built with 🚀 by MPB Health

