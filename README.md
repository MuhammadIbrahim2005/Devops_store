# Ibrahimos: Magento 2.4.7 + React Storefront (Docker Compose)

A complete headless store that runs with Docker Compose on a single server.

- **Magento 2.4.7** is the backend: products, images, categories, reviews and the admin panel.
- **React storefront** is served at `/store/` and reads everything live from Magento's GraphQL API.
- **Codelinx landing page** is served at `/landing/`.

**Stack:** Nginx 1.25 · PHP 8.3-FPM · MariaDB 10.6 · OpenSearch 2.12 · Redis 7.2 · Mailpit (test email) · React 18 + Vite

```
Browser ──► nginx :80 ─┬─ /store/          ──► store container (React)
                       ├─ /graphql         ──► Magento
                       ├─ /admin_codelinx  ──► Magento admin
                       ├─ /landing/        ──► Codelinx landing page
                       └─ /                ──► Magento storefront
```

React and Magento share one domain, so there are no CORS problems.

---

## Quick start (read this first)

1. Create a server with **8 GB RAM, 30 GB+ disk, Ubuntu 22.04/24.04**, with **port 80** open (section 1).
2. Install Docker (section 2).
3. Clone the repo, create `.env`, set the kernel setting (section 3).
4. Run `./setup.sh` and wait 25-45 minutes (section 4).
5. If it stops with a version or security error, apply the **Version fixes** (section 5).
6. Add categories and products in the admin (section 7). Open `http://YOUR_SERVER_IP/store/`.

You do **not** need Node.js, npm or Magento Marketplace keys. The install uses the free Mage-OS mirror, and the React app builds inside Docker.

---

## 1. Server requirements

| Item | Minimum | Notes |
|---|---|---|
| RAM | **8 GB** (AWS `m7i-flex.large` or `t3.large`) | 1 GB machines (t2/t3.micro) **cannot** run Magento. The install gets killed. |
| Disk | **30 GB+** (we used 60 GB) | Docker images, Magento and the database |
| OS | Ubuntu 22.04 / 24.04 or newer | |
| Open ports | **80** (required), 8025 (mail viewer, optional) | AWS: Security Group → Inbound rules. Open 8025 only to your own IP. |

**AWS checklist**
1. Launch an EC2 instance: Ubuntu, `t3.large` or bigger, 30-60 GB disk.
2. Security Group inbound rules: SSH (22) from your IP, HTTP (80) from anywhere.
3. Note the **public IPv4 address**. You will use it as `YOUR_SERVER_IP` below.
4. Connect: `ssh -i your-key.pem ubuntu@YOUR_SERVER_IP`

---

## 2. Install Docker (once per server)

```bash
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 git
sudo usermod -aG docker $USER && newgrp docker
docker compose version          # must print a version number
```

OpenSearch needs a kernel setting. Make it permanent:

```bash
echo "vm.max_map_count=262144" | sudo tee /etc/sysctl.d/99-magento.conf && sudo sysctl --system
```

---

## 3. Get the project and configure it

```bash
git clone https://github.com/MuhammadIbrahim2005/Devops_store.git magento
cd magento
cp .env.example .env
nano .env
```

In `.env`, change these values:

| Variable | What to set |
|---|---|
| `BASE_URL` | `http://YOUR_SERVER_IP/` (keep the trailing slash) |
| `DB_ROOT_PASSWORD`, `DB_PASSWORD` | Strong passwords |
| `ADMIN_PASSWORD` | A strong password (needs letters and numbers) |
| `ADMIN_EMAIL` | Your email |
| `ADMIN_URI` | The admin path, default `admin_codelinx` |

`MAGENTO_PUBLIC_KEY` and `MAGENTO_PRIVATE_KEY` can stay as placeholders, because the mirror needs no keys. Save with `Ctrl+O`, `Enter`, `Ctrl+X`.

Before running the installer, check that the fixes from section 5 are already in the script:

```bash
grep -n "mirror.mage-os" setup.sh
grep -n "NO_SECURITY_BLOCKING" setup.sh
```

If **both** commands print a line, skip section 5. If either prints nothing, do section 5 before section 4.

