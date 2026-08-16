// Centralised environment configuration. Loads .env via dotenv and exposes
// validated/typed values. All secrets are referenced via env vars only.
// override:true — .env wins over ambient shell vars (this container exports
// PORT=80; .env says 4000, and .env is the contract for local dev).
require('dotenv').config({ override: true });

const nodeEnv = process.env.NODE_ENV || 'development';

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (nodeEnv === 'production') {
    throw new Error('Missing required environment variable: JWT_SECRET');
  }
  console.warn('[config] JWT_SECRET not set — using an insecure development fallback. Set it in .env.');
  jwtSecret = 'dev-only-insecure-jwt-secret';
}

const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: parseInt(process.env.PORT || '4000', 10),
  databaseUrl: process.env.DATABASE_URL || 'file:./dev.db',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  defaultCommissionRate: parseFloat(process.env.DEFAULT_COMMISSION_RATE || '20'),
  // Flutterwave keys — placeholders until the owner registers the business
  // account. The payment milestone reads these; empty means payments off.
  flwPublicKey: process.env.FLW_PUBLIC_KEY || '',
  flwSecretKey: process.env.FLW_SECRET_KEY || '',
  flwWebhookSecret: process.env.FLW_WEBHOOK_SECRET || '',
  // Flutterwave API base (v3). Override only when testing against a proxy.
  flwApiBase: process.env.FLW_API_BASE || 'https://api.flutterwave.com/v3',
  // Base URL used to build the payment redirect_url / return page. In local
  // dev this is the Vite dev server; in production it must be the public site.
  flwRedirectBase: process.env.FLW_REDIRECT_BASE || 'http://localhost:5173',
  // Currency for the payment modal. USD for now (plan: localize later).
  flwCurrency: process.env.FLW_CURRENCY || 'USD',
};

module.exports = env;
