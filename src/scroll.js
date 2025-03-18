/**
 * Модуль для функций прокрутки элементов на странице
 * Содержит функции для разных типов прокрутки и позиционирования элементов
 */

/**
 * Прокручивает к элементу, центрируя его на экране
 * @param {WebDriver} driver - Драйвер Selenium
 * @param {WebElement} element - Элемент, к которому нужно прокрутить
 * @param {string} elementName - Название элемента для логирования
 * @returns {Promise<boolean>} - Успешно ли выполнена прокрутка
 */
export async function scrollToElement(driver, element, elementName) {
  try {
    console.log(`🔄 Прокручиваем к элементу: ${elementName}...`);
    
    // Прокручиваем к элементу так, чтобы он был в центре экрана
    await driver.executeScript('arguments[0].scrollIntoView({block: "center", behavior: "smooth"})', element);
    await driver.sleep(500);
    
    console.log(`✅ Успешно прокрутили к элементу: ${elementName}.`);
    return true;
  } catch (error) {
    console.error(`❌ Ошибка при прокрутке к элементу ${elementName}:`, error.message);
    return false;
  }
}

/**
 * Прокручивает к элементу с отступом
 * @param {WebDriver} driver - Драйвер Selenium
 * @param {WebElement} element - Элемент, к которому нужно прокрутить
 * @param {string} elementName - Название элемента для логирования
 * @param {number} offsetPx - Отступ в пикселях (положительное значение - прокрутка вверх)
 * @returns {Promise<boolean>} - Успешно ли выполнена прокрутка
 */
export async function scrollWithOffset(driver, element, elementName, offsetPx = 100) {
  try {
    console.log(`🔄 Прокручиваем к элементу: ${elementName}...`);
    
    // Прокручиваем к элементу так, чтобы он был в центре экрана
    await driver.executeScript('arguments[0].scrollIntoView({block: "center", behavior: "smooth"})', element);
    await driver.sleep(500);
    
    // Если задан отступ, то добавляем его
    if (offsetPx !== 0) {
      await driver.executeScript(`
        const element = arguments[0];
        const offset = arguments[1];
        const container = element.closest('.filters-desktop') || document.scrollingElement || document.documentElement;
        if (container) {
          const currentScroll = container.scrollTop;
          container.scrollTop = currentScroll - offset;
        }
      `, element, offsetPx);
      
      await driver.sleep(300);
    }
    
    console.log(`✅ Успешно прокрутили к элементу: ${elementName}.`);
    return true;
  } catch (error) {
    console.error(`❌ Ошибка при прокрутке к элементу ${elementName}:`, error.message);
    
    // Запасной вариант: простая прокрутка к элементу
    try {
      await driver.executeScript('arguments[0].scrollIntoView()', element);
      console.log(`✅ Использован запасной метод прокрутки к элементу: ${elementName}.`);
      return true;
    } catch (backupError) {
      console.error(`❌ Критическая ошибка при прокрутке к элементу ${elementName}:`, backupError.message);
      return false;
    }
  }
}

/**
 * Прокручивает контейнер до максимума вниз
 * @param {WebDriver} driver - Драйвер Selenium
 * @param {WebElement} container - Контейнер для прокрутки
 * @param {string} containerName - Название контейнера для логирования
 * @returns {Promise<boolean>} - Успешно ли выполнена прокрутка
 */
export async function scrollToBottom(driver, container, containerName) {
  try {
    console.log(`🔄 Прокручиваем ${containerName} вниз...`);
    
    // Прокручиваем контейнер в самый низ
    await driver.executeScript(`
      const container = arguments[0];
      container.scrollTo(0, container.scrollHeight);
    `, container);
    
    await driver.sleep(1000);
    console.log(`✅ Успешно прокрутили ${containerName} вниз.`);
    return true;
  } catch (error) {
    console.error(`❌ Ошибка при прокрутке ${containerName} вниз:`, error.message);
    return false;
  }
} 