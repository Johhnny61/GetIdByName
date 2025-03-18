/**
 * API-модуль для работы с сетевыми запросами Wildberries
 * 
 * Этот модуль содержит функции для перехвата и анализа сетевых запросов
 * с помощью Performance API в браузере
 */

// Массив для хранения перехваченных запросов
let capturedRequests = [];

/**
 * Настраивает слушатели сетевых запросов
 * @param {WebDriver} driver - Драйвер Selenium
 */
export async function setupRequestListeners(driver) {
  try {
    console.log('🔧 Настройка перехвата сетевых запросов через Performance API...');
    
    // Настраиваем перехват запросов через Performance API
    await setupNetworkInterception(driver);
    
    console.log('✅ Перехват сетевых запросов настроен');
  } catch (error) {
    console.error('❌ Ошибка при настройке обработчиков запросов:', error.message);
  }
}

/**
 * Настраивает перехват сетевых запросов с помощью Performance API
 * @param {WebDriver} driver - Драйвер Selenium
 */
export async function setupNetworkInterception(driver) {
  try {
    console.log('🔧 Настройка перехвата сетевых запросов через Performance API...');
    
    // Очищаем массив перехваченных запросов
    capturedRequests = [];
    
    // Инициализируем массив для хранения запросов в браузере
    await driver.executeScript(`
      window.capturedRequests = window.capturedRequests || [];
    `);
    
    // Устанавливаем размер буфера Performance API
    await driver.executeScript(`
      performance.setResourceTimingBufferSize(1000);
    `);
    
    // Добавляем обработчик для перехвата запросов
    await driver.executeScript(`
      // Функция для отладки - выводит информацию о перехваченных запросах
      window.logRequestsCapture = function(entry) {
        console.log("[Performance API] Перехвачен запрос: " + entry.name.substring(0, 100));
      };
      
      // Отключаем предыдущий наблюдатель, если он существует
      if (window.performanceObserver) {
        window.performanceObserver.disconnect();
        console.log("[Performance API] Отключен предыдущий PerformanceObserver");
      }
      
      // Создаем новый наблюдатель
      window.performanceObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        console.log("[Performance API] Получено " + entries.length + " новых записей");
        
        entries.forEach(entry => {
          // Проверяем все ресурсы, не только fetch и xmlhttprequest
          const url = entry.name;
          
          // Более широкие условия для перехвата запросов
          if (url.includes('wildberries') || 
              url.includes('wb.ru') || 
              url.includes('search') || 
              url.includes('exact') || 
              url.includes('supplier') || 
              url.includes('seller') ||
              url.includes('catalog')) {
            
            // Логируем для диагностики
            window.logRequestsCapture(entry);
            
            // Добавляем запрос в массив
            window.capturedRequests.push({
              type: 'request',
              url: url,
              method: entry.initiatorType || 'GET',
              timestamp: new Date().toISOString()
            });
          }
        });
      });
      
      // Наблюдаем за всеми ресурсами
      window.performanceObserver.observe({ entryTypes: ['resource'] });
      
      // Дополнительно перехватываем данные при каждом клике
      document.addEventListener('click', function() {
        setTimeout(() => {
          // Получаем все ресурсы после клика
          const resources = performance.getEntriesByType('resource');
          const lastResources = resources.slice(-20); // Берём последние 20 запросов
          
          console.log("[Performance API] Проверка запросов после клика: " + lastResources.length);
          
          lastResources.forEach(entry => {
            const url = entry.name;
            
            // Фильтруем по тем же условиям
            if (url.includes('wildberries') || 
                url.includes('wb.ru') || 
                url.includes('search') || 
                url.includes('exact') || 
                url.includes('supplier') || 
                url.includes('seller') ||
                url.includes('catalog')) {
              
              // Проверяем, не был ли запрос уже добавлен
              const isDuplicate = window.capturedRequests.some(req => req.url === url);
              
              if (!isDuplicate) {
                // Логируем для диагностики
                console.log("[Performance API] Добавление запроса после клика: " + url.substring(0, 100));
                
                // Добавляем запрос в массив
                window.capturedRequests.push({
                  type: 'request',
                  url: url,
                  method: entry.initiatorType || 'GET',
                  timestamp: new Date().toISOString()
                });
              }
            }
          });
        }, 1000); // Даём время запросам выполниться
      });
      
      console.log("[Performance API] Настроен перехват запросов");
    `);
    
    console.log('✅ Перехват сетевых запросов через Performance API настроен');
  } catch (error) {
    console.error('❌ Ошибка при настройке перехвата сетевых запросов:', error.message);
    throw error;
  }
}

