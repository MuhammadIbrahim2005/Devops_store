FROM php:8.3-fpm

RUN apt-get update && apt-get install -y --no-install-recommends \
    git unzip curl mariadb-client libfreetype6-dev libjpeg62-turbo-dev libpng-dev libwebp-dev \
    libzip-dev libxml2-dev libxslt1-dev libicu-dev libsodium-dev libonig-dev \
 && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
 && docker-php-ext-install -j"$(nproc)" bcmath gd intl mysqli opcache pdo_mysql soap sockets xsl zip sodium pcntl \
 && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
COPY magento.ini /usr/local/etc/php/conf.d/magento.ini

WORKDIR /var/www/html
