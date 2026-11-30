# KBBCC — deploy & backup guide (Hostinger VPS KVM 1)

Target: Ubuntu 24.04 on a Hostinger **KVM 1** (1 vCPU, 4 GB RAM), Node 24, PM2, nginx, Let's Encrypt.
MongoDB: Atlas (simplest) or MongoDB on the VPS — only `MONGODB_URI` changes.

## 1. Server basics (once)

```bash
adduser kbbcc && usermod -aG sudo kbbcc            # deploy user; log in as it from now on
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx git ufw
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable

# Node 24 + PM2
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm i -g pm2

# 2 GB swap — `next build` on 4 GB RAM is tight without it
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 2. App + storage folders

```bash
sudo mkdir -p /var/www/kbbcc/storage/media /var/backups/kbbcc
sudo chown -R kbbcc:kbbcc /var/www/kbbcc /var/backups/kbbcc
cd /var/www/kbbcc && git clone https://github.com/sifatbro786/korea-bangladesh-club.git app
cd app && npm ci
```

`MEDIA_DIR` lives **outside** `app/` so a re-clone or deploy never deletes uploads.

## 3. `.env` (copy `.env.example`, then set)

| Variable | Production value |
| --- | --- |
| `SITE_URL` | `https://<real-domain>` (no trailing slash) |
| `MONGODB_URI` / `MONGODB_DB_NAME` | Atlas URI (Network Access: the VPS IP) or `mongodb://USER:PASS@127.0.0.1:27017/?authSource=admin` |
| `AUTH_JWT_SECRET` | new random 48-byte secret — `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `AUTH_COOKIE_SECURE` | empty (auto: true in production) |
| `TRUST_PROXY` | `true` (behind nginx) |
| `MEDIA_DIR` | `/var/www/kbbcc/storage/media` |
| `SMTP_*`, `MAIL_FROM`, `MAIL_INBOX_TO` | Gmail: host `smtp.gmail.com`, port 587, `SMTP_SECURE=false`, a Google **App Password** |
| `ADMIN_SEED_*` | only for the first `db:setup`, then remove `ADMIN_SEED_PASSWORD` |

`chmod 600 .env`.

## 4. Database, build, start

```bash
npm run db:setup          # indexes for every collection + first super admin (safe to re-run)
npm run db:seed-content   # FIRST deploy only — imports /content into MongoDB
npm run build
pm2 start npm --name kbbcc -- start -- -p 3000
pm2 save && pm2 startup   # follow the printed command so it restarts on reboot
```

Run `npm run db:setup` after every deploy that adds a model (it only syncs indexes).

## 5. nginx + SSL

`/etc/nginx/sites-available/kbbcc`:

```nginx
server {
    listen 80;
    server_name example.com www.example.com;

    client_max_body_size 12m;   # image uploads (MEDIA_MAX_UPLOAD_MB ≤ 10)

    # Uploaded images straight from disk (optional — the app serves them too).
    location /media/ {
        alias /var/www/kbbcc/storage/media/;
        add_header Cache-Control "public, max-age=31536000, immutable";
        add_header X-Content-Type-Options nosniff;
        add_header Content-Security-Policy "default-src 'none'; sandbox";
        try_files $uri =404;
    }

    # Old-site URLs with a file extension never reach the app's redirect table — add them here:
    # location = /about-us.html { return 301 /about; }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/kbbcc /etc/nginx/sites-enabled/ && sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d example.com -d www.example.com
```

HSTS is sent by the app automatically once `SITE_URL` starts with `https://`.

## 6. Deploying an update

```bash
cd /var/www/kbbcc/app
git pull && npm ci && npm run db:setup && npm run build && pm2 reload kbbcc
```

## 7. Backups (nightly)

Install the MongoDB Database Tools (`mongodump`) — https://www.mongodb.com/try/download/database-tools — then:

```bash
crontab -e
15 3 * * * /var/www/kbbcc/app/scripts/backup.sh >> /var/log/kbbcc-backup.log 2>&1
```

`scripts/backup.sh` writes `/var/backups/kbbcc/<date>/` with `mongo-kbbcc.archive.gz` + `media.tar.gz` and keeps 14 days
(`KEEP_DAYS`). **Copy them off the server** too (Hostinger snapshot, or `rclone` to Google Drive) — a backup on the
same disk doesn't survive losing the VPS.

Restore:

```bash
mongorestore --uri="$MONGODB_URI" --gzip --archive=/var/backups/kbbcc/<date>/mongo-kbbcc.archive.gz --drop
tar -C /var/www/kbbcc/storage -xzf /var/backups/kbbcc/<date>/media.tar.gz
# then admin dashboard → "Refresh public site" (or pm2 reload kbbcc)
```

## 8. After launch

- Admin → Settings: make sure **"Ask search engines not to index"** is OFF on the live domain; add old-site redirects.
- Admin → Settings → **Send test email**.
- Google Search Console: add the domain, submit `https://<domain>/sitemap.xml`.
- Lighthouse (mobile) on the live URLs; target 90+.
