import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import winston from 'winston';
import { Permission } from '../db/models/permission';
import { Role } from '../db/models/role';
import { User } from '../db/models/user';
import { clearUserPermissionCache } from '../middlewares/rbac';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()],
});

export class PermissionController {
  /**
   * Get all permissions with pagination
   */
  static async index(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const offset = (page - 1) * limit;

      const { count, rows } = await Permission.findAndCountAll({
        limit,
        offset,
        order: [['resource', 'ASC'], ['action', 'ASC']],
      });

      res.status(StatusCodes.OK).json({
        success: true,
        data: rows,
        pagination: {
          total: count,
          pages: Math.ceil(count / limit),
          currentPage: page,
          limit,
        },
      });
    } catch (error) {
      logger.error('Get permissions error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to fetch permissions',
      });
    }
  }

  /**
   * Get single permission by ID
   */
  static async show(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const permission = await Permission.findByPk(id, {
        include: [
          {
            model: Role,
            as: 'roles',
            attributes: ['id', 'name'],
            through: { attributes: [] },
          },
        ],
      });

      if (!permission) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'Permission not found',
        });
        return;
      }

      res.status(StatusCodes.OK).json({
        success: true,
        data: permission,
      });
    } catch (error) {
      logger.error('Get permission error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to fetch permission',
      });
    }
  }

  /**
   * Create new permission
   */
  static async store(req: Request, res: Response): Promise<void> {
    try {
      const { name, resource, action, description } = req.body;

      if (!name || !resource || !action) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Name, resource, and action are required',
        });
        return;
      }

      const existingPermission = await Permission.findOne({ where: { name } });
      if (existingPermission) {
        res.status(StatusCodes.CONFLICT).json({
          success: false,
          error: 'Permission already exists',
        });
        return;
      }

      const permission = await Permission.create({
        name,
        resource,
        action,
        description: description || '',
      });

      logger.info(`Permission created: ${name}`);

      res.status(StatusCodes.CREATED).json({
        success: true,
        message: 'Permission created successfully',
        data: permission,
      });
    } catch (error) {
      logger.error('Create permission error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to create permission',
      });
    }
  }

  /**
   * Update permission
   */
  static async update(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { name, resource, action, description } = req.body;

      const permission = await Permission.findByPk(id);
      if (!permission) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'Permission not found',
        });
        return;
      }

      if (name && name !== permission.name) {
        const existingPermission = await Permission.findOne({ where: { name } });
        if (existingPermission) {
          res.status(StatusCodes.CONFLICT).json({
            success: false,
            error: 'Permission name already in use',
          });
          return;
        }
      }

      await permission.update({
        name: name || permission.name,
        resource: resource || permission.resource,
        action: action || permission.action,
        description: description !== undefined ? description : permission.description,
      });

      // Find all roles with this permission and clear user cache
      const roles = await Role.findAll({
        include: [
          {
            model: Permission,
            as: 'permissions',
            where: { id },
            through: { attributes: [] },
          },
        ],
      });

      for (const role of roles) {
        const users = await User.findAll({ where: { role_id: role.id } });
        for (const user of users) {
          await clearUserPermissionCache(user.id.toString());
        }
      }

      logger.info(`Permission updated: ${id}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Permission updated successfully',
        data: permission,
      });
    } catch (error) {
      logger.error('Update permission error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to update permission',
      });
    }
  }

  /**
   * Delete permission
   */
  static async destroy(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const permission = await Permission.findByPk(id);
      if (!permission) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'Permission not found',
        });
        return;
      }

      // Find all roles with this permission
      const roles = await Role.findAll({
        include: [
          {
            model: Permission,
            as: 'permissions',
            where: { id },
            through: { attributes: [] },
          },
        ],
      });

      if (roles.length > 0) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: `Cannot delete permission. It is assigned to ${roles.length} role(s).`,
        });
        return;
      }

      await permission.destroy();

      logger.info(`Permission deleted: ${id}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Permission deleted successfully',
      });
    } catch (error) {
      logger.error('Delete permission error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to delete permission',
      });
    }
  }

  /**
   * Get permissions by resource
   */
  static async getByResource(req: Request, res: Response): Promise<void> {
    try {
      const { resource } = req.params;

      const permissions = await Permission.findAll({
        where: { resource },
        order: [['action', 'ASC']],
      });

      res.status(StatusCodes.OK).json({
        success: true,
        data: permissions,
      });
    } catch (error) {
      logger.error('Get permissions by resource error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to fetch permissions',
      });
    }
  }

  /**
   * Get all resources
   */
  static async getResources(req: Request, res: Response): Promise<void> {
    try {
      const permissions = await Permission.findAll({
        attributes: ['resource'],
        group: ['resource'],
        raw: true,
        order: [['resource', 'ASC']],
      });

      const resources = permissions.map((p) => p.resource);

      res.status(StatusCodes.OK).json({
        success: true,
        data: resources,
      });
    } catch (error) {
      logger.error('Get resources error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to fetch resources',
      });
    }
  }
}

export default PermissionController;