/**
 * Получает перехваченные запросы
 * @param {WebDriver} driver - Драйвер Selenium
 * @param {Array} [extCapturedRequests=[]] - Внешний массив для хранения перехваченных запросов
 * @returns {Promise<Array>} - Массив перехваченных запросов
 */
export async function getCapturedRequests(driver, extCapturedRequests = []) {
  try {
    console.log('🔍 Получение перехваченных запросов из браузера...');
    
    // Получаем перехваченные запросы из браузера
    const requests = await driver.executeScript(`
      console.log("[Performance API] Запрос на получение перехваченных запросов");
      console.log("[Performance API] В текущий момент в capturedRequests содержится " + 
                  (window.capturedRequests ? window.capturedRequests.length : 0) + " запросов");
      
      // Дополнительно проверим буфер Performance API напрямую
      try {
        const resources = performance.getEntriesByType('resource');
        console.log("[Performance API] В буфере Performance API сейчас " + resources.length + " ресурсов");
        
        // Попробуем собрать дополнительные запросы напрямую из Performance API
        const additionalRequests = [];
        resources.forEach(entry => {
          const url = entry.name;
          
          // Фильтруем запросы по URL
          if (url.includes('wildberries') || 
              url.includes('wb.ru') || 
              url.includes('search') ||
              url.includes('exact') ||
              url.includes('supplier') || 
              url.includes('seller') ||
              url.includes('fsupplier=') || 
              url.includes('catalog')) {
            
            // Проверим, нет ли дубликата в существующих запросах
            const isDuplicate = window.capturedRequests && 
                               window.capturedRequests.some(req => req.url === url);
            
            if (!isDuplicate) {
              console.log("[Performance API] Найден дополнительный запрос: " + url.substring(0, 100));
              additionalRequests.push({
                type: 'request',
                url: url,
                method: entry.initiatorType || 'GET',
                timestamp: new Date().toISOString()
              });
            }
          }
        });
        
        // Добавляем найденные запросы в массив
        if (additionalRequests.length > 0) {
          console.log("[Performance API] Найдено " + additionalRequests.length + " дополнительных запросов");
          
          // Создаем массив, если его еще нет
          if (!window.capturedRequests) {
            window.capturedRequests = [];
          }
          
          // Добавляем запросы
          window.capturedRequests.push(...additionalRequests);
        }
      } catch (e) {
        console.error("[Performance API] Ошибка при сборе дополнительных запросов:", e);
      }
      
      // Возвращаем все собранные запросы
      return window.capturedRequests || [];
    `);
    
    // Логируем информацию о полученных запросах
    console.log(`📊 Получено ${requests ? requests.length : 0} запросов из браузера`);
    
    // Добавляем новые запросы в общий массив
    if (requests && requests.length > 0) {
      // Выводим первые 3 запроса для диагностики
      requests.slice(0, 3).forEach((req, idx) => {
        if (req && req.url) {
          console.log(`📝 Запрос #${idx + 1}: ${req.url.substring(0, 100)}...`);
        }
      });
      
      // Добавляем в локальный массив
      capturedRequests.push(...requests);
      
      // Добавляем в переданный массив, если он существует
      if (extCapturedRequests) {
        extCapturedRequests.push(...requests);
      }
      
      // Очищаем массив в браузере
      await driver.executeScript(`
        console.log("[Performance API] Очистка массива capturedRequests в браузере");
        window.capturedRequests = [];
      `);
      
      console.log('✅ Запросы успешно получены и массив в браузере очищен');
    } else {
      console.log('⚠️ Не получено ни одного запроса из браузера');
      
      // Проверим состояние PerformanceObserver
      await driver.executeScript(`
        console.log("[Performance API] Проверка состояния PerformanceObserver");
        
        if (window.performanceObserver) {
          console.log("[Performance API] PerformanceObserver существует");
        } else {
          console.log("[Performance API] PerformanceObserver не найден, пересоздаем наблюдатель");
          
          // Создаем новый наблюдатель
          window.performanceObserver = new PerformanceObserver((list) => {
            list.getEntries().forEach(entry => {
              const url = entry.name;
              if (url.includes('wildberries') || url.includes('wb.ru') || url.includes('search')) {
                console.log("[Performance API] Новый запрос после пересоздания: " + url);
                
                // Создаем массив, если его еще нет
                if (!window.capturedRequests) {
                  window.capturedRequests = [];
                }
                
                window.capturedRequests.push({
                  type: 'request',
                  url: url,
                  method: entry.initiatorType || 'GET',
                  timestamp: new Date().toISOString()
                });
              }
            });
          });
          
          window.performanceObserver.observe({ entryTypes: ['resource'] });
        }
      `);
    }
    
    // Возвращаем либо переданный массив, либо локальный
    return extCapturedRequests || capturedRequests;
  } catch (error) {
    console.error('❌ Ошибка при получении перехваченных запросов:', error.message);
    return extCapturedRequests || capturedRequests;
  }
}

