-- Создание базы данных (если ещё не существует)
CREATE DATABASE IF NOT EXISTS wildberries;

-- Подключение к базе данных
\c wildberries;

-- Проверка существования таблицы
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'sellers') THEN
        -- Создание таблицы продавцов
        CREATE TABLE sellers (
            id SERIAL PRIMARY KEY,
            firm_name VARCHAR(255) NOT NULL,
            wb_id VARCHAR(50) DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        
        -- Добавление индексов для ускорения поиска
        CREATE INDEX idx_sellers_firm_name ON sellers (firm_name);
        CREATE INDEX idx_sellers_wb_id ON sellers (wb_id);
        
        -- Добавление комментариев для таблицы и полей
        COMMENT ON TABLE sellers IS 'Таблица с данными о продавцах Wildberries';
        COMMENT ON COLUMN sellers.id IS 'Уникальный идентификатор записи';
        COMMENT ON COLUMN sellers.firm_name IS 'Название фирмы-продавца';
        COMMENT ON COLUMN sellers.wb_id IS 'ID продавца на Wildberries';
        COMMENT ON COLUMN sellers.created_at IS 'Дата и время создания записи';
        COMMENT ON COLUMN sellers.updated_at IS 'Дата и время последнего обновления записи';
        
        RAISE NOTICE 'Таблица sellers успешно создана';
    ELSE
        RAISE NOTICE 'Таблица sellers уже существует';
    END IF;
END
$$;

-- Проверка наличия колонки wb_id
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'sellers' 
        AND column_name = 'wb_id'
    ) THEN
        -- Добавление колонки wb_id, если её нет
        ALTER TABLE sellers ADD COLUMN wb_id VARCHAR(50) DEFAULT NULL;
        CREATE INDEX idx_sellers_wb_id ON sellers (wb_id);
        RAISE NOTICE 'Колонка wb_id добавлена в таблицу sellers';
    ELSE
        RAISE NOTICE 'Колонка wb_id уже существует в таблице sellers';
    END IF;
END
$$;

-- Функция для обновления timestamp при обновлении записи
CREATE OR REPLACE FUNCTION update_modified_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Триггер для автоматического обновления timestamp
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'update_sellers_modtime'
    ) THEN
        CREATE TRIGGER update_sellers_modtime
        BEFORE UPDATE ON sellers
        FOR EACH ROW
        EXECUTE FUNCTION update_modified_column();
        
        RAISE NOTICE 'Триггер для обновления timestamp создан';
    ELSE
        RAISE NOTICE 'Триггер для обновления timestamp уже существует';
    END IF;
END
$$; 