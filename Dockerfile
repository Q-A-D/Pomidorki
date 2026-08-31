FROM php:8.2-apache

# Установка PostgreSQL драйвера
RUN apt-get update && apt-get install -y libpq-dev \
    && docker-php-ext-install pdo_pgsql

# Включаем mod_rewrite для .htaccess (если понадобится)
RUN a2enmod rewrite

# Копируем весь проект в /var/www/html
COPY . /var/www/html/

# Настройка прав (Apache работает от www-data)
RUN chown -R www-data:www-data /var/www/html && chmod -R 755 /var/www/html

# Используем порт, который задаёт Render
ENV PORT=8080
EXPOSE $PORT

# Меняем порт в Apache
RUN sed -i 's/80/${PORT}/g' /etc/apache2/ports.conf \
    && sed -i 's/:80/:${PORT}/g' /etc/apache2/sites-available/000-default.conf

CMD ["apache2-foreground"]