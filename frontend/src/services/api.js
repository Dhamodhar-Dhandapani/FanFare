/**
 * FanFare — API Service Layer
 * Axios wrapper for all backend API calls.
 */

import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ─── Response interceptor for error handling ────────────────────────────────

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.detail ||
      error.message ||
      'An unexpected error occurred';
    console.error('[FanFare API Error]', message);
    return Promise.reject(error);
  }
);

// ─── Events ─────────────────────────────────────────────────────────────────

export async function getEvents() {
  const { data } = await api.get('/events');
  return data;
}

export async function getEvent(eventId) {
  const { data } = await api.get(`/events/${eventId}`);
  return data;
}

// ─── Bookings ───────────────────────────────────────────────────────────────

export async function createBooking(seatTierId, quantity) {
  const { data } = await api.post('/bookings', {
    seat_tier_id: seatTierId,
    quantity: quantity,
  });
  return data;
}

// ─── Admin: Price Simulation ────────────────────────────────────────────────

export async function simulatePrices(eventId, socialBuzz, velocity) {
  const { data } = await api.post(`/events/${eventId}/simulate`, {
    social_buzz_override: socialBuzz,
    velocity_override: velocity,
  });
  return data;
}

// ─── Admin: Global Stats ────────────────────────────────────────────────────

export async function getStats() {
  const { data } = await api.get('/stats');
  return data;
}

export default api;
