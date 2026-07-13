import { Router } from 'express';
import RoleController from '../controllers/roleController';
import { loadUserPermissions, authorize, checkRole } from '../middlewares/rbac';

const router = Router();

/**
 * @route GET /api/v1/roles
 * @desc Get all roles with pagination
 * @access Authenticated
 */
router.get('/', loadUserPermissions, authorize('roles:read'), RoleController.index);

/**
 * @route GET /api/v1/roles/:id
 * @desc Get single role by ID
 * @access Authenticated
 */
router.get('/:id', loadUserPermissions, authorize('roles:read'), RoleController.show);

/**
 * @route POST /api/v1/roles
 * @desc Create new role
 * @access Admin
 */
router.post('/', loadUserPermissions, authorize('roles:create'), RoleController.store);

/**
 * @route PUT /api/v1/roles/:id
 * @desc Update role
 * @access Admin
 */
router.put('/:id', loadUserPermissions, authorize('roles:update'), RoleController.update);

/**
 * @route DELETE /api/v1/roles/:id
 * @desc Delete role
 * @access Admin
 */
router.delete('/:id', loadUserPermissions, authorize('roles:delete'), RoleController.destroy);

/**
 * @route POST /api/v1/roles/:roleId/assign-permission
 * @desc Assign permission to role
 * @access Admin
 */
router.post(
  '/:roleId/assign-permission',
  loadUserPermissions,
  checkRole('admin'),
  RoleController.assignPermission
);

/**
 * @route POST /api/v1/roles/:roleId/remove-permission
 * @desc Remove permission from role
 * @access Admin
 */
router.post(
  '/:roleId/remove-permission',
  loadUserPermissions,
  checkRole('admin'),
  RoleController.removePermission
);

export default router;
