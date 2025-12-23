#!/bin/bash
# ==============================================================================
# MPB ORBIT - Start Script for A2 VPS
# ==============================================================================

echo "Starting MPB Orbit..."

# Load NVM if available
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

# Start with PM2
pm2 start ecosystem.config.js --env production

echo "✓ MPB Orbit started!"
echo ""
pm2 status

