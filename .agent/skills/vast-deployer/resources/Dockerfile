# Build Stage
FROM php:8.4-fpm-alpine as build

WORKDIR /var/www/html

# Install system dependencies
RUN apk add --no-cache \
    zip \
    unzip \
    git \
    curl \
    libpng-dev \
    oniguruma-dev \
    libxml2-dev \
    nodejs \
    npm \
    python3 \
    py3-pip \
    python3-dev \
    build-base \
    gmp-dev \
    cmake

# Create virtual environment and install blspy
RUN python3 -m venv /var/www/html/.venv && \
    /var/www/html/.venv/bin/pip install --upgrade pip && \
    /var/www/html/.venv/bin/pip install blspy

# Install PHP extensions
RUN docker-php-ext-install pdo_mysql mbstring exif pcntl bcmath gd

# Install Composer
COPY --from=composer:latest /usr/bin/composer /usr/bin/composer

# Copy application code
COPY . .

# Install PHP dependencies
RUN composer install --no-dev --optimize-autoloader

# Install Node dependencies and build assets
RUN npm install && npm run build

# Production Stage
FROM php:8.4-fpm-alpine

WORKDIR /var/www/html

# Install system dependencies
RUN apk add --no-cache \
    nginx \
    supervisor \
    libpng \
    oniguruma \
    libxml2 \
    libpng-dev \
    oniguruma-dev \
    libxml2-dev \
    python3 \
    py3-pip \
    gmp \
    libstdc++

# Install PHP extensions
RUN docker-php-ext-install pdo_mysql mbstring exif pcntl bcmath gd

# Copy application from build stage
COPY --from=build /var/www/html /var/www/html
COPY --from=build /var/www/html/.venv /var/www/html/.venv

# Fix venv python symlink (build stage might have different python minor version or path)
RUN ln -sf /usr/bin/python3 /var/www/html/.venv/bin/python3

# Copy configuration files
# Copy configuration files
COPY .agent/skills/vast-deployer/resources/nginx.conf /etc/nginx/http.d/default.conf
COPY .agent/skills/vast-deployer/resources/supervisord-web.conf /etc/supervisord-web.conf
COPY .agent/skills/vast-deployer/resources/supervisord-worker.conf /etc/supervisord-worker.conf

# Set permissions
RUN chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache

# Expose ports
EXPOSE 80

# Start Supervisor (Web by default)
CMD ["/usr/bin/supervisord", "-c", "/etc/supervisord-web.conf"]
