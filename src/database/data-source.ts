import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import * as dotenv from 'dotenv';

dotenv.config();

const isTsEnv = __filename.endsWith('.ts');
const databaseUrl = process.env.DATABASE_URL;

// 1. On extrait les options dans une constante exportable
export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  url: databaseUrl,
  // Si tu n'utilises pas DATABASE_URL, tu peux ajouter host, port, etc. ici
  ssl: {
    rejectUnauthorized: false,
  },
  // On garde ta logique de détection d'environnement
  entities: isTsEnv 
    ? ['src/entities/**/*.entity.ts'] 
    : ['dist/entities/**/*.entity.js'],
  migrations: isTsEnv 
    ? ['src/database/migrations/**/*.ts'] 
    : ['dist/database/migrations/**/*.js'],
  namingStrategy: new SnakeNamingStrategy(),
  synchronize: false,
  logging: process.env.TYPEORM_LOGGING === 'true',
  // On ajoute les optimisations de pool que tu avais dans le module
  extra: {
    max: 20,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  },
};

// 2. On crée et on exporte l'instance pour la CLI TypeORM
export const AppDataSource = new DataSource(dataSourceOptions);