---

## 4. Run the installer

```bash
chmod +x setup.sh
screen -S magento          # keeps it running if SSH drops. Detach: Ctrl+A then D. Return: screen -r magento
./setup.sh
```

This takes **25-45 minutes**. It builds the containers, downloads Magento, installs it, builds production files and builds the React store. When it ends you get:

| What | URL |
|---|---|
| **React storefront** | `http://YOUR_SERVER_IP/store/` |
| Magento storefront | `http://YOUR_SERVER_IP/` |
| Admin | `http://YOUR_SERVER_IP/admin_codelinx` |
| GraphQL API | `http://YOUR_SERVER_IP/graphql` |
| Landing page | `http://YOUR_SERVER_IP/landing/` |
| Mail viewer | `http://YOUR_SERVER_IP:8025` |

Log in to the admin with `ADMIN_USER` and `ADMIN_PASSWORD` from `.env`, then change the password.

---

## 5. Version fixes (run only if section 4 failed or section 3's check printed nothing)

Magento's dependencies move, so a fresh install can fail on the package source or on a security-advisory check. There are two fixes. Run them **in order**, from the project folder.

### Fix A: use the free Mage-OS mirror (no Marketplace keys)

Symptom: the installer asks for Magento keys, or cannot reach `repo.magento.com`.

```bash
cd ~/magento && sed -i 's#--repository-url=https://repo.magento.com/ magento/project-community-edition=2.4.7#--repository-url=https://mirror.mage-os.org/ "magento/project-community-edition:>=2.4.7 <2.4.8"#' setup.sh && grep -n "mirror.mage-os" setup.sh && sudo sysctl -w vm.max_map_count=262144 && ./setup.sh
```

The `grep` must print a line containing `mirror.mage-os`. If it prints nothing, the script looks different from what the command expects. Open `setup.sh`, find the `composer create-project` line and edit it by hand.

### Fix B: allow packages that Composer's security check blocks

Symptom: an error like `league/flysystem ... affected by security advisories`. Newer Composer refuses every package version Magento 2.4.7 allows.

```bash
cd ~/magento && sed -i 's#exec -T phpfpm composer create-project#exec -T -e COMPOSER_NO_SECURITY_BLOCKING=1 phpfpm composer create-project#' setup.sh && grep -n "NO_SECURITY_BLOCKING" setup.sh && docker compose exec -T phpfpm rm -rf /tmp/m2 && ./setup.sh
```

The `rm -rf /tmp/m2` clears the half-downloaded project from the failed attempt, so the retry starts clean.

This is acceptable for development and testing. Before a real launch, read the advisory and watch for newer Magento patches.

If a fix command's `grep` prints nothing, the text was already changed (or the script differs), so do not run it again. Check with `grep -n "create-project" setup.sh` to see the current line.

**If setup.sh stops partway:** read the last error lines, fix the cause (see section 10) and run `./setup.sh` again. The download step is skipped once Magento's files exist. Last resort for a corrupted install: `docker compose down -v` deletes the database and search volumes, then run `./setup.sh` again. This erases all store data.

---

## 6. Project structure

```
.
├── docker-compose.yml        # all services, including `store` (React)
├── setup.sh                  # download + install + build, run once
├── .env.example              # copy to .env
├── php/Dockerfile, magento.ini
├── nginx/default.conf        # production config + the /store/ route
├── store/                    # the React storefront
│   ├── Dockerfile            # npm install + build, then serves the files
│   ├── nginx.conf            # static server for the React build
│   ├── package.json, vite.config.js, index.html
│   └── src/
│       ├── main.jsx          # entry point
│       ├── App.jsx           # pages, pixel animation, scrolling words
│       ├── components.jsx    # product card, image slider, reviews, review form
│       ├── api.js            # all Magento GraphQL queries and the review mutation
│       ├── hooks.js          # data loading and routing
│       └── styles.css        # all styling
└── bbbbbbbb/                 # Magento lives here (created by setup.sh, not in git)
    └── pub/landing/index.html   # Codelinx landing page
```

---

## 7. Add content (the storefront is empty at first)