/**
 * Извлекает ID продавца из перехваченных запросов
 * @param {string} sellerName - Название продавца
 * @param {Array} capturedRequests - Массив перехваченных запросов
 * @returns {string|null} - ID продавца или null, если не удалось извлечь
 */
export function extractSellerIdFromCapturedRequests(sellerName, capturedRequests) {
  try {
    console.log(`🔍 Анализ перехваченных запросов (всего ${capturedRequests.length}) для продавца "${sellerName}"...`);
    
    // Отображаем первые 5 запросов для диагностики
    capturedRequests.slice(0, 5).forEach((req, index) => {
      console.log(`📊 Запрос #${index + 1}: ${req.url ? req.url.substring(0, 100) + '...' : 'URL отсутствует'}`);
    });
    
    // Шаг 1: Ищем ID в URL запросов
    console.log('🔍 Поиск ID продавца в URL запросов...');
    for (const req of capturedRequests) {
      if (req.url) {
        // Ищем параметр fsupplier в URL
        const fsupplierMatch = req.url.match(/[?&]fsupplier=(\d+)/);
        if (fsupplierMatch) {
          const id = fsupplierMatch[1];
          console.log(`💡 Найден ID продавца в URL: ${id}`);
          return id;
        }
        
        // Ищем параметр supplier в URL
        const supplierMatch = req.url.match(/[?&]supplier=(\d+)/);
        if (supplierMatch) {
          const id = supplierMatch[1];
          console.log(`💡 Найден ID продавца в URL: ${id}`);
          return id;
        }
        
        // Ищем параметр supplier_id в URL
        const supplierIdMatch = req.url.match(/[?&]supplier_id=(\d+)/);
        if (supplierIdMatch) {
          const id = supplierIdMatch[1];
          console.log(`💡 Найден ID продавца в URL: ${id}`);
          return id;
        }
        
        // Ищем параметр supplierId в URL
        const supplierIdMatch2 = req.url.match(/[?&]supplierId=(\d+)/);
        if (supplierIdMatch2) {
          const id = supplierIdMatch2[1];
          console.log(`💡 Найден ID продавца в URL: ${id}`);
          return id;
        }
        
        // Ищем в пути URL
        const pathMatch = req.url.match(/\/seller\/(\d+)/);
        if (pathMatch) {
          const id = pathMatch[1];
          console.log(`💡 Найден ID продавца в пути URL: ${id}`);
          return id;
        }
      }
    }
    
    // Шаг 2: Ищем ID в ответах на запросы
    console.log('🔍 Поиск ID продавца в ответах на запросы...');
    for (const req of capturedRequests) {
      if (req.responseText) {
        try {
          const response = JSON.parse(req.responseText);
          
          // Ищем ID в объекте ответа
          const findIdInObject = (obj) => {
            if (!obj || typeof obj !== 'object') return null;
            
            const fields = ['fsupplier', 'supplier', 'supplierId', 'vendorId', 'seller', 'sellerId'];
            
            for (const field of fields) {
              if (obj[field] !== undefined) {
                const id = String(obj[field]);
                console.log(`💡 Найден ID продавца в ответе: ${id} (поле ${field})`);
                return id;
              }
            }
            
            // Рекурсивный поиск в объекте
            for (const key in obj) {
              const result = findIdInObject(obj[key]);
              if (result) return result;
            }
            
            return null;
          };
          
          const id = findIdInObject(response);
          if (id) return id;
        } catch (e) {
          // Игнорируем ошибки парсинга JSON
        }
      }
    }
    
    // Шаг 3: Ищем в URL содержащих имя продавца
    console.log('🔍 Поиск ID продавца в URL, содержащих имя продавца...');
    const encodedSellerName = encodeURIComponent(sellerName.toLowerCase());
    
    for (const req of capturedRequests) {
      if (req.url && 
          (req.url.toLowerCase().includes(sellerName.toLowerCase()) || 
           req.url.includes(encodedSellerName))) {
        
        // Ищем параметр fsupplier или supplier в URL
        const supplierMatch = req.url.match(/[?&](fsupplier|supplier)=(\d+)/);
        if (supplierMatch) {
          const id = supplierMatch[2];
          console.log(`💡 Найден ID продавца в URL, содержащем имя продавца: ${id}`);
          return id;
        }
      }
    }
    
    console.log('⚠️ ID продавца не найден в перехваченных запросах');
    return null;
  } catch (error) {
    console.error('❌ Ошибка при извлечении ID продавца:', error.message);
    return null;
  }
}

