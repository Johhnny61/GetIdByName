import { By } from "selenium-webdriver";
import { setupDriver, openWildberriesPage } from "./src/browser.js";
import {
  openFiltersAndSearchSellers,
  activateSellerSearchAndInput,
  safeClick,
} from "./src/click.js";
import { searchSellerByName } from "./src/search.js";
import {
  getCapturedRequests,
  extractSellerIdFromCapturedRequests,
  stopRequestListeners,
  setupNetworkInterception,
} from "./src/api.js";
import {
  getSellersWithoutId,
  updateSellerIdInDatabase,
  closeDbConnection,
} from "./src/db-operations.js";

// Глобальные переменные
let mainDriver = null;
let capturedRequests = [];

async function main() {
  try {
    console.log("🔌 Подключение к базе данных установлено.");

    // Получаем список продавцов без ID
    const sellersData = await getSellersWithoutId();

    if (sellersData.length === 0) {
      console.log("ℹ️ Нет продавцов без ID в базе данных.");
      return;
    }

    // Настраиваем драйвер браузера
    mainDriver = await setupDriver({
      width: 1200,
      height: 800,
      enableNetworkMonitoring: true,
    });

    // Открываем страницу Wildberries
    await openWildberriesPage(mainDriver);

    // Настраиваем обработчики для перехвата запросов с помощью Performance API
    await setupNetworkInterception(mainDriver);

    // Открываем фильтры и переходим к поиску продавцов
    const filtersOpened = await openFiltersAndSearchSellers(mainDriver);

    if (!filtersOpened) {
      console.error("❌ Не удалось открыть фильтры для поиска продавцов.");
      return;
    }

    




  } catch (error) {
    console.log("Critical error in main function: ", error);
  }
}
