const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const envPath = path.join(rootDir, '.env');

if (process.env.NODE_ENV === 'production') {
  const missing = [];
  if (!process.env.DATABASE_URL) missing.push('DATABASE_URL');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    missing.push('JWT_SECRET (min 32 characters)');
  }
  if (missing.length > 0) {
    console.error(`[ensure-env] Missing required production environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
} else if (!fs.existsSync(envPath)) {
  console.warn('[ensure-env] No .env file found. Copy .env.example to .env and configure PostgreSQL DATABASE_URL and JWT_SECRET.');
} else {
  console.log('[ensure-env] Existing .env found.');
}
