// frontend/src/config.ts

// Si estamos en desarrollo usa localhost, si no, usará la IP del servidor real
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';