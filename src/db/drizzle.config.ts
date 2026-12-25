import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const sqlHost = process.env.SQL_HOST;
const sqlDbName = process.env.SQL_DB_NAME;
const user = process.env.SQL_ADMIN_USER;
const password = process.env.SQL_ADMIN_PASSWORD;

if (!sqlHost) {
  throw new Error('SQL_HOST must be set in environment variables.');
}
if (!sqlDbName) {
  throw new Error('SQL_DB_NAME must be set in environment variables.');
}
if (!user) {
  throw new Error('SQL_ADMIN_USER must be set in environment variables.');
}
if (!password) {
  throw new Error('SQL_ADMIN_PASSWORD must be set in environment variables.');
}

const rawPort = process.env.SQL_PORT?.trim();
const sqlPort = rawPort && /^\d+$/.test(rawPort) ? Number(rawPort) : undefined;
const rawSsl = process.env.SQL_SSL?.trim().toLowerCase();
const sqlSsl =
  rawSsl === 'no-verify'
    ? { rejectUnauthorized: false }
    : rawSsl === 'true' || rawSsl === 'require'
    ? { rejectUnauthorized: true }
    : false;

console.log(`Using user: ${user} to connect to database.`);

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: {
    host: sqlHost,
    ...(sqlPort ? { port: sqlPort } : {}),
    user,
    password,
    database: sqlDbName,
    ssl: sqlSsl,
  },
  verbose: true,
});
