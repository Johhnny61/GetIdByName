/**
 * Скрипт для импорта данных о продавцах из JSON-файла в базу данных PostgreSQL
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline';

// Импортируем подключение к базе данных
import db, { DB_CONFIG } from '../src/db.js';

// Получаем __dirname в ES модулях
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Путь к JSON-файлу с данными о продавцах
const jsonFilePath = path.join(__dirname, '..', 'data', 'sellers.json');

/**
 * Основная функция для импорта данных
 */
async function importSellersToDb() {
  try {
    console.log('🔌 Подключение к базе данных установлено.');
    
    // Читаем данные из JSON-файла
    console.log(`📂 Читаем данные из файла: ${jsonFilePath}`);
    const jsonData = fs.readFileSync(jsonFilePath, 'utf8');
    const sellers = JSON.parse(jsonData);
    
    console.log(`✅ Прочитано ${sellers.length} продавцов из JSON-файла.`);
    
    // Проверяем, существует ли таблица sellers_wb
    const tableExistsQuery = `
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = '${DB_CONFIG.tableName}'
      );
    `;
    
    const tableExistsResult = await db.query(tableExistsQuery);
    const tableExists = tableExistsResult.rows[0].exists;
    
    if (!tableExists) {
      console.log(`🏗️ Таблица ${DB_CONFIG.tableName} не существует. Создаем таблицу...`);
      
      // Создаем таблицу, если она не существует
      const createTableQuery = `
        CREATE TABLE ${DB_CONFIG.tableName} (
          id SERIAL PRIMARY KEY,
          firm_name VARCHAR(255) NOT NULL,
          wb_id VARCHAR(50) DEFAULT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        
        CREATE INDEX idx_${DB_CONFIG.tableName}_firm_name ON ${DB_CONFIG.tableName} (firm_name);
        CREATE INDEX idx_${DB_CONFIG.tableName}_wb_id ON ${DB_CONFIG.tableName} (wb_id);
      `;
      
      await db.query(createTableQuery);
      console.log(`✅ Таблица ${DB_CONFIG.tableName} успешно создана.`);
    } else {
      console.log(`✅ Таблица ${DB_CONFIG.tableName} уже существует.`);
    }
    
    // Проверяем, есть ли уже данные в таблице
    const countQuery = `SELECT COUNT(*) FROM ${DB_CONFIG.tableName};`;
    const countResult = await db.query(countQuery);
    const existingCount = parseInt(countResult.rows[0].count);
    
    console.log(`ℹ️ В таблице уже есть ${existingCount} записей.`);
    
    if (existingCount > 0) {
      const userResponse = await askQuestion('⚠️ В таблице уже есть данные. Хотите удалить их перед импортом? (y/n): ');
      
      if (userResponse.toLowerCase() === 'y') {
        console.log('🗑️ Удаляем существующие данные...');
        await db.query(`TRUNCATE TABLE ${DB_CONFIG.tableName} RESTART IDENTITY;`);
        console.log('✅ Существующие данные удалены.');
      } else {
        console.log('ℹ️ Существующие данные останутся в таблице. Будем добавлять только новые записи.');
      }
    }
    
    // Импортируем данные в базу данных
    console.log('📥 Начинаем импорт данных в базу...');
    
    // Используем транзакцию для ускорения импорта
    await db.query('BEGIN');
    
    // Проверяем, есть ли ограничение уникальности для firm_name
    const constraintExistsQuery = `
      SELECT EXISTS (
        SELECT FROM information_schema.constraint_column_usage 
        WHERE table_name = '${DB_CONFIG.tableName}' 
        AND column_name = 'firm_name'
        AND constraint_name LIKE '%unique%'
      ) as exists;
    `;
    
    const constraintExistsResult = await db.query(constraintExistsQuery);
    const constraintExists = constraintExistsResult.rows[0].exists;
    
    // Подготавливаем запрос для вставки данных
    let insertQuery;
    
    if (constraintExists) {
      // Если есть ограничение уникальности, используем ON CONFLICT
      insertQuery = `
        INSERT INTO ${DB_CONFIG.tableName} (firm_name)
        VALUES ($1)
        ON CONFLICT (firm_name) DO NOTHING
        RETURNING id;
      `;
    } else {
      // Если нет ограничения уникальности, просто вставляем
      insertQuery = `
        INSERT INTO ${DB_CONFIG.tableName} (firm_name)
        VALUES ($1)
        RETURNING id;
      `;
      
      // Добавляем проверку на существование такого имени перед вставкой
      console.log('⚠️ Ограничение уникальности для firm_name не найдено, будет выполнена проверка перед вставкой.');
    }
    
    let successCount = 0;
    let skipCount = 0;
    const batchSize = 1000;
    const totalBatches = Math.ceil(sellers.length / batchSize);
    
    // Импортируем данные пакетами
    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
      const start = batchIndex * batchSize;
      const end = Math.min(start + batchSize, sellers.length);
      const batch = sellers.slice(start, end);
      
      console.log(`🔄 Обрабатываем пакет ${batchIndex + 1}/${totalBatches} (${start + 1}-${end} из ${sellers.length})...`);
      
      // Если нет ограничения уникальности, нам нужно проверять существование перед вставкой
      if (!constraintExists) {
        // Обрабатываем записи последовательно с проверкой на существование
        for (const sellerName of batch) {
          try {
            // Проверяем, существует ли уже такой продавец
            const checkQuery = `
              SELECT id FROM ${DB_CONFIG.tableName}
              WHERE firm_name = $1
              LIMIT 1;
            `;
            const checkResult = await db.query(checkQuery, [sellerName]);
            
            if (checkResult.rows.length === 0) {
              // Продавец не существует, можно вставлять
              await db.query(insertQuery, [sellerName]);
              successCount++;
            } else {
              // Продавец уже существует, пропускаем
              skipCount++;
            }
          } catch (error) {
            console.error(`❌ Ошибка при обработке продавца "${sellerName}":`, error.message);
            skipCount++;
          }
        }
      } else {
        // Если есть ограничение уникальности, можно параллельно вставлять
        const batchPromises = batch.map(sellerName => {
          return db.query(insertQuery, [sellerName])
            .then(() => {
              successCount++;
              return true;
            })
            .catch(error => {
              if (error.code === '23505') { // Ошибка уникальности
                skipCount++;
                return false;
              }
              throw error;
            });
        });
        
        // Ждем завершения всех вставок в пакете
        await Promise.all(batchPromises);
      }
      
      // Сохраняем промежуточный результат
      await db.query('COMMIT');
      await db.query('BEGIN');
      
      console.log(`✅ Пакет ${batchIndex + 1}/${totalBatches} обработан. Добавлено: ${successCount}, пропущено: ${skipCount}.`);
    }
    
    // Завершаем транзакцию
    await db.query('COMMIT');
    
    console.log(`🏁 Импорт завершен. Всего добавлено: ${successCount}, пропущено: ${skipCount}.`);
    
    // Получаем финальную статистику
    const finalCountResult = await db.query(countQuery);
    const finalCount = parseInt(finalCountResult.rows[0].count);
    
    console.log(`📊 Итоговое количество записей в таблице: ${finalCount}.`);
    
  } catch (error) {
    console.error('❌ Произошла ошибка:', error.message);
    
    // Откатываем транзакцию в случае ошибки
    try {
      await db.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('❌ Ошибка при откате транзакции:', rollbackError.message);
    }
  } finally {
    // Закрываем подключение к базе данных
    try {
      await db.end();
      console.log('🔌 Подключение к базе данных закрыто.');
    } catch (error) {
      console.error('❌ Ошибка при закрытии подключения к базе данных:', error.message);
    }
  }
}

/**
 * Вспомогательная функция для получения ответа пользователя из консоли
 * @param {string} question - Вопрос пользователю
 * @returns {Promise<string>} - Ответ пользователя
 */
function askQuestion(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise(resolve => {
    rl.question(question, answer => {
      rl.close();
      resolve(answer);
    });
  });
}

// Запускаем основную функцию
importSellersToDb().catch(error => {
  console.error('❌ Критическая ошибка в основной функции:', error);
  process.exit(1);
}); 