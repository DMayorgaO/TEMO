import database from '../backend/dist/config/database.config.js';

// Auxiliary SQL checks use the same TLS policy as the API. No fallback to DATABASE_URL.
export function verifiedTestDatabase(url, env=process.env) {
  const values={
    DATABASE_URL:url, APP_ENV:'production', DATABASE_SSL:'true',
    DATABASE_SSL_CA_PATH:env.DATABASE_SSL_CA_PATH,
    DATABASE_SSL_CA_BASE64:env.DATABASE_SSL_CA_BASE64,
  };
  return database.buildDatabaseOptions({get:(key,fallback)=>values[key]??fallback});
}
