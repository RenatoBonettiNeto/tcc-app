import { API_BASE_URL } from './apiConfig.js';

export async function apiFetch(path, options = {}) {
    const url = `${API_BASE_URL}${path}`;
    return fetch(url, { credentials: 'include', ...options });
}