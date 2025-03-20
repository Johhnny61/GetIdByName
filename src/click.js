/**
 * Модуль для кликов и взаимодействия с элементами
 * Содержит функции для безопасных кликов и других взаимодействий с элементами страницы
 */

import { By, until, Key } from 'selenium-webdriver';
import { clearPerformanceEntries } from "./api.js"
import { deleteNameFromDB } from "./db-operations.js";

export async function safeClick(driver, element) {
  try {
    // Прокручиваем к элементу
    await driver.executeScript('arguments[0].scrollIntoView({block: "center", behavior: "smooth"})', element);
    await driver.sleep(500);

    // Нажимаем на элемент
    await element.click();

    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Безопасно вводит текст в поле ввода
 * @param {WebDriver} driver - Драйвер Selenium
 * @param {WebElement} element - Элемент для ввода текста
 * @param {string} text - Текст для ввода
 * @param {string} elementName - Название элемента для логирования
 * @returns {Promise<boolean>} - Успешно ли выполнен ввод текста
 */
export async function safeInput(driver, element, text, elementName) {
  try {
    console.log(`⌨️ Вводим текст в ${elementName}...`);

    // Очищаем поле ввода
    await element.clear();
    await driver.sleep(500);

    // Вводим текст
    await element.sendKeys(text);
    console.log(`✅ Успешно ввели текст в ${elementName}.`);
    return true;
  } catch (error) {
    console.error(`❌ Ошибка при вводе текста в ${elementName}:`, error);

    // Пробуем ввести текст через JavaScript, если обычный ввод не сработал
    try {
      // Устанавливаем значение поля
      await driver.executeScript(`arguments[0].value = "${text.replace(/"/g, '\\"')}";`, element);

      // Генерируем событие ввода для активации обработчиков
      await driver.executeScript(`
        const event = new Event('input', { bubbles: true });
        arguments[0].dispatchEvent(event);
      `, element);

      console.log(`✅ Успешно ввели текст в ${elementName} через JavaScript.`);
      return true;
    } catch (jsError) {
      console.error(`❌ Ошибка при JavaScript-вводе текста в ${elementName}:`, jsError);
      return false;
    }
  }
}

export async function openFiltersAndSearchSellers(driver) {
  try {
    console.log('🔍 Ищем кнопку "Все фильтры"...');

    // Ищем кнопку "Все фильтры"
    const allFiltersButton = await driver.findElement(By.css('.dropdown-filter__btn--all'));

    if (allFiltersButton) {
      // Нажимаем на кнопку "Все фильтры"
      const clickOnAllFilterButton = await safeClick(driver, allFiltersButton);

      if(!clickOnAllFilterButton) {
        console.log('Не получилось нажать на все фильтры');
        return false;
      }

      // Ждем появления панели фильтров
      await driver.wait(until.elementLocated(By.css('.filters-desktop.shown')), 10000);
      console.log('✅ Панель фильтров открыта');

      // Находим контейнер фильтров
      const filtersContainer = await driver.findElement(By.css('.filters-desktop.shown'));

      // Прокручиваем панель фильтров вниз, чтобы найти фильтр продавца
      await driver.executeScript(`
        const container = arguments[0];
        container.scrollTo(0, container.scrollHeight);
      `, filtersContainer);

      await driver.sleep(2000);

      // Ищем фильтр продавца
      const sellerFilterTitle = await driver.findElements(By.xpath('//h3[contains(text(), "Продавец")]'));

      if (sellerFilterTitle.length > 0) {
        // Прокручиваем к фильтру продавца
        await driver.executeScript('arguments[0].scrollIntoView({block: "center", behavior: "smooth"})', sellerFilterTitle[0]);
        await driver.sleep(1000);

        // Находим родительский элемент фильтра продавца
        const sellerFilter = await sellerFilterTitle[0].findElement(By.xpath('./ancestor::div[contains(@class, "filters-desktop__item")]'));

        // Ищем кнопку "Показать все" внутри фильтра продавца
        const showAllButton = await sellerFilter.findElement(By.css('.filter__show-all'));

        if(!showAllButton){
          console.log('Не получилось найти кнопку показать все');
          return;
        }

        // Нажимаем на кнопку "Показать все"
        const showAllClick = await safeClick(driver, showAllButton);

        if(!showAllClick) {f
          console.log('Не получилось нажать на показать все');
          return false;
        }

        // Ждем загрузки списка продавцов и появления поля поиска
        await driver.sleep(2000);

        // Используем надежный способ для поиска поля ввода
        console.log('🔍 Ищем поле поиска продавцов...');
        // const searchField = await findSellerSearchFieldWithJS(driver, sellerFilter);
        const searchField = await driver.executeScript(`
          const containers = document.querySelectorAll('.filters-desktop__item.j-filter-container');
          if (containers.length > 4) {
            const targetContainer = containers[4];
            const input = targetContainer.querySelector('input');
            return input;
          }
          return null;
        `);

        if(!searchField){
          console.log('Не удалось найти инпут');
          return;
        }

        console.log('✅ Найдено поле поиска продавцов');

        // Прокручиваем к полю поиска и активируем его
        await driver.executeScript('arguments[0].scrollIntoView({block: "center", behavior: "smooth"})', searchField);
        await driver.sleep(500);

        // Нажимаем на поле поиска, чтобы активировать его
        const inputClick = await safeClick(driver, searchField);

        if(!inputClick){
          console.log('Не получилось нажать на input');
          return;
        }

        await driver.sleep(500);

        console.log('✅ Фильтр продавцов открыт и готов к поиску.');
        return true;
      }
      return false;
    }
    return false;
  } catch (error) {
    console.error('❌ Ошибка при открытии фильтров и поиске продавцов:', error);
    return false;
  }
}

/**
 * Активирует поле поиска продавцов и вводит данные для поиска
 * Функция предполагает, что фильтр продавцов уже открыт с помощью openFiltersAndSearchSellers
 * 
 * @param {WebDriver} driver - Драйвер Selenium
 * @param {string} searchText - Текст для поиска продавца
 * @returns {Promise<boolean>} - true, если удалось активировать поле и ввести текст, иначе false
 */
export async function activateSellerSearchAndInput(driver, searchText) {
  try {
    // To clear api requests
    await clearPerformanceEntries(driver)
    console.log(`🔍 Активация поля поиска и ввод запроса: "${searchText}"...`);

    // Находим фильтр продавца
    const sellerFilterTitle = await driver.findElements(By.xpath('//h3[contains(text(), "Продавец")]'));

    let sellerFilter = null;
    if (sellerFilterTitle.length > 0) {
      console.log('✅ Найден фильтр "Продавец"');

      // Находим родительский элемент фильтра продавца
      sellerFilter = await sellerFilterTitle[0].findElement(By.xpath('./ancestor::div[contains(@class, "filters-desktop__item")]'));
    } else {
      console.log('⚠️ Не найден фильтр "Продавец". Будем искать элемент ввода глобально.');
    }

    // Пытаемся найти поле поиска с помощью нашей специальной функции
    console.log('🔍 Ищем поле поиска с помощью JavaScript...');
    let searchField = await findSellerSearchFieldWithJS(driver, sellerFilter);

    // Если не нашли с фильтром, попробуем глобальный поиск
    if (!searchField) {
      console.log('⚠️ Не найдено поле поиска в фильтре продавцов. Пробуем глобальный поиск...');
      searchField = await findSellerSearchFieldWithJS(driver);
    }

    // Если все равно не нашли, ищем любой видимый инпут
    if (!searchField) {
      console.log('⚠️ Не найдено поле поиска продавцов ни одним из методов.');

      // Последняя попытка - ищем любой инпут на странице
      try {
        const allInputs = await driver.findElements(By.css('input'));
        console.log(`На странице найдено ${allInputs.length} инпутов.`);

        // Берем первый видимый инпут
        for (const input of allInputs) {
          try {
            if (await input.isDisplayed()) {
              searchField = input;
              console.log('✅ Найден первый видимый инпут на странице');
              break;
            }
          } catch (error) {
            continue;
          }
        }
      } catch (error) {
        console.error('❌ Ошибка при поиске инпутов на странице:', error);
      }

      if (!searchField) {
        return false;
      }
    }

    // Прокручиваем к полю поиска
    await driver.executeScript('arguments[0].scrollIntoView({block: "center", behavior: "smooth"})', searchField);
    await driver.sleep(500);

    // Активируем поле поиска любым доступным способом
    try {
      // 1. Попытка: клик через Selenium
      await safeClick(driver, searchField, 'поле поиска продавцов');
      await driver.sleep(500);

      // 2. Попытка: JavaScript методы
      await driver.executeScript(`
        const element = arguments[0];
        // Фокус и клик
        element.focus();
        element.click();
        
        // Очистка 
        element.value = '';
      `, searchField);

      await driver.sleep(500);
    } catch (error) {
      console.error('❌ Ошибка при активации поля поиска:', error);
    }

    // Ввод текста по одному символу с задержкой
    // Это помогает избежать проблем с поиском, когда сайт не успевает обработать ввод
    await driver.executeScript(`
        const el = arguments[0];
        const searchText = arguments[1];
      
        // Устанавливаем значение сразу как всё слово
        el.value = searchText;
        
        // Генерируем событие input для обновления значений
        el.dispatchEvent(new Event('input', { bubbles: true }));
      `, searchField, searchText);
      
    // Небольшая задержка после выполнения
    await driver.sleep(500);
      
    console.log(`✅ Текст "${searchText}" введен в поле поиска продавцов`);

    // Дополнительно нажимаем Enter для активации поиска
    try {
      await driver.actions().sendKeys('\uE007').perform(); // Enter key
    } catch (error) {
      console.error('❌ Ошибка при отправке Enter:', error);
    }

    // Ждем немного, чтобы поиск начал выполняться
    await driver.sleep(2000);

    // Используем JavaScript для надежного поиска продавца в списке
    // const foundProduct = await driver.executeScript(`
    //   try {
    //     const searchText = arguments[0].toLowerCase();
    //     console.log('Ищем продавца в списке:', searchText);
        
    //     // Функция проверки видимости элемента
    //     function isVisible(element) {
    //       if (!element) return false;
    //       if (window.getComputedStyle(element).display === 'none') return false;
    //       if (window.getComputedStyle(element).visibility === 'hidden') return false;
    //       if (element.offsetParent === null && element.tagName !== 'BODY') return false;
    //       return element.offsetWidth > 0 && element.offsetHeight > 0;
    //     }
        
    //     // Проверяем, есть ли класс "searching", что означает отсутствие результатов
    //     const searchingClass = document.querySelector('.filter__input-search.input-search.searching');
    //     const emptySearch = document.querySelector('.filter__empty-search');
        
    //     if ((searchingClass && isVisible(searchingClass)) || 
    //         (emptySearch && isVisible(emptySearch))) {
    //       console.log('Обнаружен класс searching или empty-search, продавец не найден');
    //       return { found: false, reason: 'searching' };
    //     }
        
    //     // Ищем все возможные элементы списка продавцов
    //     const selectors = [
    //       '.checkbox-with-text__text', 
    //       '.filter__item', 
    //       '.checkbox-with-text',
    //       '.checkbox-with-text *',
    //       '.filter__checkbox',
    //       '.filter__list *'
    //     ];
        
    //     const allElements = [];
    //     for (const selector of selectors) {
    //       const elements = document.querySelectorAll(selector);
    //       for (const el of elements) {
    //         if (isVisible(el) && !allElements.includes(el)) {
    //           allElements.push(el);
    //         }
    //       }
    //     }
        
    //     // Ищем элементы с текстом, совпадающим с именем продавца
    //     const matchingElements = [];
    //     // Находим четвертый элемент с классом filter__list (индекс 3)
    //     const filterLists = document.querySelectorAll('.filter__list');
    //     if (filterLists.length > 3) {
    //       const targetList = filterLists[3];
    //       // Ищем внутри этого элемента
    //       const elementsInList = targetList.querySelectorAll('*');
    //       for (const el of elementsInList) {
    //         const elText = (el.innerText || el.textContent || '').toLowerCase().trim();
    //         if (elText && (elText === searchText || elText.includes(searchText) || searchText.includes(elText))) {
    //           matchingElements.push(el);
    //         }
    //       }
    //     }
    //     console.log('Найдено совпадений:', matchingElements.length);
        
    //     // Если найдены элементы, выбираем лучший
    //     if (matchingElements.length > 0) {
    //       // Сортируем по точности совпадения
    //       matchingElements.sort((a, b) => {
    //         const aText = (a.innerText || a.textContent || '').toLowerCase().trim();
    //         const bText = (b.innerText || b.textContent || '').toLowerCase().trim();
            
    //         // Приоритет точным совпадениям
    //         if (aText === searchText && bText !== searchText) return -1;
    //         if (aText !== searchText && bText === searchText) return 1;
            
    //         // Затем приоритет элементам checkbox-with-text
    //         const aHasCheckbox = a.classList.contains('checkbox-with-text') || 
    //                            a.closest('.checkbox-with-text') !== null;
    //         const bHasCheckbox = b.classList.contains('checkbox-with-text') || 
    //                            b.closest('.checkbox-with-text') !== null;
            
    //         if (aHasCheckbox && !bHasCheckbox) return -1;
    //         if (!aHasCheckbox && bHasCheckbox) return 1;
            
    //         return 0;
    //       });
          
    //       const bestMatch = matchingElements[0];
          
    //       // Пробуем найти кликабельный элемент
    //       let elementToClick = bestMatch;

    //       console.log(elementToClick);
          
    //       // Если это не чекбокс или его контейнер, ищем родительский элемент
    //       if (!bestMatch.classList.contains('checkbox-with-text')) {
    //         const parent = bestMatch.closest('.checkbox-with-text') || 
    //                       bestMatch.closest('.filter__item') || 
    //                       bestMatch.closest('li');
            
    //         if (parent) elementToClick = parent;
    //       }
          
    //       // Прокручиваем к элементу и выделяем его для отладки
    //       elementToClick.scrollIntoView({block: "center", behavior: "smooth"});
    //       const originalStyle = elementToClick.style.cssText;
    //       elementToClick.style.border = '2px solid red';
    //       elementToClick.style.backgroundColor = 'yellow';
          
    //       // Кликаем по элементу
    //       setTimeout(() => {
    //         try {

    //           console.log('!!!!!!!!!!!!!!!!!!!!!!!')
    //           console.log(elementToClick)
    //           console.log('!!!!!!!!!!!!!!!!!!!!!!!')
    //           elementToClick.click();
    //           console.log('Клик выполнен на элемент:', elementToClick.tagName, 
    //                       'с текстом:', (elementToClick.innerText || '').substring(0, 50));
              
    //           // Восстанавливаем стиль
    //           setTimeout(() => {
    //             elementToClick.style.cssText = originalStyle;
    //           }, 1000);
    //         } catch (e) {
    //           console.error('Ошибка при клике:', e);
    //         }
    //       }, 500);
          
    //       return { 
    //         found: true, 
    //         element: elementToClick,
    //         text: elementToClick.innerText || elementToClick.textContent || ''
    //       };
    //     }
        
    //     return { found: false, reason: 'no_matches' };
    //   } catch (e) {
    //     console.error('Ошибка в JavaScript при поиске продавца:', e);
    //     return { found: false, reason: 'error', message: e.toString() };
    //   }
    // `, searchText.toLowerCase());

    const foundProduct = await driver.executeScript(`
      const searchText = arguments[0];
      const containers = document.querySelectorAll('.filters-desktop__item.j-filter-container');
      
      for (const container of containers) {
        const title = container.querySelector('.filters-desktop__item-title');
        if (title && title.textContent.trim() === 'Продавец') {
          const checkboxes = container.querySelectorAll('.checkbox-with-text__text');
          for (const checkbox of checkboxes) {
            if (checkbox.textContent.trim() === searchText) {
              checkbox.scrollIntoView({block: "center", behavior: "smooth"});
              checkbox.click();
              return { found: true, text: checkbox.textContent.trim() };
            }
          }
        }
      }
      return { found: false };
    `, searchText);

    // if (!foundProduct || !foundProduct.found) {
    //   // Если не нашли с помощью JavaScript, пробуем альтернативный метод
    //   if (foundProduct && foundProduct.reason === 'searching') {
    //     console.log(`⚠️ Продавец "${searchText}" не найден в списке (обнаружен класс searching).`);
    //   } else {
    //     console.log(`⚠️ Не найдены результаты поиска для продавца "${searchText}".`);
    //   }

    //   // Пробуем принудительный поиск по тексту как последнее средство
    //   console.log('🔄 Пробуем принудительный поиск по тексту...');
    //   const forceClickResult = await forceClickOnText(driver, searchText);
    //   if (!forceClickResult) {
    //     return false;
    //   }

    //   console.log(`✅ Успешно нажали на продавца "${searchText}" с помощью принудительного клика`);
    //   await driver.sleep(1000);
    //   return true;
    // } else {
    //   console.log(`✅ Найден результат поиска для продавца "${searchText}": ${foundProduct.text}`);
    //   await driver.sleep(1000);
    //   return true;
    // }

    if (!foundProduct || !foundProduct.found) {
      console.log('Not found');
      console.log('Deleting2');
      await deleteNameFromDB(searchText);
      return false;
    } 
    console.log('Found')
    return true;

  } catch (error) {
    console.error('❌ Ошибка при активации поля поиска и вводе текста:', error);
    return false;
  }
}

/**
 * Ищет элемент поиска продавцов с помощью JavaScript
 * Эта функция использует прямую инжекцию JavaScript для поиска элемента ввода
 * 
 * @param {WebDriver} driver - Драйвер Selenium
 * @param {WebElement} sellerFilter - Элемент фильтра продавцов (если известен)
 * @returns {Promise<WebElement|null>} - Найденный элемент или null
 */
export async function findSellerSearchFieldWithJS(driver, sellerFilter = null) {
    try {
      console.log('🔍 Поиск поля ввода с помощью JavaScript...');
      
      // Если передан конкретный фильтр, ищем в нем
      if (sellerFilter) {
        const searchField = await driver.executeScript(`
          const filter = arguments[0];
          
        // Функция проверки, является ли элемент видимым
        function isVisible(element) {
          return !!(element.offsetWidth || element.offsetHeight || element.getClientRects().length);
        }
        
        // 1. Сначала ищем по атрибутам
        const allInputs = filter.querySelectorAll('input');
        for (const input of allInputs) {
          if (isVisible(input)) {
            const placeholder = input.placeholder || '';
            const type = input.type || '';
            const className = input.className || '';
            
            if (
              placeholder.includes('Найти') || 
              className.includes('search') || 
              type === 'search' ||
              input.getAttribute('role') === 'searchbox'
            ) {
              console.log('Найден инпут по атрибутам:', input);
              return input;
            }
          }
        }
        
        // 2. Если не нашли по атрибутам, берем первый видимый инпут
        for (const input of allInputs) {
          if (isVisible(input)) {
            console.log('Найден первый видимый инпут:', input);
            return input;
          }
        }
        
        return null;
      `, sellerFilter);

      if (searchField) {
        console.log('✅ Найдено поле поиска в фильтре с помощью JavaScript');
        return searchField;
        }
      }
      
      
      console.log('❌ Поле поиска не найдено');
      return null;
    } catch (error) {
      console.error('Ошибка при поиске поля ввода:', error);
      return null;
    }
  }

/**
 * Принудительно нажимает на элемент, содержащий указанный текст
 * Используется как последний вариант, когда другие методы не работают
 * 
 * @param {WebDriver} driver - Драйвер Selenium
 * @param {string} text - Текст, содержащийся в элементе
 * @returns {Promise<boolean>} - true, если удалось нажать на элемент
 */
export async function forceClickOnText(driver, text) {
  try {
    console.log(`🔍 Принудительный поиск и клик на элемент, содержащий текст "${text}"...`);

    // Пробуем найти элемент по XPath с более широким поиском
    const result = await driver.executeScript(`
      try {
        const resetButtons = document.querySelectorAll('.filters-desktop__btn-reset');
        if (resetButtons && resetButtons.length > 4) {
            resetButtons[4].scrollIntoView({block: "center", behavior: "smooth"});
            resetButtons[4].click();
        }
        const searchText = arguments[0].toLowerCase();
        
        // Функция проверки видимости элемента
        function isVisible(element) {
          if (!element) return false;
          if (window.getComputedStyle(element).display === 'none') return false;
          if (window.getComputedStyle(element).visibility === 'hidden') return false;
          if (element.offsetParent === null && element.tagName !== 'BODY') return false;
          return element.offsetWidth > 0 && element.offsetHeight > 0;
        }
        
        // Функция для очистки и нормализации текста
        function normalizeText(text) {
          return text.toLowerCase().trim().replace(/\\s+/g, ' ');
        }
        
        console.log('Ищем элементы с текстом: "' + searchText + '"');
        
        // Коллекция для хранения найденных элементов
        const matchingElements = [];
        
        // Метод 1: Поиск по XPath
        try {
          const xpathExpressions = [
            // Точное совпадение
            "//*[text()='" + searchText.replace(/'/g, "\\'") + "']",
            // Содержит текст
            "//*[contains(text(), '" + searchText.replace(/'/g, "\\'") + "')]",
            // Содержит текст в нижнем регистре (для надежности)
            "//*[contains(translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), '" + searchText.replace(/'/g, "\\'") + "')]"
          ];
          
          for (const xpath of xpathExpressions) {
            const xpathResult = document.evaluate(
              xpath,
              document,
              null,
              XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
              null
            );
            
            for (let i = 0; i < xpathResult.snapshotLength; i++) {
              const el = xpathResult.snapshotItem(i);
              if (isVisible(el) && !matchingElements.includes(el)) {
                matchingElements.push(el);
              }
            }
          }
        } catch (e) {
          console.error('Ошибка при поиске по XPath:', e);
        }
        
        // Метод 2: Поиск всех элементов на странице
        // Ищем все видимые элементы, которые могут содержать текст
        try {
          const textElements = document.querySelectorAll('div, span, label, a, button, li, td, th, p, h1, h2, h3, h4, h5, h6');
          
          for (const el of textElements) {
            if (isVisible(el)) {
              const elText = normalizeText(el.innerText || el.textContent || '');
              
              // Проверяем, содержит ли текст элемента искомый текст
              if (elText.includes(searchText)) {
                if (!matchingElements.includes(el)) {
                  matchingElements.push(el);
                }
              }
            }
          }
        } catch (e) {
          console.error('Ошибка при поиске всех элементов:', e);
        }
        
        // Метод 3: Ищем специфические элементы Wildberries
        try {
          // Ищем все элементы li в списке фильтров
          const filterItems = document.querySelectorAll('.filter__item, .checkbox-with-text, .checkbox-with-text__text');
          
          for (const el of filterItems) {
            if (isVisible(el)) {
              const elText = normalizeText(el.innerText || el.textContent || '');
              
              // Проверяем, содержит ли текст элемента искомый текст
              if (elText.includes(searchText)) {
                if (!matchingElements.includes(el)) {
                  matchingElements.push(el);
                }
              }
            }
          }
        } catch (e) {
          console.error('Ошибка при поиске специфических элементов WB:', e);
        }
        
        console.log('Найдено ' + matchingElements.length + ' элементов с текстом "' + searchText + '"');
        
        // Отладочная информация о найденных элементах
        for (let i = 0; i < Math.min(5, matchingElements.length); i++) {
          const el = matchingElements[i];
          console.log('Элемент #' + (i+1) + ':', el.tagName, 
                     'Текст:', (el.innerText || el.textContent || '').substring(0, 50),
                     'Класс:', el.className);
        }
        
        // Если найдены элементы, нажимаем
        if (matchingElements.length > 0) {
          // Сортируем найденные элементы по приоритету:
          // - checkbox-with-text имеет высший приоритет
          // - Затем элементы с точным совпадением текста
          matchingElements.sort((a, b) => {
            const aHasCheckbox = a.classList.contains('checkbox-with-text') || 
                                a.classList.contains('filter__item') || 
                                a.closest('.checkbox-with-text') !== null;
            const bHasCheckbox = b.classList.contains('checkbox-with-text') || 
                                b.classList.contains('filter__item') || 
                                b.closest('.checkbox-with-text') !== null;
            
            if (aHasCheckbox && !bHasCheckbox) return -1;
            if (!aHasCheckbox && bHasCheckbox) return 1;
            
            const aText = normalizeText(a.innerText || a.textContent || '');
            const bText = normalizeText(b.innerText || b.textContent || '');
            
            const aExactMatch = aText === searchText;
            const bExactMatch = bText === searchText;
            
            if (aExactMatch && !bExactMatch) return -1;
            if (!aExactMatch && bExactMatch) return 1;
            
            return 0;
          });

          console.log('!!!!!!!!!!!!!');
          console.log(matchingElements);
          console.log('!!!!!!!!!!!!!');
          
          // Берем лучший элемент
          const element = matchingElements[0];
          
          // Прокручиваем к элементу
          element.scrollIntoView({block: "center", behavior: "smooth"});
          
          // Добавляем обводку для отладки
          const originalStyle = element.style.cssText;
          element.style.border = '2px solid red';
          element.style.backgroundColor = 'yellow';
          
          // Пауза для визуального восприятия
          await new Promise(resolve => setTimeout(resolve, 500));
          
          // Нажимаем несколькими способами
          try {
            // Способ 1: диспатч события клика
            element.dispatchEvent(new MouseEvent('click', {
              view: window,
              bubbles: true,
              cancelable: true,
              clientX: element.getBoundingClientRect().left + element.offsetWidth / 2,
              clientY: element.getBoundingClientRect().top + element.offsetHeight / 2
            }));
            
            // Способ 2: нативный метод click()
            element.click();
            
            // Способ 3: Ищем родительский элемент с checkbox и кликаем по нему
            const parentWithCheckbox = element.closest('.checkbox-with-text') || 
                                      element.closest('.filter__item') || 
                                      element.closest('li');
            if (parentWithCheckbox) {
              parentWithCheckbox.click();
            }
            
            // Восстанавливаем стиль
            setTimeout(() => {
              element.style.cssText = originalStyle;
            }, 1000);
            
            console.log('Успешно нажали на элемент с текстом "' + searchText + '"');
            return true;
          } catch (clickError) {
            console.error('Ошибка при клике:', clickError);
            
            // Если клик не удался, пробуем найти чекбокс внутри найденного элемента
            try {
              const checkbox = element.querySelector('input[type="checkbox"]');
              if (checkbox) {
                checkbox.click();
                console.log('Успешно нажали на чекбокс внутри элемента');
                return true;
              }
            } catch (e) {
              console.error('Ошибка при клике на чекбокс:', e);
            }
            
            return false;
          }
        }
        
        return false;
      } catch (e) {
        console.error('Ошибка в JavaScript:', e);
        return false;
      }
    `, text);

    if (result) {
      console.log(`✅ Успешно нажали на элемент с текстом "${text}" через JavaScript`);
      await driver.sleep(1000); // Даем время для обработки клика
      return true;
    } else {
      console.log(`⚠️ Не удалось найти или нажать на элемент с текстом "${text}"`);
      return false;
    }
  } catch (error) {
    console.error(`❌ Ошибка при принудительном клике на элемент с текстом "${text}":`, error);
    return false;
  }
} 