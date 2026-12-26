import dotenv from 'dotenv';
dotenv.config();

const clientUrls = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const isOriginAllowed = (origin) => {
  if (!origin) return true;

  const cleanOrigin = origin.replace(/\/+$/, '');

  if (clientUrls.some((allowed) => allowed === cleanOrigin)) {
    return true;
  }

  // In development, also permit local network IPs (e.g. mobile testing on LAN)
  if (process.env.NODE_ENV !== 'production') {
    try {
      const parsed = new URL(cleanOrigin);
      const host = parsed.hostname;
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host.startsWith('192.168.') ||
        host.startsWith('10.') ||
        host.startsWith('172.')
      ) {
        return true;
      }
    } catch {
      // ignore parse error
    }
  }

  return false;
};

const rawJwtSecret = process.env.JWT_SECRET?.trim();
if (!rawJwtSecret) {
  throw new Error('Missing required environment variable: JWT_SECRET');
}

const env = {
  PORT: parseInt(process.env.PORT, 10) || 5000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dwellio',
  JWT_SECRET: rawJwtSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CLIENT_URL: clientUrls[0] || 'http://localhost:5173',
  CLIENT_URLS: clientUrls,
  NODE_ENV: process.env.NODE_ENV || 'development',
  get isDev() {
    return this.NODE_ENV === 'development';
  },
  get isProd() {
    return this.NODE_ENV === 'production';
  },
};

// Additional validation in production
if (env.isProd) {
  if (!process.env.MONGODB_URI) {
    throw new Error('Missing required environment variable: MONGODB_URI');
  }
  if (
    rawJwtSecret.includes('dev') ||
    rawJwtSecret.includes('fallback') ||
    rawJwtSecret.includes('change-this') ||
    rawJwtSecret.length < 16
  ) {
    throw new Error('JWT_SECRET must be a strong secret (at least 16 chars) and not contain placeholder values in production');
  }
}

export default env;
