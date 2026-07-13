// This file contains all the basic configuration logic for the app server to work
import dotenv from 'dotenv';

type ServerConfig = {
    PORT: number,
    REDIS_PORT?: number,
    REDIS_HOST?: string,
    ROOM_CRON: string,
    JWT_EXPIRY: number,
    ADMIN_ACCESS_TOKEN_SECRET:string,
    USER_ACCESS_TOKEN_SECRET:string,
}   

type DBConfig = {
    DB_HOST: string,
    DB_USER: string,
    DB_PASSWORD: string,
    DB_NAME: string,
    
}

function loadEnv() {
    dotenv.config();
    console.log(`Environment variables loaded`);
}

loadEnv();

export const serverConfig: ServerConfig = {
    PORT: Number(process.env.PORT) || 3001,
    REDIS_PORT: process.env.REDIS_PORT ? Number(process.env.REDIS_PORT) : 6379,
    REDIS_HOST: process.env.REDIS_HOST || 'localhost',
    ROOM_CRON: process.env.ROOM_CRON || '0 2 * * *',
    JWT_EXPIRY: Number(process.env.JWT_EXPIRY) || 86400,
    ADMIN_ACCESS_TOKEN_SECRET:process.env.ADMIN_ACCESS_TOKEN_SECRET || 'shdljidlewijwureh433443',
    USER_ACCESS_TOKEN_SECRET:process.env.USER_ACCESS_TOKEN_SECRET || 'dsfdgreds343434fd34',
};

export const dbConfig: DBConfig = {
    DB_HOST: process.env.DB_HOST || 'localhost',
    DB_USER: process.env.DB_USER || 'root',
    DB_PASSWORD: process.env.DB_PASSWORD || 'root',
    DB_NAME: process.env.DB_NAME || 'test_db',
};