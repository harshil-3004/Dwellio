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

const env = {
  PORT: parseInt(process.env.PORT, 10) || 5000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dwellio',
  JWT_SECRET: process.env.JWT_SECRET || 'fallback-dev-secret',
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

// Validate critical env vars in production
if (env.isProd) {
  const required = ['MONGODB_URI', 'JWT_SECRET'];
  for (const key of required) {
    if (!process.env[key]) {
      throw new Error(`Missing required environment variable: ${key}`);
    }
  }
  if (
    process.env.JWT_SECRET?.includes('dev') ||
    process.env.JWT_SECRET?.includes('fallback') ||
    process.env.JWT_SECRET?.includes('change-this') ||
    process.env.JWT_SECRET.length < 16
  ) {
    throw new Error('JWT_SECRET must be a strong secret (at least 16 chars) and not contain placeholder values in production');
  }
}

export default env;
