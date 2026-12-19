import './env.js';
import fs from 'node:fs';
import path from 'node:path';
import { Sequelize } from 'sequelize';
import { getProjectRoot } from '../utils/paths.js';
import { createLibsqlDialectModule } from './libsql.js';

export interface DatabaseEnvConfig {
  dialect: string;
  storage?: string;
}

export const defaultDatabaseConfig: Record<string, DatabaseEnvConfig> = {
  development: { dialect: 'sqlite', storage: './database.sqlite3' },
  test: { dialect: 'sqlite', storage: ':memory:' },
  production: { dialect: 'sqlite', storage: './database.sqlite3' },
};

export function loadDatabaseConfig(configPath: string): Record<string, DatabaseEnvConfig> {
  if (!fs.existsSync(configPath)) {
    return defaultDatabaseConfig;
  }

  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, DatabaseEnvConfig>;
  } catch {
    console.warn(`Could not parse ${configPath}; falling back to built-in database defaults.`);
    return defaultDatabaseConfig;
  }
}

export interface CreateSequelizeOptions {
  env?: NodeJS.ProcessEnv;
  configPath?: string;
  projectRoot?: string;
}

export function createSequelize(options: CreateSequelizeOptions = {}): Sequelize {
  const env = options.env ?? process.env;
  const projectRoot = options.projectRoot ?? getProjectRoot();
  const configPath =
    options.configPath ?? path.join(projectRoot, 'config', 'config.json');
  const pool = {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000,
  };
  const logging = env.DB_LOGGING === 'true' ? console.log : false;

  if (env.TURSO_DATABASE_URL) {
    const dialectModule = createLibsqlDialectModule({
      url: env.TURSO_DATABASE_URL,
      authToken: env.TURSO_AUTH_TOKEN,
    });

    return new Sequelize({
      dialect: 'sqlite',
      storage: env.TURSO_DATABASE_URL,
      logging,
      pool,
      dialectModule,
      dialectOptions: {
        mode: dialectModule.OPEN_READWRITE,
      },
    });
  }

  if (env.POSTGRES_URL) {
    return new Sequelize(env.POSTGRES_URL, {
      dialect: 'postgres',
      logging,
      pool,
      dialectOptions:
        env.PGSSL === 'true'
          ? { ssl: { require: true, rejectUnauthorized: false } }
          : undefined,
    });
  }

  const environment = env.NODE_ENV || 'development';
  const envConfig =
    loadDatabaseConfig(configPath)[environment] ?? defaultDatabaseConfig.development;
  const storage =
    envConfig.storage && envConfig.storage !== ':memory:'
      ? path.resolve(projectRoot, envConfig.storage)
      : envConfig.storage;

  return new Sequelize({
    dialect: 'sqlite',
    storage,
    logging,
    pool,
  });
}

const sequelize = createSequelize();

export default sequelize;
