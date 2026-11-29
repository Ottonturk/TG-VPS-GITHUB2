import pg from 'pg';
import { config } from '../config/env.js';

const { Pool } = pg;

export const pool = config.databaseUrl
  ? new Pool({ connectionString: config.databaseUrl })
  : null;

export async function initDb() {
  if (!pool) {
    console.log('DATABASE_URL not set. Running without PostgreSQL.');
    return false;
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS partner_clicks (
      id SERIAL PRIMARY KEY,
      provider VARCHAR(32) NOT NULL,
      telegram_id BIGINT,
      telegram_username TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pilgrim_requests (
      id SERIAL PRIMARY KEY,
      telegram_id BIGINT,
      telegram_username TEXT,
      trip_type VARCHAR(16) NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      date_depart TEXT NOT NULL,
      date_return TEXT,
      passengers INT NOT NULL DEFAULT 1,
      status VARCHAR(32) NOT NULL DEFAULT 'demo_saved',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  console.log('PostgreSQL tables verified/initialized');
  return true;
}
