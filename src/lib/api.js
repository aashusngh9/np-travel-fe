const BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export class ApiError extends Error {}

const OFFLINE = 'Could not reach the server. Check your connection and try again.';
const BY_STATUS = {
  429: 'Too many searches in a short time. Wait a few seconds and try again.',
  502: 'The flight provider is not responding. Try again in a minute.',
  504: 'The search took too long. Try fewer places or a shorter range of dates.',
};

async function request(path, options) {
  let response;
  try {
    response = await fetch(BASE + path, options);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(OFFLINE);
  }
  if (response.ok) return response.json();
  let message = BY_STATUS[response.status];
  if (!message && response.status === 422) {
    const detail = await response.json().then((b) => b.detail, () => null);
    // Field errors come back as a list; our own checks as a sentence.
    message = Array.isArray(detail) ? detail[0]?.msg?.replace(/^Value error, /, '') : detail;
    message = message && `Check your search: ${message}`;
  }
  throw new ApiError(message || 'The search failed. Try again in a minute.');
}

const post = (path, body, signal) =>
  request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });

export const suggestPlaces = (text, signal) =>
  request(`/autosuggest?limit=8&search_text=${encodeURIComponent(text)}`, { signal });

export const resolvePlaces = (codes) => request(`/places?codes=${encodeURIComponent(codes.join('|'))}`);

export const searchFlights = (body, signal) => post('/search', { ...body, limit: 50 }, signal);

/** With `quick`, a long range comes back sooner with rough fares, none of them checked. Ask again without it for the rest. */
export const cheapestByDay = (body, signal, quick = false) => post('/search/calendar', { ...body, quick }, signal);
