import axios from 'axios'

const LOCALHOST_HOSTNAMES = new Set(['localhost', '127.0.0.1'])

function resolveApiBaseUrl() {
  const configuredBaseUrl = import.meta.env.PROD ? import.meta.env.VITE_API_URL?.trim() : ''

  if (configuredBaseUrl) {
    return configuredBaseUrl
  }

  if (typeof window === 'undefined') {
    return 'http://localhost:8080'
  }

  const { protocol, hostname } = window.location
  const apiHostname = LOCALHOST_HOSTNAMES.has(hostname) ? 'localhost' : hostname

  return `${protocol}//${apiHostname}:8080`
}

const api = axios.create({
  baseURL: resolveApiBaseUrl(),
})

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('auth_token')

    if (token) {
      config.headers = config.headers ?? {}
      config.headers.Authorization = `Bearer ${token}`
    }

    return config
  },
  (error) => Promise.reject(error),
)

export default api
