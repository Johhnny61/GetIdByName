/**
 * Модуль для работы с браузером Selenium
 * Включает функции настройки драйвера и принятия cookies
 */

import { Builder, By, Key } from 'selenium-webdriver';
import { Options } from 'selenium-webdriver/chrome.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { safeClick } from './click.js';

// Получаем __dirname в ES модулях
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Настраивает драйвер Selenium WebDriver
 * @param {Object} options - Опции настройки
 * @returns {Promise<WebDriver>} - Настроенный драйвер
 */
export async function setupDriver(options = {}) {
  try {
    console.log('🔧 Настройка драйвера...');
    
    // Получаем путь к chromedriver
    const nodeModulesPath = path.join(__dirname, '..', 'node_modules');
    const chromedriverPath = path.join(nodeModulesPath, 'chromedriver', 'lib', 'chromedriver', 'chromedriver');
    
    console.log(`📂 Путь к chromedriver: ${chromedriverPath}`);
    
    // Проверяем, существует ли файл chromedriver
    if (fs.existsSync(chromedriverPath)) {
      console.log('✅ Файл chromedriver найден');
    } else {
      console.warn('⚠️ Файл chromedriver не найден, будем использовать системный');
    }
    
    // Настраиваем опции Chrome
    const chromeOptions = new Options();
    
    // // Добавляем аргументы для Chrome
    // chromeOptions.addArguments(
    //   '--start-maximized',
    //   '--disable-infobars',
    //   '--disable-extensions',
    //   '--disable-notifications',
    //   '--disable-popup-blocking',
    //   '--disable-password-manager',
    //   '--disable-features=AutofillServerCommunication'
    // );
    
    // Настраиваем размер окна
    const width = options.width || 1280;
    const height = options.height || 800;
    chromeOptions.windowSize({ width, height });
    
    // Если включено использование Performance API для перехвата запросов
    if (options.enableNetworkMonitoring) {
      console.log('🔧 Включаем поддержку Performance API для перехвата сетевых запросов...');
      // Здесь не требуется дополнительная настройка logging prefs, 
      // так как Performance API доступен в браузере по умолчанию
    }
    
    // Создаем драйвер
    const driver = await new Builder()
      .forBrowser('chrome')
      .setChromeOptions(chromeOptions)
      .build();
    
    // Инициализируем Performance API в браузере
    if (options.enableNetworkMonitoring) {
      await driver.executeScript(`
        // Увеличиваем размер буфера для сбора большего количества запросов
        window.performance.setResourceTimingBufferSize(1000);
        // Создаем глобальную переменную для хранения перехваченных запросов
        window.capturedPerformanceRequests = [];
        console.log('Performance API инициализирован для мониторинга сетевых запросов');
      `);
      
      // Инжектируем функции для работы с запросами
      await driver.executeScript(`
        // Функция для проверки валидности ID продавца
        window.isValidSellerId = function(id) {
          // Проверяем, что ID - числовое значение
          if (!id || isNaN(Number(id))) return false;
          
          // Проверяем, что ID не слишком длинное или короткое
          if (id.length < 3 || id.length > 20) return false;
          
          return true;
        };
        
        // Функция для получения перехваченных запросов
        window.getCapturedRequests = function(onlyLast = false) {
          try {
            // Если нужны только последние запросы, очищаем массив
            if (onlyLast) {
              window.capturedPerformanceRequests = [];
            }

            // Получаем все ресурсы из Performance API
            const entries = window.performance.getEntriesByType('resource');
            
            // Фильтруем только новые запросы, относящиеся к продавцам
            const newEntries = entries.filter(entry => {
              // Проверяем, что запрос связан с продавцами
              return entry.name.includes('search.wb.ru') &&
                     (entry.name.includes('fsupplier=') || 
                      entry.name.includes('supplier_id=') ||
                      entry.name.includes('vendor=') ||
                      entry.name.includes('sellerId='));
            });
            
            // Если найдены новые запросы - добавляем их в capturedPerformanceRequests
            if (newEntries.length > 0) {
              // Добавляем новые запросы, избегая дубликатов
              const existingUrls = window.capturedPerformanceRequests.map(req => req.url);
              
              for (const entry of newEntries) {
                if (!existingUrls.includes(entry.name)) {
                  window.capturedPerformanceRequests.push({
                    url: entry.name,
                    timestamp: entry.startTime,
                    type: entry.initiatorType,
                    duration: entry.duration
                  });
                }
              }
            }
            

            
            return window.capturedPerformanceRequests;
          } catch (error) {
            console.error('❌ Ошибка при получении перехваченных запросов:', error.message);
            return [];
          }
        };
        
        // Функция для извлечения ID продавца из перехваченных запросов
        window.extractSellerIdFromCapturedRequests = function(sellerName) {
          try {
            console.log(\`🔍 Анализ перехваченных запросов (всего \${window.capturedPerformanceRequests.length}) для продавца "\${sellerName}"...\`);
            
            // Отображаем первые 10 запросов для диагностики
            window.capturedPerformanceRequests.slice(0, 10).forEach((req, index) => {
              console.log(\`📊 Запрос #\${index + 1}: \${req.url ? req.url : 'URL отсутствует'}\`);
            });
            
            // Шаг 1: Быстрый поиск fsupplier в URL запросов (самый надежный метод)
            console.log('🔍 Быстрый поиск параметра fsupplier в URL запросов...');
            const fsupplierRegex = /[?&]fsupplier=(\\d+)/;
            
            for (const req of window.capturedPerformanceRequests) {
              if (req.url) {
                const match = req.url.match(fsupplierRegex);
                if (match && match[1]) {
                  const id = match[1];
                  if (window.isValidSellerId(id)) {
                    console.log(\`💡 Найден ID продавца в параметре fsupplier: \${id}\`);
                    console.log(\`   URL: \${req.url}\`);
                    return id;
                  }
                }
              }
            }
            
            // Шаг 2: Полный поиск ID в URL запросов
            console.log('🔍 Поиск ID продавца в URL запросов...');
            
            // Паттерны для поиска ID продавца в URL
            const patterns = [
              { param: 'fsupplier', regex: /[?&]fsupplier=([^&]+)/ },
              { param: 'supplier_id', regex: /[?&]supplier_id=([^&]+)/ },
              { param: 'supplierId', regex: /[?&]supplierId=([^&]+)/ },
              { param: 'vendorId', regex: /[?&]vendorId=([^&]+)/ },
              { param: 'vendor', regex: /[?&]vendor=([^&]+)/ },
              { param: 'seller', regex: /[?&]seller=([^&]+)/ },
              { param: 'sellerId', regex: /[?&]sellerId=([^&]+)/ },
              // Добавляем поиск в пути URL
              { param: 'seller/', regex: /seller\\/(\\d+)/ },
            ];
            
            // Проверяем каждый паттерн
            for (const pattern of patterns) {
              let matchingRequests;
              
              if (pattern.param.includes('/')) {
                // Для паттернов с путями ищем по regex
                matchingRequests = window.capturedPerformanceRequests.filter(req => 
                  req.url && pattern.regex.test(req.url)
                );
              } else {
                // Для паттернов с параметрами ищем по включению
                matchingRequests = window.capturedPerformanceRequests.filter(req => 
                  req.url && req.url.includes(pattern.param + '=')
                );
              }
              
              if (matchingRequests.length > 0) {
                console.log(\`💡 Найдено \${matchingRequests.length} запросов с \${pattern.param}\`);
                
                // Берем последний запрос с нужным параметром
                const lastRequest = matchingRequests[matchingRequests.length - 1];
                
                // Извлекаем ID продавца из URL
                const match = lastRequest.url.match(pattern.regex);
                if (match && match[1]) {
                  // Проверяем, содержит ли параметр несколько ID через точку с запятой
                  const ids = match[1].split(';');
                  
                  // Берем последний ID в списке (самый новый)
                  const lastId = ids[ids.length - 1];
                  
                  if (window.isValidSellerId(lastId)) {
                    console.log(\`💡 Найден ID продавца в \${pattern.param}: \${lastId}\`);
                    // Возвращаем найденный ID
                    return lastId;
                  } else {
                    console.log(\`⚠️ Найден невалидный ID продавца в \${pattern.param}: \${lastId}\`);
                  }
                }
              }
            }
            
            console.log('❌ ID продавца не найден в перехваченных запросах');
            return null;
          } catch (error) {
            console.error('❌ Ошибка при анализе перехваченных запросов:', error.message);
            return null;
          }
        };
      `);
    }
    
    console.log('✅ Драйвер настроен.');
    return driver;
  } catch (error) {
    console.error('❌ Ошибка при настройке драйвера:', error.message);
    throw error;
  }
}

