/**
 * Модуль для поиска продавцов на странице
 * Содержит функции для поиска и взаимодействия с элементами поиска продавцов
 */

import { By } from 'selenium-webdriver';
import { safeClick, safeInput, findSellerSearchFieldWithJS, forceClickOnText } from './click.js';
import { scrollWithOffset } from './scroll.js';
import { getCapturedRequests } from './api.js';

/**
 * Ищет продавца по имени в поле поиска
 * @param {WebDriver} driver - Драйвер Selenium
 * @param {string} sellerName - Имя продавца для поиска
 * @param {Array} capturedRequests - Массив для хранения перехваченных запросов
 * @returns {Promise<boolean>} - true, если продавец найден и выбран, иначе false
 */
export async function searchSellerByName(driver, sellerName, capturedRequests) {
  try {
    console.log(`🔍 Ищем продавца: "${sellerName}"...`);
    
    // Находим фильтр продавца
    const sellerFilterTitle = await driver.findElements(By.xpath('//h3[contains(text(), "Продавец")]'));
    
    if (sellerFilterTitle.length === 0) {
      console.log('⚠️ Не найден фильтр "Продавец". Пробуем перезагрузить страницу...');
      
      // Перезагружаем фильтр, пытаясь закрыть и снова открыть
      try {
        // Находим кнопку закрытия фильтра и нажимаем на нее
        const closeButton = await driver.findElement(By.css('.filters-desktop__close'));
        await safeClick(driver, closeButton, 'кнопку закрытия фильтра');
        await driver.sleep(1000);
        
        // Снова открываем фильтр
        const { openFiltersAndSearchSellers } = await import('./click.js');
        await openFiltersAndSearchSellers(driver);
        
        // Пытаемся найти заголовок фильтра снова
        const sellerFilterTitleRetry = await driver.findElements(By.xpath('//h3[contains(text(), "Продавец")]'));
        if (sellerFilterTitleRetry.length === 0) {
          console.log('⚠️ Не удалось найти фильтр "Продавец" даже после перезагрузки.');
          return false;
        }
      } catch (error) {
        console.error('❌ Ошибка при перезагрузке фильтра:', error.message);
        return false;
      }
    }
    
    // Находим родительский элемент фильтра продавца
    const sellerFilter = await sellerFilterTitle[0].findElement(By.xpath('./ancestor::div[contains(@class, "filters-desktop__item")]'));
    
    // Используем специальную функцию для поиска поля ввода
    console.log('🔍 Ищем поле поиска с помощью JavaScript...');
    let searchField = await findSellerSearchFieldWithJS(driver, sellerFilter);
    
    // Если не нашли в фильтре, пробуем глобальный поиск
    if (!searchField) {
      console.log('⚠️ Не найдено поле поиска в фильтре продавцов. Пробуем глобальный поиск...');
      searchField = await findSellerSearchFieldWithJS(driver);
    }
    
    if (!searchField) {
      console.log('⚠️ Не найдено поле поиска продавцов. Невозможно продолжить поиск.');
      return false;
    }
    
    // Прокручиваем к полю поиска
    await scrollWithOffset(driver, searchField, 'поле поиска продавцов', 100);
    
    // Активируем поле поиска
    console.log('🖱️ Кликаем по полю поиска для его активации...');
    
    // Попытка активации любым доступным способом
    try {
      // 1. Попытка: клик через Selenium
      await safeClick(driver, searchField, 'поле поиска продавцов');
      await driver.sleep(500);
      
      // 2. Попытка: JavaScript фокус
      await driver.executeScript('arguments[0].focus(); arguments[0].click();', searchField);
      await driver.sleep(500);
      
      // 3. Попытка: Очистка поля
      await driver.executeScript('arguments[0].value = "";', searchField);
    } catch (error) {
      console.error('❌ Ошибка при активации поля поиска:', error.message);
    }
    
    // Ввод имени продавца в поле поиска по частям с задержкой
    // Это помогает избежать проблем с поиском, когда сайт не успевает обработать ввод
    const charLength = sellerName.length;
    for (let i = 0; i < charLength; i++) {
      const char = sellerName.charAt(i);
      await driver.executeScript(`
        const el = arguments[0];
        const currentValue = el.value;
        el.value = currentValue + arguments[1];
        el.dispatchEvent(new Event('input', { bubbles: true }));
      `, searchField, char);
      
      // Небольшая задержка после каждого символа
      await driver.sleep(100);
    }
    
    console.log(`✅ Введен текст в поле поиска: "${sellerName}"`);
    
    // Дополнительно нажимаем Enter для активации поиска
    try {
      await driver.actions().sendKeys('\uE007').perform(); // Enter key
    } catch (error) {
      console.error('❌ Ошибка при отправке Enter:', error.message);
    }
    
    // Ждем появления результатов после ввода текста
    await driver.sleep(2000);
    
    // Используем JavaScript для надежного поиска продавца в списке
    const foundProduct = await driver.executeScript(`
      try {
        const searchText = arguments[0].toLowerCase();
        console.log('Ищем продавца в списке:', searchText);
        
        // Функция проверки видимости элемента
        function isVisible(element) {
          if (!element) return false;
          if (window.getComputedStyle(element).display === 'none') return false;
          if (window.getComputedStyle(element).visibility === 'hidden') return false;
          if (element.offsetParent === null && element.tagName !== 'BODY') return false;
          return element.offsetWidth > 0 && element.offsetHeight > 0;
        }
        
        // Проверяем, есть ли класс "searching", что означает отсутствие результатов
        const searchingClass = document.querySelector('.filter__input-search.input-search.searching');
        const emptySearch = document.querySelector('.filter__empty-search');
        
        if ((searchingClass && isVisible(searchingClass)) || 
            (emptySearch && isVisible(emptySearch))) {
          console.log('Обнаружен класс searching или empty-search, продавец не найден');
          return { found: false, reason: 'searching' };
        }
        
        // Ищем все возможные элементы списка продавцов
        const selectors = [
          '.checkbox-with-text__text', 
          '.filter__item', 
          '.checkbox-with-text',
          '.checkbox-with-text *',
          '.filter__checkbox',
          '.filter__list *'
        ];
        
        const allElements = [];
        for (const selector of selectors) {
          const elements = document.querySelectorAll(selector);
          for (const el of elements) {
            if (isVisible(el) && !allElements.includes(el)) {
              allElements.push(el);
            }
          }
        }
        
        // Ищем элементы с текстом, совпадающим с именем продавца
        const matchingElements = [];
        for (const el of allElements) {
          const elText = (el.innerText || el.textContent || '').toLowerCase().trim();
          if (elText && (elText === searchText || elText.includes(searchText) || searchText.includes(elText))) {
            matchingElements.push(el);
          }
        }
        
        console.log('Найдено совпадений:', matchingElements.length);
        
        // Если найдены элементы, выбираем лучший
        if (matchingElements.length > 0) {
          // Сортируем по точности совпадения
          matchingElements.sort((a, b) => {
            const aText = (a.innerText || a.textContent || '').toLowerCase().trim();
            const bText = (b.innerText || b.textContent || '').toLowerCase().trim();
            
            // Приоритет точным совпадениям
            if (aText === searchText && bText !== searchText) return -1;
            if (aText !== searchText && bText === searchText) return 1;
            
            // Затем приоритет элементам checkbox-with-text
            const aHasCheckbox = a.classList.contains('checkbox-with-text') || 
                                a.closest('.checkbox-with-text') !== null;
            const bHasCheckbox = b.classList.contains('checkbox-with-text') || 
                                b.closest('.checkbox-with-text') !== null;
            
            if (aHasCheckbox && !bHasCheckbox) return -1;
            if (!aHasCheckbox && bHasCheckbox) return 1;
            
            return 0;
          });
          
          const bestMatch = matchingElements[0];
          
          // Пробуем найти кликабельный элемент
          let elementToClick = bestMatch;
          
          // Если это не чекбокс или его контейнер, ищем родительский элемент
          if (!bestMatch.classList.contains('checkbox-with-text')) {
            const parent = bestMatch.closest('.checkbox-with-text') || 
                          bestMatch.closest('.filter__item') || 
                          bestMatch.closest('li');
            
            if (parent) elementToClick = parent;
          }
          
          // Прокручиваем к элементу и выделяем его для отладки
          elementToClick.scrollIntoView({block: "center", behavior: "smooth"});
          const originalStyle = elementToClick.style.cssText;
          elementToClick.style.border = '2px solid red';
          elementToClick.style.backgroundColor = 'yellow';
          
          // Кликаем по элементу
          setTimeout(() => {
            try {
              elementToClick.click();
              console.log('Клик выполнен на элемент:', elementToClick.tagName, 
                          'с текстом:', (elementToClick.innerText || '').substring(0, 50));
              
              // Восстанавливаем стиль
              setTimeout(() => {
                elementToClick.style.cssText = originalStyle;
              }, 1000);
            } catch (e) {
              console.error('Ошибка при клике:', e);
            }
          }, 500);
          
          return { 
            found: true, 
            element: elementToClick,
            text: elementToClick.innerText || elementToClick.textContent || ''
          };
        }
        
        return { found: false, reason: 'no_matches' };
      } catch (e) {
        console.error('Ошибка в JavaScript при поиске продавца:', e);
        return { found: false, reason: 'error', message: e.toString() };
      }
    `, sellerName.toLowerCase());
    
    if (!foundProduct || !foundProduct.found) {
      // Если не нашли с помощью JavaScript, пробуем альтернативный метод
      if (foundProduct && foundProduct.reason === 'searching') {
        console.log(`⚠️ Продавец не найден в списке (обнаружен класс searching)`);
      } else {
        console.log(`⚠️ Продавец "${sellerName}" не найден в списке фильтров. Пропускаем...`);
      }
      
      // Пробуем принудительный поиск по тексту как последний шанс
      console.log('🔄 Пробуем принудительный поиск по тексту...');
      const forceClickResult = await forceClickOnText(driver, sellerName);
      if (!forceClickResult) {
        return false;
      }
      
      console.log(`✅ Успешно нажали на продавца "${sellerName}" с помощью принудительного клика`);
    } else {
      console.log(`✅ Найден продавец "${sellerName}" в списке: ${foundProduct.text}`);
    }
    
    // Ждем, пока запрос выполнится
    await driver.sleep(2000);
    
    // Получаем перехваченные запросы, сделанные во время поиска
    await getCapturedRequests(driver, capturedRequests);
    
    // Убираем дополнительный клик, достаточно одного клика для получения запросов
    // Запросы уже должны были быть собраны после первого клика
    
    return true;
  } catch (error) {
    console.error(`❌ Ошибка при поиске продавца "${sellerName}":`, error.message);
    return false;
  }
} 