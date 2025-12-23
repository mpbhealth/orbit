#!/bin/bash

# ==============================================================================
# MPB ORBIT - A2 VPS Server Setup Script
# ==============================================================================
# Run this ONCE on your A2 VPS to set up the server environment
# Usage: ssh your-server "bash -s" < setup-server.sh
# ==============================================================================

set -e

# Configuration (UPDATE THESE)
APP_DIR="/home/yourusername/public_html/orbit"
NODE_VERSION="20"  # LTS version

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║           MPB ORBIT - A2 VPS SERVER SETUP                    ║"
echo "╚══════════════════════════════════════════════════════════════╝"

# Step 1: Install/Update Node.js via NVM
echo "[1/5] Setting up Node.js..."
if [ ! -d "$HOME/.nvm" ]; then
    curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
fi

export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

nvm install $NODE_VERSION
nvm use $NODE_VERSION
nvm alias default $NODE_VERSION

echo "Node.js version: $(node -v)"
echo "npm version: $(npm -v)"

# Step 2: Install PM2 globally
echo "[2/5] Installing PM2 process manager..."
npm install -g pm2

# Step 3: Create application directory
echo "[3/5] Setting up application directory..."
mkdir -p $APP_DIR
mkdir -p $APP_DIR/logs
cd $APP_DIR

# Step 4: Setup PM2 startup
echo "[4/5] Configuring PM2 startup..."
pm2 startup
echo "Run the command above if PM2 startup isn't configured yet"

# Step 5: Create .htaccess in public_html root if needed
echo "[5/5] Setup complete!"

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                    NEXT STEPS                                ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""
echo "1. Copy your .env.local file to: $APP_DIR/.env.local"
echo "2. Copy .htaccess to your Apache document root"
echo "3. Enable Apache modules:"
echo "   a2enmod proxy proxy_http proxy_wstunnel rewrite headers"
echo "4. Run the deploy.sh script from your local machine"
echo ""
echo "For A2 Hosting with cPanel:"
echo "- Use File Manager to upload .htaccess"
echo "- Or SSH and copy: cp dist/.htaccess ~/public_html/"
echo ""

