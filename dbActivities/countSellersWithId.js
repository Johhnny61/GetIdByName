/**
 * Скрипт для подсчета продавцов с идентификаторами
 * 
 * Этот скрипт выводит в консоль количество продавцов, у которых заполнен
 * идентификатор wb_id, а также общее количество продавцов в базе данных.
 * 
 * Использование: node dbActivities/countSellersWithId.js
 */

import db, { DB_CONFIG } from '../db.js';

/**
 * Подсчитывает и выводит в консоль количество продавцов с идентификаторами
 * @returns {Promise<Object>} - Объект со статистикой
 */
async function countSellersWithId() {
  try {
    // Получаем общее количество продавцов
    const totalResult = await db.query(`
      SELECT COUNT(*) as total FROM ${DB_CONFIG.tableName}
      WHERE firm_name IS NOT NULL AND firm_name != ''
    `);
    
    const total = parseInt(totalResult.rows[0].total);
    
    // Получаем количество продавцов с ID
    const withIdResult = await db.query(`
      SELECT COUNT(*) as with_id FROM ${DB_CONFIG.tableName}
      WHERE wb_id IS NOT NULL
    `);
    
    const withId = parseInt(withIdResult.rows[0].with_id);
    
    // Получаем количество продавцов без ID
    const withoutId = total - withId;
    
    // Вычисляем процент заполненности
    const percentage = total > 0 ? ((withId / total) * 100).toFixed(2) : 0;
    
    // Выводим статистику
    console.log('📊 Статистика по продавцам:');
    console.log(`✅ Продавцы с ID: ${withId}`);
    console.log(`❌ Продавцы без ID: ${withoutId}`);
    console.log(`📈 Общее количество продавцов: ${total}`);
    console.log(`📊 Процент заполненности: ${percentage}%`);
    
    // Если есть продавцы с ID, выводим несколько примеров
    if (withId > 0) {
      const examplesResult = await db.query(`
        SELECT firm_name, wb_id, wb_link
        FROM ${DB_CONFIG.tableName}
        WHERE wb_id IS NOT NULL
        ORDER BY RANDOM()
        LIMIT 30
      `);
      
      console.log('\n🔍 Примеры продавцов с ID:');
      examplesResult.rows.forEach((row, index) => {
        console.log(`  ${index + 1}. ${row.firm_name}: ID=${row.wb_id}, Link=${row.wb_link}`);
      });
    }
    
    return {
      total,
      withId,
      withoutId,
      percentage
    };
  } catch (error) {
    console.error('❌ Ошибка при подсчете продавцов с ID:', error.message);
    return {
      total: 0,
      withId: 0,
      withoutId: 0,
      percentage: 0
    };
  } finally {
    // Закрываем подключение к базе данных
    await db.end();
    console.log('\n🔌 Подключение к базе данных закрыто.');
  }
}

// Запускаем основную функцию
countSellersWithId().catch(error => {
  console.error('❌ Критическая ошибка в основной функции:', error);
  process.exit(1);
});