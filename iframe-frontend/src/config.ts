export const API_URL = import.meta.env.VITE_API_URL
export const API_KEY = import.meta.env.VITE_API_KEY
export const ACTIVATE_QUIET_TIME = 2 * 60 * 60 * 1000
export const ACTIVATE_TIMEOUT = 10 * 1000
// Once the page starts to leave for the store: longer, as the store may be slow to answer
export const LEAVING_TIMEOUT = 30 * 1000
export const OB_ACTIVATE_QUIET_TIME = 0.5 * 60 * 60 * 1000  // 30 minutes for Offerbar
export const ENV = import.meta.env.VITE_ENV
export const BASE_PATH = import.meta.env.VITE_BASE_PATH || '/'