/**
 * Принимает cookies на странице
 * @param {WebDriver} driver - Драйвер Selenium
 * @returns {Promise<boolean>} - Успешно ли приняты cookies
 */
export async function acceptCookies(driver) {
  try {
    console.log('⏳ Активное ожидание кнопки для принятия cookies...');
    
    // Ждем некоторое время для уверенности, что страница полностью загрузилась
    await driver.sleep(3000);
    
    // Проверяем различные селекторы для кнопки принятия cookies
    const cookieSelectors = [
      '.cookie-agreement__button',       // Стандартный селектор
      '.cookie-notice__button',          // Альтернативный селектор
      '.cookie-consent__button',         // Еще один возможный селектор
      'button[data-auto="cookie-accept"]', // Селектор по дата-атрибуту
      'button[class*="cookie"]',         // Кнопка с классом, содержащим "cookie"
      'button:contains("Принять")',      // Кнопка с текстом "Принять"
      'button:contains("Я согласен")',   // Кнопка с текстом "Я согласен"
      'div[class*="cookie"] button'      // Кнопка внутри div с классом, содержащим "cookie"
    ];
    
    // Перебираем все селекторы
    for (const selector of cookieSelectors) {
      try {
        const elements = await driver.findElements(By.css(selector));
        
        if (elements.length > 0) {
          console.log(`🍪 Найдена кнопка принятия cookies с селектором: ${selector}`);
          
          // Пробуем нажать на кнопку
          try {
            console.log('🖱️ Нажимаем кнопку для принятия cookies...');
            await safeClick(driver, elements[0], 'кнопку для принятия cookies');
            console.log('✅ Cookies приняты успешно.');
            return true;
          } catch (clickError) {
            console.error(`❌ Ошибка при нажатии на кнопку для принятия cookies:`, clickError.message);
            
            // Если обычный клик не сработал, пробуем через JavaScript
            try {
              await driver.executeScript('arguments[0].click()', elements[0]);
              console.log('✅ Cookies приняты через JavaScript.');
              return true;
            } catch (jsError) {
              console.error(`❌ Ошибка при JavaScript-нажатии:`, jsError.message);
            }
          }
        }
      } catch (error) {
        // Игнорируем ошибки при поиске по конкретному селектору
        continue;
      }
    }
    
    // Если ничего не нашли с помощью селекторов, пробуем найти по тексту
    try {
      // Поиск любых элементов с текстом про cookies
      const elements = await driver.findElements(By.xpath("//*[contains(text(), 'cookie') or contains(text(), 'Cookie') or contains(text(), 'Cookies') or contains(text(), 'куки') or contains(text(), 'Принять') or contains(text(), 'Согласен')]"));
      
      if (elements.length > 0) {
        // Находим кнопки или ссылки среди этих элементов
        for (const element of elements) {
          const tagName = await element.getTagName();
          if (tagName === 'button' || tagName === 'a' || tagName === 'div') {
            console.log(`🍪 Найден возможный элемент для принятия cookies: ${tagName}`);
            
            try {
              await driver.executeScript('arguments[0].click()', element);
              console.log('✅ Возможно, cookies приняты через JavaScript.');
              return true;
            } catch (error) {
              console.log('⚠️ Не удалось нажать на возможный элемент для принятия cookies.');
            }
          }
        }
      }
    } catch (error) {
      console.error('❌ Ошибка при поиске по тексту:', error.message);
    }
    
    // Если ничего не нашли, пробуем нажать Escape или отправить пустой клик, чтобы закрыть модальное окно
    try {
      await driver.actions().sendKeys(Key.ESCAPE).perform();
      console.log('🔑 Отправлена клавиша ESC для возможного закрытия окна с cookies.');
      await driver.sleep(1000);
      
      // Проверяем, есть ли оверлей на странице, который мог бы блокировать интерфейс
      const overlays = await driver.findElements(By.css('.overlay, .modal, .modal-backdrop, [class*="modal"], [class*="overlay"]'));
      if (overlays.length > 0) {
        for (const overlay of overlays) {
          try {
            const isDisplayed = await overlay.isDisplayed();
            if (isDisplayed) {
              await driver.executeScript('arguments[0].style.display = "none";', overlay);
              console.log('🔧 Попытка скрыть оверлей программно.');
            }
          } catch (error) {
            // Игнорируем ошибки при проверке оверлея
          }
        }
      }
    } catch (error) {
      console.error('❌ Ошибка при попытке отправить Escape:', error.message);
    }
    
    console.log('ℹ️ Не удалось найти или активировать кнопку принятия cookies.');
    return false;
  } catch (error) {
    console.error('❌ Ошибка при принятии cookies:', error.message);
    return false;
  }
}

/**
 * Открывает страницу Wildberries и подготавливает браузер
 * @param {WebDriver} driver - Драйвер Selenium
 * @returns {Promise<boolean>} - Успешно ли открыта страница
 */
export async function openWildberriesPage(driver) {
  try {
    // Открываем страницу Wildberries
    console.log('🌐 Открываем страницу Wildberries...');
    await driver.get('https://www.wildberries.ru/catalog/0/search.aspx?page=1&sort=rate&search=одежда');
    
    // Принимаем cookies
    await acceptCookies(driver);
    
    // Ждем загрузки страницы
    console.log('⏳ Ожидаем загрузку страницы...');
    await driver.sleep(5000);
    
    return true;
  } catch (error) {
    console.error('❌ Ошибка при открытии страницы Wildberries:', error.message);
    return false;
  }
} 