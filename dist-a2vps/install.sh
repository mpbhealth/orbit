#!/bin/bash
# ==============================================================================
# MPB ORBIT - Installation Script for A2 VPS
# ==============================================================================
# Run this after uploading files to your server
# ==============================================================================

set -e

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║           MPB ORBIT - A2 VPS INSTALLATION                    ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Installing via NVM..."
    curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
    export NVM_DIR="$HOME/.nvm"
    [ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
    nvm install 20
    nvm use 20
fi

echo "✓ Node.js: $(node -v)"
echo "✓ npm: $(npm -v)"

# Install PM2 if not present
if ! command -v pm2 &> /dev/null; then
    echo "Installing PM2..."
    npm install -g pm2
fi
echo "✓ PM2 installed"

# Create logs directory
mkdir -p logs

# Install dependencies
echo ""
echo "Installing dependencies (production only)..."
npm ci --production

# Check for .env.local
if [ ! -f ".env.local" ]; then
    echo ""
    echo "⚠️  WARNING: .env.local not found!"
    echo "   Copy env.production.template to .env.local and fill in your values:"
    echo "   cp env.production.template .env.local"
    echo "   nano .env.local"
    echo ""
fi

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║              INSTALLATION COMPLETE! 🚀                       ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""
echo "Next steps:"
echo "  1. Configure environment: cp env.production.template .env.local"
echo "  2. Edit your settings:    nano .env.local"
echo "  3. Copy .htaccess:        cp .htaccess ~/public_html/.htaccess"
echo "  4. Start the app:         ./start.sh"
echo ""

