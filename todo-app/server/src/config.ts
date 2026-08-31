import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: Number(process.env.PORT ?? 3001),
  jwtSecret: process.env.JWT_SECRET ?? 'dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  databaseFile: path.resolve(
    __dirname,
    '..',
    process.env.DATABASE_FILE ?? 'data.db'
  ),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
};