/**
 * Останавливает перехват запросов
 * @param {WebDriver} driver - Драйвер Selenium
 */
export async function stopRequestListeners(driver) {
  try {
    // Очищаем массив перехваченных запросов
    capturedRequests = [];
    
    // Очищаем массив в браузере
    await driver.executeScript(`
      window.capturedRequests = [];
    `);
    
    // Отключаем наблюдатель, если он существует
    await driver.executeScript(`
      if (window.performanceObserver) {
        window.performanceObserver.disconnect();
      }
    `);
    
    console.log('✅ Перехват запросов остановлен');
  } catch (error) {
    console.warn('⚠️ Не удалось остановить перехват запросов:', error.message);
  }
}

    /**
     * Очищает буфер Performance API от использованных сетевых запросов
     * @param {WebDriver} driver - Драйвер Selenium
     * @returns {Promise<boolean>} - true, если очистка выполнена успешно, иначе false
     */
    export async function clearPerformanceEntries(driver) {
      try {
        console.log('🧹 Очистка буфера Performance API...');
        
        // Выполняем JavaScript для очистки буфера Performance API
        const result = await driver.executeScript(`
          try {
            // Получаем все ресурсы из Performance API
            const resources = performance.getEntriesByType('resource');
            console.log('Количество записей в Performance API до очистки: ' + resources.length);
            
            // Очищаем буфер
            performance.clearResourceTimings();
            
            // Проверяем, что буфер очищен
            const afterClear = performance.getEntriesByType('resource');
            console.log('Количество записей в Performance API после очистки: ' + afterClear.length);
            
            return { success: true, before: resources.length, after: afterClear.length };
          } catch (error) {
            console.error('Ошибка при очистке Performance API: ' + error.message);
            return { success: false, error: error.message };
          }
        `);
        
        if (result.success) {
          console.log(`✅ Буфер Performance API успешно очищен. Было: ${result.before}, стало: ${result.after} записей.`);
          return true;
        } else {
          console.error(`❌ Ошибка при очистке буфера Performance API: ${result.error}`);
          return false;
        }
      } catch (error) {
        console.error('❌ Ошибка при выполнении очистки Performance API:', error.message);
        return false;
      }
    }
    
