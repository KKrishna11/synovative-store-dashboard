/**
 * api.js - the one place every network call goes through.
 *
 * Responsibilities:
 *  - attach the access token as a Bearer header
 *  - on a 401, try POST /auth/refresh once with the refresh token, then replay
 *    the original request; if the refresh fails, clear the session and send the
 *    visitor back to the login page
 *  - normalise errors into ApiError so the UI can show a useful message
 *
 * DummyJSON notes:
 *  - login:   POST /auth/login  { username, password, expiresInMins }
 *  - refresh: POST /auth/refresh { refreshToken, expiresInMins }
 *  - profile: GET  /auth/me  (needs the Bearer token)
 *  - products/users reads work without a token, writes are simulated by the API
 */

const BASE_URL = 'https://dummyjson.com';
const TOKEN_KEY = 'tsd.accessToken';
const REFRESH_KEY = 'tsd.refreshToken';
const USER_KEY = 'tsd.user';

export class ApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export const session = {
  get token() {
    return localStorage.getItem(TOKEN_KEY);
  },
  get refreshToken() {
    return localStorage.getItem(REFRESH_KEY);
  },
  get user() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  },
  save({ accessToken, refreshToken, user }) {
    if (accessToken) localStorage.setItem(TOKEN_KEY, accessToken);
    if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  setUser(user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
  },
  get isAuthenticated() {
    return Boolean(this.token);
  }
};

let refreshInFlight = null;

/**
 * Exchange the stored refresh token for a new access token.
 * Concurrent callers share the same promise so we never fire two refreshes.
 */
async function refreshAccessToken() {
  const refreshToken = session.refreshToken;
  if (!refreshToken) throw new ApiError('Session expired, please sign in again.', 401);

  if (!refreshInFlight) {
    refreshInFlight = fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken, expiresInMins: 60 })
    })
      .then(async (response) => {
        if (!response.ok) throw new ApiError('Session expired, please sign in again.', response.status);
        const data = await response.json();
        session.save({ accessToken: data.accessToken, refreshToken: data.refreshToken });
        return data.accessToken;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }

  return refreshInFlight;
}

function buildUrl(path, query) {
  const url = new URL(`${BASE_URL}${path}`);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
    });
  }
  return url.toString();
}

/**
 * The single shared request function.
 * @param {string} path e.g. '/products'
 * @param {{method?: string, query?: object, body?: object, auth?: boolean, retryOnUnauthorized?: boolean}} options
 */
export async function request(path, options = {}) {
  const { method = 'GET', query, body, auth = true, retryOnUnauthorized = true } = options;

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && session.token) headers.Authorization = `Bearer ${session.token}`;

  let response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch (networkError) {
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0, networkError);
  }

  if (response.status === 401 && auth && retryOnUnauthorized) {
    try {
      await refreshAccessToken();
    } catch (refreshError) {
      session.clear();
      const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
      location.replace(`index.html?expired=1&next=${redirect}`);
      throw refreshError;
    }
    return request(path, { ...options, retryOnUnauthorized: false });
  }

  const text = await response.text();
  const payload = text ? safeJson(text) : null;

  if (!response.ok) {
    const message =
      (payload && (payload.message || payload.error)) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, payload);
  }

  return payload;
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/* ------------------------------ auth endpoints ----------------------------- */

export async function login(username, password) {
  const data = await request('/auth/login', {
    method: 'POST',
    body: { username, password, expiresInMins: 60 },
    auth: false,
    retryOnUnauthorized: false
  });
  session.save({
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    user: {
      id: data.id,
      username: data.username,
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      image: data.image
    }
  });
  return data;
}

export async function me() {
  const profile = await request('/auth/me', { auth: true });
  session.setUser({
    id: profile.id,
    username: profile.username,
    firstName: profile.firstName,
    lastName: profile.lastName,
    email: profile.email,
    image: profile.image,
    role: profile.role
  });
  return profile;
}

export function logout() {
  session.clear();
}

/* ---------------------------- domain endpoints ----------------------------- */

export function listProducts({ limit = 10, skip = 0 } = {}) {
  return request('/products', { query: { limit, skip } });
}

export function searchProducts(query, { limit = 10, skip = 0 } = {}) {
  return request('/products/search', { query: { q: query, limit, skip } });
}

export function addProduct(product) {
  return request('/products/add', { method: 'POST', body: product });
}

export function updateProduct(id, patch) {
  return request(`/products/${id}`, { method: 'PUT', body: patch });
}

export function deleteProduct(id) {
  return request(`/products/${id}`, { method: 'DELETE' });
}

export function listUsers({ limit = 100 } = {}) {
  return request('/users', { query: { limit, select: 'id,firstName,lastName,username,email,role,image' } });
}