The React store shows only what exists in Magento. Do this once after the install.

### Categories
Admin → **Catalog → Categories**. Create categories **under "Default Category"** (for example Shirts, Jackets, Hoodies, Glasses, Watches). The "Shop by type" tiles show the categories directly under it.

### Products
Admin → **Catalog → Products → Add Product**. Each product needs:
- **Enable Product** = Yes
- **Visibility** = Catalog, Search
- A **category**, a **price** and a **quantity**
- Pictures under **Images and Videos**. The first is the base image, and every extra picture becomes a slide in the product page slider.

### Reviews
1. **Stores → Configuration → Catalog → Catalog → Product Reviews** → *Allow Guests to Write Reviews* = **Yes**.
2. **Stores → Rating** → add at least one rating (for example "Quality"). Make it active and visible in the default store view.
3. Visitors write reviews on the product page. A review appears on the site only after you approve it in **Marketing → Reviews**.

### Refresh the indexes

```bash
docker compose exec phpfpm bin/magento indexer:reindex
docker compose exec phpfpm bin/magento cache:flush
```

Open `http://YOUR_SERVER_IP/store/`. New products and images appear with no code change.

---

## 8. The React storefront

### How it works
- Products, categories, image galleries, ratings and reviews come from Magento's GraphQL endpoint `/graphql`.
- Reviews are saved back with the `createProductReview` mutation.
- The app lives under `/store/`. `store/vite.config.js` sets `base: "/store/"`, and `nginx/default.conf` forwards `/store/` to the `store` container.
- Pages use hash routing (`#/shop`, `#/product/<url-key>`), so no extra server rules are needed.

### Pages

| Page | Content |
|---|---|
| Home | Animated pixel hero, scrolling word strip, "Shop by type" tiles, best-selling products, latest reviews, call to action |
| Shop | All products, or one category |
| Product | Image slider with arrows and thumbnails, price, description, rating, reviews, "Write a review" form |

### Where to change things

| To change | Edit |
|---|---|
| Hero text, sections, scrolling words (`WORDS`) | `store/src/App.jsx` |
| Pixel animation colors (`PINK`, `SOFT`) | `store/src/App.jsx` |
| Colors, fonts, spacing | `store/src/styles.css` (`:root` variables) |
| What data is requested from Magento | `store/src/api.js` |
| Review form, slider, product card | `store/src/components.jsx` |
| The `/store/` URL prefix | `store/vite.config.js` and `nginx/default.conf` |

### Rebuild after a change

```bash
docker compose up -d --build store
```

Then hard refresh the browser (Ctrl+Shift+R). Only the store container is rebuilt.

### Run the frontend locally without Docker (needs Node 20+)

```bash
cd store && npm install
MAGENTO_URL=http://YOUR_SERVER_IP npm run dev      # open http://localhost:5173/store/
```

### Test the API

```bash
curl -s -X POST http://localhost/graphql -H "Content-Type: application/json" \
  -d '{"query":"{ products(search:\"shirt\"){ items{ name sku } } }"}'
```

### If `/store/` returns 404 or 502 after cloning

`docker-compose.yml` needs a `store` service (`build: ./store`) and `nginx` must depend on it. `nginx/default.conf` needs this block before `location / {`:

```nginx
location = /store { return 301 /store/; }
location ^~ /store/ {
    proxy_pass http://store:80/;
    proxy_set_header Host $host;
}
```

Then run `docker compose up -d --build store && docker compose restart nginx`.

---

## 9. Useful commands

```bash
docker compose ps                                   # status of all containers
docker compose logs -f nginx phpfpm store           # live logs
docker compose exec phpfpm bin/magento cache:flush
docker compose exec phpfpm bin/magento indexer:status
docker compose exec phpfpm bin/magento indexer:reindex
docker compose down                                 # stop (data kept)
docker compose up -d                                # start again
docker compose down -v                              # stop AND DELETE database/search data
```

Create a new admin user:

```bash
docker compose exec phpfpm bin/magento admin:user:create --admin-user=admin2 \
  --admin-password='ChangeMe@2026' --admin-email=you@example.com --admin-firstname=A --admin-lastname=B
```

