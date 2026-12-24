export const staffPermissions = Object.freeze([
  'view_inventory', 'manage_inventory', 'manage_categories', 'export_data'
]);

export function validStaffPermissions(grants) {
  return Array.isArray(grants) && new Set(grants).size === grants.length &&
    grants.every(grant => staffPermissions.includes(grant));
}

