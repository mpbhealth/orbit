================================================================================
                    MPB ORBIT - A2 VPS DEPLOYMENT
================================================================================

QUICK START
-----------

1. Upload this entire folder to your A2 VPS:
   scp -r dist-a2vps/* user@your-a2-server.com:~/public_html/orbit/

2. SSH into your server:
   ssh user@your-a2-server.com
   cd ~/public_html/orbit

3. Run the installer:
   chmod +x install.sh start.sh
   ./install.sh

4. Configure your environment:
   cp env.production.template .env.local
   nano .env.local
   (Fill in your Supabase credentials)

5. Copy .htaccess to your Apache document root:
   cp .htaccess ~/public_html/.htaccess

6. Enable Apache proxy modules (requires sudo):
   sudo a2enmod proxy proxy_http proxy_wstunnel rewrite headers
   sudo systemctl restart apache2

7. Start the application:
   ./start.sh


REQUIRED ENVIRONMENT VARIABLES
------------------------------

NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_APP_URL=https://your-domain.com


COMMON COMMANDS
---------------

Start app:      pm2 start ecosystem.config.js --env production
Stop app:       pm2 stop orbit
Restart app:    pm2 restart orbit
View logs:      pm2 logs orbit
Monitor:        pm2 monit
Status:         pm2 status


TROUBLESHOOTING 403 FORBIDDEN
-----------------------------

1. Check if app is running:
   pm2 status
   curl http://localhost:3000

2. Check Apache proxy modules:
   apache2ctl -M | grep proxy

3. Enable proxy modules:
   sudo a2enmod proxy proxy_http proxy_wstunnel
   sudo systemctl restart apache2

4. Check Apache error log:
   sudo tail -50 /var/log/apache2/error.log


TROUBLESHOOTING 502 BAD GATEWAY
-------------------------------

1. App not running - start it:
   pm2 start ecosystem.config.js --env production

2. Wrong port - verify port 3000:
   Check ecosystem.config.js PORT setting

3. Check app logs:
   pm2 logs orbit --lines 100


================================================================================
                    Built with 🚀 by MPB Health
================================================================================

