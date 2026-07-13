import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import winston from 'winston';
import redisService from '../utils/redis';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()],
});

declare global {
  namespace Express {
    interface Request {
      user?: any;
      permissions?: string[];
    }
  }
}

/**
 * Load user permissions from Redis or database
 */
export const loadUserPermissions = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        error: 'User not authenticated',
      });
      return;
    }

    // Try to get permissions from Redis
    const cachedPermissions = await redisService.get(`user:${userId}:permissions`);

    if (cachedPermissions) {
      req.permissions = JSON.parse(cachedPermissions);
      logger.debug(`Permissions loaded from cache for user ${userId}`);
      next();
      return;
    }

    // TODO: Fetch from database if not in cache
    // For now, set empty array
    req.permissions = [];
    next();
  } catch (error) {
    logger.error('Error loading user permissions:', error);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: 'Failed to load permissions',
    });
  }
};

/**
 * Check if user has required permission(s)
 */
export const authorize = (requiredPermissions: string | string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const permissions = Array.isArray(requiredPermissions)
      ? requiredPermissions
      : [requiredPermissions];

    const userPermissions = req.permissions || [];

    const hasPermission = permissions.some((permission) =>
      userPermissions.includes(permission)
    );

    if (!hasPermission) {
      logger.warn(
        `Access denied for user ${req.user?.id}. Required: ${permissions.join(', ')}`
      );
      res.status(StatusCodes.FORBIDDEN).json({
        success: false,
        error: 'Insufficient permissions',
      });
      return;
    }

    logger.debug(`Permission granted for user ${req.user?.id}`);
    next();
  };
};

/**
 * Check if user has specific role
 */
export const checkRole = (allowedRoles: string | string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    const userRole = req.user?.role?.name;

    if (!userRole || !roles.includes(userRole)) {
      logger.warn(
        `Role access denied for user ${req.user?.id}. Required: ${roles.join(', ')}`
      );
      res.status(StatusCodes.FORBIDDEN).json({
        success: false,
        error: 'Insufficient role',
      });
      return;
    }

    logger.debug(`Role check passed for user ${req.user?.id}`);
    next();
  };
};

/**
 * Check if user is owner or admin
 */
export const isOwnerOrAdmin = (resourceUserId: any) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const userId = req.user?.id;
    const isAdmin = req.user?.role?.name === 'admin';

    if (!isAdmin && userId !== parseInt(resourceUserId)) {
      logger.warn(
        `Owner check failed for user ${userId}. Resource owner: ${resourceUserId}`
      );
      res.status(StatusCodes.FORBIDDEN).json({
        success: false,
        error: 'Permission denied',
      });
      return;
    }

    logger.debug(`Owner check passed for user ${userId}`);
    next();
  };
};

/**
 * Cache user permissions in Redis
 */
export const cacheUserPermissions = async (
  userId: string,
  permissions: string[],
  expirySeconds: number = 3600
): Promise<void> => {
  try {
    await redisService.setJson(
      `user:${userId}:permissions`,
      permissions,
      expirySeconds
    );
    logger.debug(`Permissions cached for user ${userId}`);
  } catch (error) {
    logger.error(`Error caching permissions for user ${userId}:`, error);
  }
};

/**
 * Clear cached permissions
 */
export const clearUserPermissionCache = async (userId: string): Promise<void> => {
  try {
    await redisService.delete(`user:${userId}:permissions`);
    logger.info(`Permissions cache cleared for user ${userId}`);
  } catch (error) {
    logger.error(`Error clearing cache for user ${userId}:`, error);
  }
};

export default {
  loadUserPermissions,
  authorize,
  checkRole,
  isOwnerOrAdmin,
  cacheUserPermissions,
  clearUserPermissionCache,
};
