/**
 * Главный скрипт для запуска процесса получения ID продавцов Wildberries
 * 
 * Этот скрипт запускает процесс получения ID продавцов Wildberries по их именам,
 * используя данные из таблицы sellers_wb в базе данных PostgreSQL.
 * 
 * Он запускает браузер, переходит на страницу Wildberries, использует фильтры для
 * поиска продавцов, и обновляет записи в базе данных с полученными ID.
 * 
 * Использование: node main.js
 */

// Импортируем модули
import { By } from 'selenium-webdriver';
import { setupDriver, openWildberriesPage } from './src/browser.js';
import { openFiltersAndSearchSellers, activateSellerSearchAndInput, safeClick } from './src/click.js';
import { searchSellerByName } from './src/search.js';
import { getCapturedRequests, extractSellerIdFromCapturedRequests, stopRequestListeners, setupNetworkInterception } from './src/api.js';
import { getSellersWithoutId, updateSellerIdInDatabase, closeDbConnection, deleteNameFromDB } from './src/db-operations.js';

// Глобальные переменные
let mainDriver = null;
let capturedRequests = [];

/**
 * Вспомогательная функция для отладки DOM-структуры
 * Выводит содержимое всех инпутов и текстовых элементов на странице
 * @param {WebDriver} driver - Драйвер Selenium
 */

/**
 * Основная функция для запуска процесса
 */
async function main() {
  try {
    console.log('🔌 Подключение к базе данных установлено.');

    // Получаем список продавцов без ID
    const sellersData = await getSellersWithoutId();
    
    if (sellersData.length === 0) {
      console.log('ℹ️ Нет продавцов без ID в базе данных.');
      return;
    }
    
    // Настраиваем драйвер браузера
    mainDriver = await setupDriver({
      width: 1200,
      height: 800,
      enableNetworkMonitoring: true
    });
    
    // Настраиваем обработчики для перехвата запросов с помощью Performance API
    await setupNetworkInterception(mainDriver);

    // Открываем страницу Wildberries
    await openWildberriesPage(mainDriver);
    
    // Открываем фильтры и переходим к поиску продавцов
    const filtersOpened = await openFiltersAndSearchSellers(mainDriver);
    
    if (!filtersOpened) {
      console.error('❌ Не удалось открыть фильтры для поиска продавцов.');
      return;
    }
    
    // Обрабатываем каждого продавца из списка
    for (const seller of sellersData) {
      try {
        console.log(`🔍 Обрабатываем продавца: ${seller.firm_name}`);
        
        // Очищаем массив перехваченных запросов перед поиском
        capturedRequests = [];

        // Активируем поле поиска и вводим имя продавца
        const searchActivated = await activateSellerSearchAndInput(mainDriver, seller.firm_name);
        
        if (!searchActivated) {
          console.error(`❌ Не удалось активировать поиск для продавца "${seller.firm_name}".`);

          
          // Пробуем использовать старый метод поиска в качестве запасного варианта
          console.log(`🔄 Пробуем использовать запасной метод поиска...`);
          const found = await searchSellerByName(mainDriver, seller.firm_name, capturedRequests);
          
          if (!found) {
            console.error(`❌ Не удалось найти продавца "${seller.firm_name}" запасным методом.`);
            continue;
          }
        } else {
          // Получаем перехваченные запросы после ввода имени продавца
          await getCapturedRequests(mainDriver, capturedRequests);
          
          // Ищем результаты поиска
          const searchResults = await mainDriver.findElements(By.css('.checkbox-with-text'));
          
          if (searchResults.length > 0) {
            // Пытаемся найти точное совпадение по имени
            let exactMatch = null;
            let firstResult = null;
            
            for (const result of searchResults) {
              try {
                const nameElement = await result.findElement(By.css('.checkbox-with-text__text'));
                const name = await nameElement.getText();
                
                if (!firstResult) {
                  firstResult = result;
                }
                
                // Если нашли точное совпадение, используем его
                if (name === seller.firm_name) {
                  exactMatch = result;
                  break;
                }
              } catch (error) {
                console.error(`❌ Ошибка при получении имени результата поиска:`, error);
              }
            }
            
            // Выбираем найденный результат (точное совпадение или первый в списке)
            const resultToClick = exactMatch || firstResult;
            
            if (resultToClick) {
              console.log(`✅ Найден результат поиска для продавца "${seller.firm_name}".`);
              
              // Кликаем на найденный результат
              await safeClick(mainDriver, resultToClick, `результат поиска продавца "${seller.firm_name}"`);
              await mainDriver.sleep(2000);
              
              // Получаем перехваченные запросы после клика
              await getCapturedRequests(mainDriver, capturedRequests);
            } else {
              console.log(`⚠️ Найдены результаты поиска, но не удалось получить элемент для клика.`);
              
              continue;
            }
          } else {
            console.log(`⚠️ Не найдены результаты поиска для продавца "${seller.firm_name}".`);
            
            
            // Пробуем использовать запасной метод поиска
            console.log(`🔄 Пробуем использовать запасной метод поиска...`);
            const found = await searchSellerByName(mainDriver, seller.firm_name, capturedRequests);
            
            if (!found) {
              console.error(`❌ Не удалось найти продавца "${seller.firm_name}" запасным методом.`);
              continue;
            }
          }
        }

        console.log('Количество запросов в capturedRequests: ' + capturedRequests.length);
        
        // Извлекаем ID продавца из перехваченных запросов
        const sellerId = extractSellerIdFromCapturedRequests(seller.firm_name, capturedRequests);
        
        if (sellerId) {
          console.log(`✅ Найден ID продавца "${seller.firm_name}": ${sellerId}`);
          
          // Обновляем запись в базе данных
          await updateSellerIdInDatabase(seller.id, sellerId);
        } else {
          console.log(`⚠️ Не удалось получить ID продавца "${seller.firm_name}".`);
        }
        
        // Ждем перед обработкой следующего продавца
        await mainDriver.sleep(1000);
      } catch (error) {
        console.error(`❌ Ошибка при обработке продавца "${seller.firm_name}":`, error.message);
        
        // Если произошла критическая ошибка, перезагружаем страницу
        try {
          await mainDriver.navigate().refresh();
          await mainDriver.sleep(5000);
          await openWildberriesPage(mainDriver);
          await openFiltersAndSearchSellers(mainDriver);
        } catch (refreshError) {
          console.error(`❌ Ошибка при перезагрузке страницы:`, refreshError.message);
        }
      }
    }
    
    console.log('🏁 Обработка завершена.');
  } catch (error) {
    console.error('❌ Произошла ошибка в процессе выполнения:', error);
  } finally {
    // Останавливаем перехват запросов, если браузер еще открыт
    if (mainDriver) {
      try {
        await stopRequestListeners(mainDriver);
      } catch (error) {
        console.error('❌ Ошибка при остановке перехвата запросов:', error.message);
      }
    }
    
    // Закрываем браузер
    if (mainDriver) {
      try {
        await mainDriver.quit();
        console.log('🏁 Браузер закрыт.');
      } catch (error) {
        console.error('❌ Ошибка при закрытии браузера:', error.message);
      }
    }
    
    // Закрываем подключение к базе данных
    await closeDbConnection();
  }
}

// Запускаем основную функцию
main().catch(error => {
  console.error('❌ Критическая ошибка в основной функции:', error);
  process.exit(1);
});
