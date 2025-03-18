/**
 * Скрипт для очистки идентификаторов продавцов (столбец wb_id)
 * 
 * Этот скрипт удаляет все значения из столбца wb_id в таблице sellers_wb,
 * что позволяет повторно запустить процесс обнаружения ID продавцов.
 * 
 * Использование: node dbActivities/clearSellerIds.js
 */

import db, { DB_CONFIG } from '../db.js';

/**
 * Очищает значения столбца wb_id в таблице продавцов
 * @param {boolean} withConfirmation - Требовать подтверждения перед выполнением операции
 * @returns {Promise<number>} - Количество обновленных записей
 */
async function clearSellerIds(withConfirmation = true) {
  try {
    if (withConfirmation) {
      // Получаем количество записей, которые будут очищены
      const countResult = await db.query(`
        SELECT COUNT(*) FROM ${DB_CONFIG.tableName} 
        WHERE wb_id IS NOT NULL
      `);
      
      const count = parseInt(countResult.rows[0].count);
      
      if (count === 0) {
        console.log('ℹ️ В базе данных нет записей с ID продавцов. Нечего очищать.');
        return 0;
      }
      
      console.log(`⚠️ Внимание! Будет очищено ${count} ID продавцов.`);
      console.log('ℹ️ Нажмите Ctrl+C для отмены или дождитесь выполнения операции...');
      
      // Даем пользователю 5 секунд на отмену операции
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
    
    // Выполняем операцию очистки
    const result = await db.query(`
      UPDATE ${DB_CONFIG.tableName}
      SET wb_id = NULL, wb_link = NULL
      WHERE wb_id IS NOT NULL
    `);
    
    if (result.rowCount > 0) {
      console.log(`✅ Успешно очищено ID продавцов: ${result.rowCount} записей`);
      return result.rowCount;
    } else {
      console.log('ℹ️ Нет записей для очистки.');
      return 0;
    }
  } catch (error) {
    console.error('❌ Ошибка при очистке ID продавцов:', error.message);
    return -1;
  } finally {
    // Закрываем подключение к базе данных
    await db.end();
    console.log('🔌 Подключение к базе данных закрыто.');
  }
}

// Запускаем основную функцию
clearSellerIds().catch(error => {
  console.error('❌ Критическая ошибка в основной функции:', error);
  process.exit(1);
});