### After changing a Magento theme or module (production mode)

```bash
docker compose exec phpfpm bash -c "bin/magento setup:upgrade && bin/magento setup:di:compile && bin/magento setup:static-content:deploy -f en_US && bin/magento cache:flush && chown -R www-data:www-data pub var generated"
```

For active development, run `bin/magento deploy:mode:set developer`, change `set $MAGE_MODE production;` to `developer` in `nginx/default.conf`, then `docker compose restart nginx`.

---

## 10. Troubleshooting

| # | Problem | Cause | Fix |
|---|---|---|---|
| 1 | `unknown shorthand flag: 'd' in -d` | Docker Compose plugin missing | `sudo apt-get install -y docker-compose-v2` |
| 2 | Install asks for Magento keys | `repo.magento.com` needs Marketplace keys | Apply **Fix A** (section 5) |
| 3 | Install stops silently after "Loading composer repositories" | Server ran out of memory (e.g. 908 MB) | Use an 8 GB instance, then re-run `./setup.sh` |
| 4 | `league/flysystem ... affected by security advisories` | Composer blocks every version Magento 2.4.7 allows | Apply **Fix B** (section 5) |
| 5 | OpenSearch container keeps restarting | Kernel setting missing | `sudo sysctl -w vm.max_map_count=262144` (permanent version in section 2) |
| 6 | Admin looks like plain unstyled links | Production URLs contain `/static/versionNNN/...` | nginx rule `rewrite ^/static/version[0-9]*/(.*)$ /static/$1 last;` (already in `nginx/default.conf`) |
| 7 | Dashboard spinner never stops (developer mode) | Static files built on the fly return 404 | Use production mode (the default here) |
| 8 | Product exists but "Salable Quantity: 0" or category says "We can't find products" | Indexes not built | `bin/magento indexer:set-mode realtime` and `bin/magento indexer:reindex` |
| 9 | Disk looks full after resizing in AWS | Linux partition not grown | `sudo growpart /dev/nvme0n1 1 && sudo resize2fs /dev/nvme0n1p1` |
| 10 | React page says "Couldn't reach the store" | `/graphql` not answering or `/store/` misconfigured | Open `http://YOUR_IP/graphql`. Check `docker compose logs phpfpm nginx store` |
| 11 | React lists are empty | Product disabled, not visible, no category or stale index | Check section 7, then reindex |
| 12 | "Shop by type" tiles missing | Categories are not under "Default Category" | Move them there |
| 13 | 502 on `/store/` | The `store` container is down | `docker compose up -d --build store`, then `docker compose logs store` |
| 14 | Old design after a rebuild | Browser cache | Hard refresh (Ctrl+Shift+R) |
| 15 | A posted review does not appear | Needs approval | Marketing → Reviews → approve |
| 16 | Product images do not load | `BASE_URL` is not the address visitors use | Set `BASE_URL` in `.env` to your IP or domain, then `bin/magento cache:flush` |

---

## 11. Backups

Product data lives in the Docker volume `db_data`. Uploaded product images live in `bbbbbbbb/pub/media/`. Neither is stored in git. Back both up:

```bash
docker compose exec -T db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' > backup.sql
tar czf media-backup.tgz bbbbbbbb/pub/media
```

---

## 12. Security checklist before going public

- Change every password in `.env` (database, admin) and change the admin path (`ADMIN_URI`).
- Never open ports 3306 (database) or 9200 (OpenSearch). Keep 8025 limited to your IP, or remove it.
- Use a domain and HTTPS (Caddy, Traefik or certbot), then set `BASE_URL=https://yourdomain/`.
- Re-enable admin two-factor authentication: `bin/magento module:enable Magento_AdminAdobeImsTwoFactorAuth Magento_TwoFactorAuth`.
- Set up Magento cron (needed for emails and scheduled jobs).
- Never commit `.env`. It is in `.gitignore`.
- Never share admin URLs that contain a secret key.
- Keep guest review approval on, because the review form is public.
- `COMPOSER_NO_SECURITY_BLOCKING` (Fix B) is for development. Review it before launch.
