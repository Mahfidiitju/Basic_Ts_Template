import Redis from 'ioredis';
import winston from 'winston';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()],
});

class RedisService {
  private client: Redis;

  constructor() {
    this.client = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      db: parseInt(process.env.REDIS_DB || '0'),
      retryStrategy: (times) => Math.min(times * 50, 2000),
    });

    this.client.on('connect', () => logger.info('Redis connected'));
    this.client.on('error', (err) => logger.error('Redis error:', err));
  }

  // String Operations
  async set(key: string, value: string, expirySeconds?: number): Promise<void> {
    try {
      if (expirySeconds) {
        await this.client.setex(key, expirySeconds, value);
      } else {
        await this.client.set(key, value);
      }
      logger.debug(`Redis SET: ${key}`);
    } catch (error) {
      logger.error(`Redis SET error: ${key}`, error);
      throw error;
    }
  }

  async get(key: string): Promise<string | null> {
    try {
      const value = await this.client.get(key);
      logger.debug(`Redis GET: ${key}`);
      return value;
    } catch (error) {
      logger.error(`Redis GET error: ${key}`, error);
      throw error;
    }
  }

  async setJson(key: string, value: any, expirySeconds?: number): Promise<void> {
    await this.set(key, JSON.stringify(value), expirySeconds);
  }

  async getJson<T>(key: string): Promise<T | null> {
    const value = await this.get(key);
    if (!value) return null;
    return JSON.parse(value) as T;
  }

  // Hash Operations
  async hset(key: string, field: string, value: string): Promise<number> {
    try {
      const result = await this.client.hset(key, field, value);
      logger.debug(`Redis HSET: ${key}:${field}`);
      return result;
    } catch (error) {
      logger.error(`Redis HSET error: ${key}:${field}`, error);
      throw error;
    }
  }

  async hmset(key: string, fieldValues: Record<string, string>): Promise<void> {
    try {
      const args: any[] = [key];
      Object.entries(fieldValues).forEach(([field, value]) => {
        args.push(field, value);
      });
      await this.client.hmset(...args);
      logger.debug(`Redis HMSET: ${key}`);
    } catch (error) {
      logger.error(`Redis HMSET error: ${key}`, error);
      throw error;
    }
  }

  async hget(key: string, field: string): Promise<string | null> {
    try {
      const value = await this.client.hget(key, field);
      return value;
    } catch (error) {
      logger.error(`Redis HGET error: ${key}:${field}`, error);
      throw error;
    }
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    try {
      const result = await this.client.hgetall(key);
      return result;
    } catch (error) {
      logger.error(`Redis HGETALL error: ${key}`, error);
      throw error;
    }
  }

  // Key Operations
  async delete(key: string): Promise<number> {
    try {
      const result = await this.client.del(key);
      logger.debug(`Redis DELETE: ${key}`);
      return result;
    } catch (error) {
      logger.error(`Redis DELETE error: ${key}`, error);
      throw error;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      logger.error(`Redis EXISTS error: ${key}`, error);
      throw error;
    }
  }

  async expire(key: string, seconds: number): Promise<number> {
    try {
      return await this.client.expire(key, seconds);
    } catch (error) {
      logger.error(`Redis EXPIRE error: ${key}`, error);
      throw error;
    }
  }

  async ttl(key: string): Promise<number> {
    try {
      return await this.client.ttl(key);
    } catch (error) {
      logger.error(`Redis TTL error: ${key}`, error);
      throw error;
    }
  }

  // Counter Operations
  async incr(key: string): Promise<number> {
    try {
      return await this.client.incr(key);
    } catch (error) {
      logger.error(`Redis INCR error: ${key}`, error);
      throw error;
    }
  }

  async incrby(key: string, amount: number): Promise<number> {
    try {
      return await this.client.incrby(key, amount);
    } catch (error) {
      logger.error(`Redis INCRBY error: ${key}`, error);
      throw error;
    }
  }

  async decr(key: string): Promise<number> {
    try {
      return await this.client.decr(key);
    } catch (error) {
      logger.error(`Redis DECR error: ${key}`, error);
      throw error;
    }
  }

  // Connection
  async ping(): Promise<boolean> {
    try {
      await this.client.ping();
      return true;
    } catch (error) {
      logger.error('Redis ping failed:', error);
      return false;
    }
  }

  async disconnect(): Promise<void> {
    await this.client.quit();
  }

  getClient(): Redis {
    return this.client;
  }
}

export const redisService = new RedisService();
export default redisService;
