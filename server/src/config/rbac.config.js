/**
 * Scalable Role-Based Access Control (RBAC) Configuration
 * Supports standard roles (student, mentor, admin) plus custom role extensions
 * and per-user permission overrides without architectural changes.
 */

const ROLES = {
  STUDENT: "student",
  MENTOR: "mentor",
  ADMIN: "admin",
};

const ALL_PERMISSIONS = [
  "interview:create",
  "interview:read",
  "resume:analyze",
  "readiness:read",
  "recruiter:simulate",
  "arena:compete",
  "reports:read",
  "feedback:read",
  "mentor:review_students",
  "mentor:provide_feedback",
  "admin:manage_users",
  "admin:monitor_activity",
  "admin:manage_settings",
  "rbac:manage_roles",
];

const DEFAULT_ROLE_PERMISSIONS = {
  student: [
    "interview:create",
    "interview:read",
    "resume:analyze",
    "readiness:read",
    "recruiter:simulate",
    "arena:compete",
    "reports:read",
    "feedback:read",
  ],
  mentor: [
    "interview:create",
    "interview:read",
    "resume:analyze",
    "readiness:read",
    "recruiter:simulate",
    "arena:compete",
    "reports:read",
    "feedback:read",
    "mentor:review_students",
    "mentor:provide_feedback",
  ],
  admin: [...ALL_PERMISSIONS],
};

function resolvePermissions(role = "student", customPermissions = [], roleOverrides = null) {
  const normalizedRole = String(role || "student").toLowerCase();
  const baseMap = roleOverrides || DEFAULT_ROLE_PERMISSIONS;
  const rolePerms = Array.isArray(baseMap[normalizedRole])
    ? baseMap[normalizedRole]
    : DEFAULT_ROLE_PERMISSIONS.student;

  return Array.from(new Set([...rolePerms, ...(customPermissions || [])]));
}

function hasPermission(userPermissions = [], requiredPermission) {
  return Array.isArray(userPermissions) && userPermissions.includes(requiredPermission);
}

module.exports = {
  ROLES,
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  resolvePermissions,
  hasPermission,
};
