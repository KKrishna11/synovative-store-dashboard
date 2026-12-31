/**
 * auth.js - session guard and the permission table.
 *
 * The permission table below mirrors the brief. It only decides what the
 * interface lets you attempt. The README explains why the real check has to
 * happen on the server as well.
 */

import { session, me, logout } from './api.js';

export const ROLE_PERMISSIONS = {
  user: { viewProducts: true, createProduct: false, editProduct: false, deleteProduct: false, viewUsers: false },
  moderator: { viewProducts: true, createProduct: true, editProduct: true, deleteProduct: false, viewUsers: false },
  admin: { viewProducts: true, createProduct: true, editProduct: true, deleteProduct: true, viewUsers: true }
};

export function can(user, action) {
  const role = (user && user.role) || 'user';
  const permissions = ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.user;
  return Boolean(permissions[action]);
}

/**
 * Called at the top of the dashboard. Sends anyone without a token back to the
 * login page, then refreshes the profile from /auth/me so the role on screen is
 * always the one the API reports, not a stale cached value.
 */
export async function requireSession() {
  if (!session.isAuthenticated) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    location.replace(`index.html?next=${next}`);
    return null;
  }
  try {
    const profile = await me();
    return profile;
  } catch (error) {
    // api.js already redirected if the refresh failed; this covers other errors.
    if (error && error.status === 401) return null;
    throw error;
  }
}

export function signOut() {
  logout();
  location.replace('index.html?signedout=1');
}

export const ROLE_HOME = {
  user: 'You can browse, search and filter products.',
  moderator: 'You can add and edit products.',
  admin: 'You can add, edit and delete products, and view the user list.'
};
