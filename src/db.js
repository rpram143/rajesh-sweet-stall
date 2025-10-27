import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const baseConfig = {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  connectionLimit: 10
};

export const poolSweets = mysql.createPool({
  ...baseConfig,
  database: process.env.SWEETS_DB
});

export const poolAuth = mysql.createPool({
  ...baseConfig,
  database: process.env.AUTH_DB
});

// Simple ping on startup
export async function pingPools() {
  await poolSweets.query('SELECT 1');
  await poolAuth.query('SELECT 1');
}