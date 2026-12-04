#!/usr/bin/env bash
set -euo pipefail
set -a; source .env; set +a

mkdir -p bbbbbbbb
docker compose up -d --build db redis opensearch mailpit phpfpm nginx

echo "Waiting for database..."
until docker compose exec -T db healthcheck.sh --connect --innodb_initialized >/dev/null 2>&1; do sleep 5; done

if [ ! -f bbbbbbbb/composer.json ]; then
  echo "Downloading Magento 2.4.7 (takes several minutes)..."
  docker compose exec -T -e COMPOSER_NO_SECURITY_BLOCKING=1 phpfpm composer create-project \
    --repository-url=https://mirror.mage-os.org/ "magento/project-community-edition:>=2.4.7 <2.4.8" /tmp/m2 --no-interaction
  docker compose exec -T phpfpm bash -c "shopt -s dotglob && cp -a /tmp/m2/* /var/www/html/ && rm -rf /tmp/m2"
fi

echo "Waiting for OpenSearch..."
until docker compose exec -T phpfpm curl -sf http://opensearch:9200 >/dev/null; do sleep 5; done

docker compose exec -T phpfpm bin/magento setup:install \
  --base-url="${BASE_URL}" \
  --db-host=db --db-name="${DB_NAME}" --db-user="${DB_USER}" --db-password="${DB_PASSWORD}" \
  --admin-firstname="${ADMIN_FIRSTNAME}" --admin-lastname="${ADMIN_LASTNAME}" \
  --admin-email="${ADMIN_EMAIL}" --admin-user="${ADMIN_USER}" --admin-password="${ADMIN_PASSWORD}" \
  --backend-frontname="${ADMIN_URI}" \
  --language=en_US --currency=USD --timezone=Asia/Karachi --use-rewrites=1 \
  --search-engine=opensearch --opensearch-host=opensearch --opensearch-port=9200 \
  --opensearch-index-prefix=magento2 --opensearch-timeout=15 \
  --session-save=redis --session-save-redis-host=redis --session-save-redis-db=2 \
  --cache-backend=redis --cache-backend-redis-server=redis --cache-backend-redis-db=0 \
  --page-cache=redis --page-cache-redis-server=redis --page-cache-redis-db=1

docker compose exec -T phpfpm bin/magento module:disable Magento_AdminAdobeImsTwoFactorAuth Magento_TwoFactorAuth
docker compose exec -T phpfpm bin/magento deploy:mode:set developer
docker compose exec -T phpfpm bin/magento setup:upgrade
docker compose exec -T phpfpm bin/magento cache:flush
docker compose exec -T phpfpm chown -R www-data:www-data /var/www/html/var /var/www/html/pub /var/www/html/generated /var/www/html/app/etc

echo "Done. Store: ${BASE_URL}  Admin: ${BASE_URL}${ADMIN_URI}  Mail UI: http://${BASE_URL#http://}:8025"
