#!/bin/bash

# ==============================================================================
# MPB ORBIT - Deployment Script for A2 VPS
# ==============================================================================
# Usage: ./deploy.sh
# ==============================================================================

set -e  # Exit on any error

# Configuration (UPDATE THESE FOR YOUR SERVER)
DEPLOY_USER="yourusername"
DEPLOY_HOST="your-a2-server.com"
DEPLOY_PATH="/home/$DEPLOY_USER/public_html/orbit"
REPO_URL="git@github.com:yourusername/orbit.git"
BRANCH="main"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

echo -e "${CYAN}"
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║              MPB ORBIT - A2 VPS DEPLOYMENT                   ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo -e "${NC}"

# Step 1: Build locally
echo -e "${YELLOW}[1/5] Building application locally...${NC}"
npm run build

# Step 2: Create deployment package
echo -e "${YELLOW}[2/5] Creating deployment package...${NC}"
DEPLOY_ARCHIVE="orbit-deploy-$(date +%Y%m%d-%H%M%S).tar.gz"

# Files to deploy
tar -czf $DEPLOY_ARCHIVE \
    .next \
    public \
    package.json \
    package-lock.json \
    next.config.mjs \
    deployment/.htaccess \
    deployment/ecosystem.config.js

echo -e "${GREEN}Created: $DEPLOY_ARCHIVE${NC}"

# Step 3: Upload to server
echo -e "${YELLOW}[3/5] Uploading to server...${NC}"
scp $DEPLOY_ARCHIVE $DEPLOY_USER@$DEPLOY_HOST:$DEPLOY_PATH/

# Step 4: Deploy on server
echo -e "${YELLOW}[4/5] Deploying on server...${NC}"
ssh $DEPLOY_USER@$DEPLOY_HOST << EOF
    cd $DEPLOY_PATH
    
    # Backup current deployment
    if [ -d ".next" ]; then
        echo "Backing up current deployment..."
        mv .next .next.backup-\$(date +%Y%m%d-%H%M%S) 2>/dev/null || true
    fi
    
    # Extract new deployment
    echo "Extracting new deployment..."
    tar -xzf $DEPLOY_ARCHIVE
    
    # Install production dependencies
    echo "Installing dependencies..."
    npm ci --production
    
    # Restart application with PM2
    echo "Restarting application..."
    pm2 restart ecosystem.config.js --env production || pm2 start ecosystem.config.js --env production
    
    # Cleanup
    rm $DEPLOY_ARCHIVE
    
    # Keep only last 3 backups
    ls -dt .next.backup-* 2>/dev/null | tail -n +4 | xargs rm -rf 2>/dev/null || true
    
    echo "Deployment complete!"
EOF

# Step 5: Cleanup local archive
echo -e "${YELLOW}[5/5] Cleaning up...${NC}"
rm $DEPLOY_ARCHIVE

echo -e "${GREEN}"
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║              DEPLOYMENT SUCCESSFUL! 🚀                       ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo -e "${NC}"
echo -e "Your app is now live at: ${CYAN}https://orbit.yourdomain.com${NC}"

