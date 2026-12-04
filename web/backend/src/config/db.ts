import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on('connect', () => {
  console.log('🔗 Conectado a la base de datos PostgreSQL: tecbus_db');
});

pool.on('error', (err) => {
  console.error('❌ Error inesperado en el cliente de la base de datos', err);
  process.exit(-1);
});

export const query = (text: string, params?: any[]) => pool.query(text, params);
export default pool;
