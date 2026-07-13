import { Router } from 'express';
import PermissionController from '../controllers/permissionController';
import { loadUserPermissions, authorize, checkRole } from '../middlewares/rbac';

const router = Router();

/**
 * @route GET /api/v1/permissions
 * @desc Get all permissions with pagination
 * @access Authenticated
 */
router.get('/', loadUserPermissions, authorize('permissions:read'), PermissionController.index);

/**
 * @route GET /api/v1/permissions/:id
 * @desc Get single permission by ID
 * @access Authenticated
 */
router.get('/:id', loadUserPermissions, authorize('permissions:read'), PermissionController.show);

/**
 * @route POST /api/v1/permissions
 * @desc Create new permission
 * @access Admin
 */
router.post('/', loadUserPermissions, authorize('permissions:create'), PermissionController.store);

/**
 * @route PUT /api/v1/permissions/:id
 * @desc Update permission
 * @access Admin
 */
router.put('/:id', loadUserPermissions, authorize('permissions:update'), PermissionController.update);

/**
 * @route DELETE /api/v1/permissions/:id
 * @desc Delete permission
 * @access Admin
 */
router.delete('/:id', loadUserPermissions, authorize('permissions:delete'), PermissionController.destroy);

/**
 * @route GET /api/v1/permissions/resource/:resource
 * @desc Get permissions by resource
 * @access Authenticated
 */
router.get('/resource/:resource', loadUserPermissions, authorize('permissions:read'), PermissionController.getByResource);

/**
 * @route GET /api/v1/permissions/resources
 * @desc Get all resources
 * @access Authenticated
 */
router.get('/resources', loadUserPermissions, authorize('permissions:read'), PermissionController.getResources);

export default router;
