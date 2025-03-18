/**
 * Модуль для подключения к базе данных PostgreSQL
 * 
 * Этот модуль предоставляет функционал для подключения к базе данных PostgreSQL
 * и экспортирует подключение для использования в других модулях.
 */
import pg from "pg";
import dotenv from 'dotenv';
import url from 'url';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Загружаем переменные окружения из .env файла
dotenv.config();

// Получаем __dirname в ES модулях
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, '..');
const envPath = path.join(rootDir, '.env');

// Функция для парсинга строки подключения PostgreSQL
function parsePostgresUrl(connectionString) {
  try {
    // Парсим URL
    const params = new URL(connectionString);
    
    // Извлекаем компоненты
    const auth = params.username ? params.username + (params.password ? ':' + params.password : '') : '';
    const user = params.username;
    const password = params.password;
    const host = params.hostname;
    const port = params.port;
    const database = params.pathname.split('/')[1];
    
    return {
      user,
      host,
      database, // Используем оригинальное имя базы данных из строки подключения
      password,
      port: parseInt(port) || 5432
    };
  } catch (error) {
    console.error('Ошибка при парсинге строки подключения:', error.message);
    return null;
  }
}

// Строка подключения (использовать, если нет переменных окружения)
const connectionString = 'postgresql://postgres:nRnWzcxfoSvnOHcZjXymVTSslFieWlFC@turntable.proxy.rlwy.net:31377/railway';

// Определяем конфигурацию подключения
// Приоритет отдается переменным окружения, если они определены
let dbConfig;

if (process.env.PG_USER && process.env.PG_HOST && process.env.PG_DATABASE && 
    process.env.PG_PASSWORD && process.env.PG_PORT) {
  // Используем конфигурацию из переменных окружения
  dbConfig = {
    user: process.env.PG_USER,
    host: process.env.PG_HOST,
    database: process.env.PG_DATABASE,
    password: process.env.PG_PASSWORD,
    port: parseInt(process.env.PG_PORT),
  };
  console.log('Используем конфигурацию из переменных окружения');
} else if (process.env.DATABASE_URL) {
  // Используем строку подключения из переменной окружения DATABASE_URL
  dbConfig = parsePostgresUrl(process.env.DATABASE_URL);
  console.log('Используем строку подключения из переменной окружения DATABASE_URL');
} else {
  // Используем предоставленную строку подключения
  dbConfig = parsePostgresUrl(connectionString);
  console.log('Используем строку подключения из кода');
}

// Создаем клиент PostgreSQL
const db = new pg.Client(dbConfig);

// Подключаемся к базе данных
db.connect(() => console.log('Подключено к базе данных:', dbConfig.database));

// Константы для использования в приложении
export const DB_CONFIG = {
  tableName: 'sellers_wb'
};

// Создаем файл .env, если он не существует, для будущего использования
try {
  if (!fs.existsSync(envPath)) {
    console.log('Создаем файл .env с параметрами подключения...');
    const envContent = `# Параметры подключения к PostgreSQL
PG_USER=${dbConfig.user}
PG_HOST=${dbConfig.host}
PG_DATABASE=${dbConfig.database}
PG_PASSWORD=${dbConfig.password}
PG_PORT=${dbConfig.port}
DATABASE_URL=${connectionString}
`;
    fs.writeFileSync(envPath, envContent);
    console.log('Файл .env успешно создан');
  }
} catch (error) {
  console.error('Ошибка при создании файла .env:', error.message);
}

export default db;
