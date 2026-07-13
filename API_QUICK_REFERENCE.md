# API Quick Reference Guide

Complete reference for all API endpoints with examples.

---

## 🔐 Authentication Endpoints

### 1. Register User (Create Account)
```http
POST /api/v1/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "name": "John Doe"
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "OTP sent to your email. Please verify within 15 minutes.",
  "data": {
    "email": "user@example.com"
  }
}
```

---

### 2. Verify Email OTP
```http
POST /api/v1/auth/verify-otp
Content-Type: application/json

{
  "email": "user@example.com",
  "otp": "123456"
}
```

**Response (201)**:
```json
{
  "success": true,
  "message": "Email verified successfully. Account created!",
  "data": {
    "user": {
      "id": 1,
      "email": "user@example.com",
      "name": "John Doe"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

---

### 3. Resend OTP
```http
POST /api/v1/auth/resend-otp
Content-Type: application/json

{
  "email": "user@example.com"
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "New OTP sent to your email"
}
```

---

### 4. User Login
```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": 1,
      "email": "user@example.com",
      "name": "John Doe",
      "role": "user"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

---

### 5. Forgot Password
```http
POST /api/v1/auth/forgot-password
Content-Type: application/json

{
  "email": "user@example.com"
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Password reset link sent to your email",
  "data": {
    "email": "user@example.com"
  }
}
```

---

### 6. Reset Password
```http
POST /api/v1/auth/reset-password
Content-Type: application/json

{
  "token": "reset-token-from-email-link",
  "password": "NewPassword123!"
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Password reset successfully. You can now login with new password."
}
```

---

## 👥 User Endpoints

### 1. Get All Users (with Pagination)
```http
GET /api/v1/users?page=1&limit=10
Authorization: Bearer <jwt-token>
```

**Response (200)**:
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "email": "user@example.com",
      "name": "John Doe",
      "role_id": 3,
      "created_at": "2026-07-13T10:30:00Z",
      "updated_at": "2026-07-13T10:30:00Z"
    }
  ],
  "pagination": {
    "total": 50,
    "pages": 5,
    "currentPage": 1,
    "limit": 10
  }
}
```

---

### 2. Get Single User
```http
GET /api/v1/users/:id
Authorization: Bearer <jwt-token>
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "email": "user@example.com",
    "name": "John Doe",
    "email_verified_at": "2026-07-13T10:30:00Z",
    "role": {
      "id": 3,
      "name": "user",
      "description": "Regular user"
    },
    "created_at": "2026-07-13T10:30:00Z"
  }
}
```

---

### 3. Create User (Admin Only)
```http
POST /api/v1/users
Authorization: Bearer <admin-jwt-token>
Content-Type: application/json

{
  "email": "newuser@example.com",
  "password": "TempPass123!",
  "name": "New User",
  "role_id": 3
}
```

**Response (201)**:
```json
{
  "success": true,
  "message": "User created successfully",
  "data": {
    "id": 2,
    "email": "newuser@example.com",
    "name": "New User",
    "role_id": 3
  }
}
```

---

### 4. Update User
```http
PUT /api/v1/users/:id
Authorization: Bearer <jwt-token>
Content-Type: application/json

{
  "email": "updated@example.com",
  "name": "Updated Name",
  "role_id": 2
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "User updated successfully",
  "data": {
    "id": 1,
    "email": "updated@example.com",
    "name": "Updated Name",
    "role_id": 2
  }
}
```

---

### 5. Delete User (Admin Only)
```http
DELETE /api/v1/users/:id
Authorization: Bearer <admin-jwt-token>
```

**Response (200)**:
```json
{
  "success": true,
  "message": "User deleted successfully"
}
```

---

### 6. Assign Role to User (Admin Only)
```http
POST /api/v1/users/:id/assign-role
Authorization: Bearer <admin-jwt-token>
Content-Type: application/json

{
  "role_id": 2
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Role assigned successfully",
  "data": {
    "id": 1,
    "email": "user@example.com",
    "role_id": 2,
    "role": {
      "id": 2,
      "name": "moderator"
    }
  }
}
```

---

### 7. Change Password
```http
POST /api/v1/users/change-password
Authorization: Bearer <jwt-token>
Content-Type: application/json

{
  "currentPassword": "OldPass123!",
  "newPassword": "NewPass123!",
  "confirmPassword": "NewPass123!"
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Password changed successfully"
}
```

---

## 🔑 Role Endpoints

### 1. Get All Roles
```http
GET /api/v1/roles?page=1&limit=10
Authorization: Bearer <jwt-token>
```

**Response (200)**:
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "admin",
      "description": "Administrator with full access",
      "permissions": [
        {
          "id": 1,
          "name": "users:create",
          "resource": "users",
          "action": "create"
        }
      ],
      "created_at": "2026-07-13T10:30:00Z"
    }
  ],
  "pagination": {
    "total": 4,
    "pages": 1,
    "currentPage": 1,
    "limit": 10
  }
}
```

---

### 2. Get Single Role
```http
GET /api/v1/roles/:id
Authorization: Bearer <jwt-token>
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "admin",
    "description": "Administrator with full access",
    "permissions": [
      {
        "id": 1,
        "name": "users:create",
        "resource": "users",
        "action": "create",
        "description": "Create new user"
      }
    ]
  }
}
```

---

### 3. Create Role (Admin Only)
```http
POST /api/v1/roles
Authorization: Bearer <admin-jwt-token>
Content-Type: application/json

{
  "name": "editor",
  "description": "Content editor role"
}
```

**Response (201)**:
```json
{
  "success": true,
  "message": "Role created successfully",
  "data": {
    "id": 5,
    "name": "editor",
    "description": "Content editor role"
  }
}
```

---

