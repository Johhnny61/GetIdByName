/**
 * Модуль для работы с базой данных
 * Содержит функции для получения продавцов без ID и обновления базы данных
 */

import db, { DB_CONFIG } from '../db.js';

/**
 * Получает список продавцов без ID из базы данных
 * @param {number} limit - Максимальное количество продавцов для обработки
 * @returns {Promise<Array>} - Массив продавцов без ID
 */
export async function getSellersWithoutId(limit = 500) {
  try {
    // Запрос для получения продавцов без ID из таблицы sellers_wb
    const result = await db.query(`
      SELECT id, firm_name 
      FROM ${DB_CONFIG.tableName} 
      WHERE wb_id IS NULL
      AND firm_name IS NOT NULL
      AND firm_name != ''
      ORDER BY id ASC
      LIMIT $1
    `, [limit]);
    
    // Проверяем, есть ли записи
    if (result.rows && result.rows.length > 0) {
      return result.rows;
    } else {
      console.log('ℹ️ Нет продавцов без ID в базе данных.');
      return [];
    }
  } catch (error) {
    console.error('❌ Ошибка при получении продавцов без ID из базы данных:', error.message);
    return [];
  }
}

/**
 * Обновляет ID продавца в базе данных
 * @param {number} id - ID записи в базе данных
 * @param {string} sellerId - ID продавца на Wildberries
 * @returns {Promise<boolean>} - Результат операции обновления
 */
export async function updateSellerIdInDatabase(id, sellerId) {
  try {
    // Генерируем ссылку на страницу продавца
    const sellerLink = `https://www.wildberries.ru/seller/${sellerId}`;
    
    // Обновляем запись в базе данных
    const result = await db.query(`
      UPDATE ${DB_CONFIG.tableName}
      SET wb_id = $1, wb_link = $2
      WHERE id = $3
    `, [sellerId, sellerLink, id]);
    
    if (result.rowCount > 0) {
      console.log(`✅ Обновлена запись #${id} с ID продавца ${sellerId}`);
      return true;
    } else {
      console.log(`⚠️ Не удалось обновить запись #${id} с ID продавца ${sellerId}`);
      return false;
    }
  } catch (error) {
    console.error(`❌ Ошибка при обновлении ID продавца в базе данных:`, error);
    return false;
  }
}

/**
 * Закрывает подключение к базе данных
 * @returns {Promise<boolean>} - Успешно ли закрыто подключение
 */
export async function closeDbConnection() {
  try {
    await db.end();
    console.log('🔌 Подключение к базе данных закрыто.');
    return true;
  } catch (error) {
    console.error('❌ Ошибка при закрытии подключения к базе данных:', error.message);
    return false;
  }
} 