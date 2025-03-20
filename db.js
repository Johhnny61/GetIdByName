/**
 * Модуль для подключения к базе данных PostgreSQL
 * 
 * Этот модуль предоставляет функционал для подключения к базе данных PostgreSQL
 * и экспортирует подключение для использования в других модулях.
 */
import pg from "pg";
import dotenv from 'dotenv';
dotenv.config();

const db = new pg.Client({
	user: process.env.PG_USER,
	host: process.env.PG_HOST,
	database: process.env.PG_DATABASE,
	password: process.env.PG_PASSWORD,
	port: process.env.PG_PORT,
});

// Connect to db
db.connect(async (err) => {
	if (err) {
		console.error('Connection error:', err);
	} else {
		console.log('Connected to DB:', process.env.PG_DATABASE);
	}
});

export default db;