### 4. Update Role (Admin Only)
```http
PUT /api/v1/roles/:id
Authorization: Bearer <admin-jwt-token>
Content-Type: application/json

{
  "name": "editor",
  "description": "Updated editor role"
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Role updated successfully",
  "data": {
    "id": 5,
    "name": "editor",
    "description": "Updated editor role"
  }
}
```

---

### 5. Delete Role (Admin Only)
```http
DELETE /api/v1/roles/:id
Authorization: Bearer <admin-jwt-token>
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Role deleted successfully"
}
```

---

### 6. Assign Permission to Role (Admin Only)
```http
POST /api/v1/roles/:roleId/assign-permission
Authorization: Bearer <admin-jwt-token>
Content-Type: application/json

{
  "permissionId": 5
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Permission assigned to role successfully"
}
```

---

### 7. Remove Permission from Role (Admin Only)
```http
POST /api/v1/roles/:roleId/remove-permission
Authorization: Bearer <admin-jwt-token>
Content-Type: application/json

{
  "permissionId": 5
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Permission removed from role successfully"
}
```

---

## 📋 Permission Endpoints

### 1. Get All Permissions
```http
GET /api/v1/permissions?page=1&limit=10
Authorization: Bearer <jwt-token>
```

**Response (200)**:
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "users:create",
      "resource": "users",
      "action": "create",
      "description": "Create new user",
      "created_at": "2026-07-13T10:30:00Z"
    }
  ],
  "pagination": {
    "total": 20,
    "pages": 2,
    "currentPage": 1,
    "limit": 10
  }
}
```

---

### 2. Get Single Permission
```http
GET /api/v1/permissions/:id
Authorization: Bearer <jwt-token>
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "users:create",
    "resource": "users",
    "action": "create",
    "description": "Create new user",
    "roles": [
      {
        "id": 1,
        "name": "admin"
      }
    ]
  }
}
```

---

### 3. Create Permission (Admin Only)
```http
POST /api/v1/permissions
Authorization: Bearer <admin-jwt-token>
Content-Type: application/json

{
  "name": "reports:generate",
  "resource": "reports",
  "action": "generate",
  "description": "Generate reports"
}
```

**Response (201)**:
```json
{
  "success": true,
  "message": "Permission created successfully",
  "data": {
    "id": 21,
    "name": "reports:generate",
    "resource": "reports",
    "action": "generate",
    "description": "Generate reports"
  }
}
```

---

### 4. Update Permission (Admin Only)
```http
PUT /api/v1/permissions/:id
Authorization: Bearer <admin-jwt-token>
Content-Type: application/json

{
  "name": "reports:generate",
  "resource": "reports",
  "action": "generate",
  "description": "Generate and export reports"
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Permission updated successfully",
  "data": {
    "id": 21,
    "name": "reports:generate",
    "resource": "reports",
    "action": "generate",
    "description": "Generate and export reports"
  }
}
```

---

### 5. Delete Permission (Admin Only)
```http
DELETE /api/v1/permissions/:id
Authorization: Bearer <admin-jwt-token>
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Permission deleted successfully"
}
```

---

### 6. Get Permissions by Resource
```http
GET /api/v1/permissions/resource/users
Authorization: Bearer <jwt-token>
```

**Response (200)**:
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "users:create",
      "resource": "users",
      "action": "create"
    },
    {
      "id": 2,
      "name": "users:read",
      "resource": "users",
      "action": "read"
    }
  ]
}
```

---

### 7. Get All Resources
```http
GET /api/v1/permissions/resources
Authorization: Bearer <jwt-token>
```

**Response (200)**:
```json
{
  "success": true,
  "data": [
    "users",
    "roles",
    "permissions",
    "posts"
  ]
}
```

---

## 🧪 Testing with cURL

### Login and get token
```bash
TOKEN=$(curl -s -X POST http://localhost/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "admin123"
  }' | jq -r '.data.token')

echo $TOKEN
```

### Use token in requests
```bash
curl -X GET http://localhost/api/v1/users \
  -H "Authorization: Bearer $TOKEN"
```

### Create user
```bash
curl -X POST http://localhost/api/v1/users \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "newuser@example.com",
    "password": "pass123",
    "name": "New User",
    "role_id": 3
  }'
```

---

## 📝 Error Responses

### 400 - Bad Request
```json
{
  "success": false,
  "error": "Email and password are required"
}
```

### 401 - Unauthorized
```json
{
  "success": false,
  "error": "Invalid credentials"
}
```

### 403 - Forbidden
```json
{
  "success": false,
  "error": "Insufficient permissions"
}
```

### 404 - Not Found
```json
{
  "success": false,
  "error": "User not found"
}
```

### 409 - Conflict
```json
{
  "success": false,
  "error": "Email already registered"
}
```

### 500 - Server Error
```json
{
  "success": false,
  "error": "Internal server error"
}
```

---

## 🔐 Default Roles & Permissions

### Roles
- **admin**: Full access to all resources
- **moderator**: Manage posts, read users & roles
- **user**: Create/read/update own resources
- **guest**: Read-only access

### Permissions (20 total)
```
Users: create, read, update, delete, manage
Posts: create, read, update, delete, manage
Roles: create, read, update, delete, manage
Permissions: create, read, update, delete, manage
```

---

## 💡 Tips

1. **Always use HTTPS** in production (SSL/TLS)
2. **Store tokens securely** (HTTPOnly cookies or secure storage)
3. **Refresh tokens** before expiry
4. **Use pagination** for large datasets
5. **Implement request timeouts** (30s recommended)
6. **Log all API calls** for debugging
7. **Rate limit** to prevent abuse
8. **Validate input** on client side first
9. **Monitor error rates** and response times
10. **Keep API documentation updated**

---

**Last Updated**: 2026-07-13  
**API Version**: 1.0.0
