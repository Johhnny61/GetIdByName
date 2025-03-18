#!/bin/bash

# Цвета для вывода
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}Настройка удаленного репозитория для проекта getIdByName...${NC}"

# Проверяем наличие удаленного репозитория
if git remote -v | grep -q origin; then
    echo -e "${GREEN}Удаленный репозиторий 'origin' уже настроен.${NC}"
else
    echo -e "${BLUE}Для выполнения push необходимо настроить удаленный репозиторий.${NC}"
    echo -e "${BLUE}Пожалуйста, введите URL вашего Git репозитория (например, https://github.com/username/getIdByName.git):${NC}"
    read repo_url
    
    if [ -z "$repo_url" ]; then
        echo -e "${RED}URL репозитория не указан. Push не будет выполнен.${NC}"
        exit 1
    else
        # Добавляем удаленный репозиторий
        git remote add origin "$repo_url"
        echo -e "${GREEN}Удаленный репозиторий 'origin' успешно добавлен.${NC}"
    fi
fi

# Пушим изменения в удаленный репозиторий
echo -e "${BLUE}Выполнение push в удаленный репозиторий...${NC}"
git push -u origin main

echo -e "${GREEN}Готово! Проект успешно загружен в Git репозиторий.${NC}"
echo -e "${BLUE}Технический документ и все исходные файлы успешно добавлены в репозиторий.${NC}" 