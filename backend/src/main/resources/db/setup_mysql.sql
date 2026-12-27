-- EnterpriseOne MySQL 8 Bootstrap Script
-- Run once as MySQL root/admin if not relying on createDatabaseIfNotExist=true:
--   mysql -u root -p < backend/src/main/resources/db/setup_mysql.sql

CREATE DATABASE IF NOT EXISTS enterpriseone_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Optional least-privilege application account (replace password before running in production):
-- CREATE USER IF NOT EXISTS 'enterpriseone_app'@'localhost' IDENTIFIED BY 'change_me_strong_password';
-- GRANT ALL PRIVILEGES ON enterpriseone_db.* TO 'enterpriseone_app'@'localhost';
-- FLUSH PRIVILEGES;
