/**
 * Модуль для работы с базой данных
 * Содержит функции для получения продавцов без ID и обновления базы данных
 */

import db from '../db.js';

export async function getSellersWithoutId(limit = 500) {
  try {
    const result = await db.query(`
      SELECT id, firm_name 
      FROM sellers_wb 
      WHERE wb_id IS NULL
      AND firm_name IS NOT NULL
      AND firm_name != ''
      ORDER BY id DESC
      LIMIT $1
    `, [limit]);
    
    if (result.rows && result.rows.length > 0) {
      return result.rows;
    } else {
      console.log('ℹ️ Нет продавцов без ID в базе данных.');
      return [];
    }
  } catch (error) {
    console.error('❌ Ошибка при получении продавцов без ID из базы данных:', error);
    return [];
  }
}

export async function updateSellerIdInDatabase(id, sellerId) {
  try {
    const sellerLink = `https://www.wildberries.ru/seller/${sellerId}`;
    
    const result = await db.query(`
      UPDATE sellers_wb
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

export async function closeDbConnection() {
  try {
    await db.end();
    console.log('🔌 Подключение к базе данных закрыто.');
    return true;
  } catch (error) {
    console.error('❌ Ошибка при закрытии подключения к базе данных:', error);
    return false;
  }
} 