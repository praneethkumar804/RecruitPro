import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
})

let isRefreshing = false
let failedQueue = []

const processQueue = (error) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error)
    } else {
      prom.resolve()
    }
  })
  failedQueue = []
}

api.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config
    if (!originalRequest) return Promise.reject(error)

    const isAuthEndpoint =
      originalRequest.url?.includes('/auth/token/') ||
      originalRequest.url?.includes('/auth/register/') ||
      originalRequest.url?.includes('/auth/logout/')

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        })
          .then(() => api(originalRequest))
          .catch(err => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        await axios.post(
          `${import.meta.env.VITE_API_BASE_URL || '/api'}/auth/token/refresh/`,
          {},
          { withCredentials: true }
        )
        processQueue(null)
        return api(originalRequest)
      } catch (refreshError) {
        processQueue(refreshError)
        await logout()
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

export async function login(email, password) {
  const { data } = await api.post('/auth/token/', { email, password })
  return data
}

export async function logout() {
  try {
    await api.post('/auth/logout/')
  } catch {
    // Ignore logout errors if session is already expired
  }
}

export async function register(user) {
  const { data } = await api.post('/auth/register/', user)
  return data
}

export async function getJobs(params = {}) {
  const query = typeof params === 'string' ? (params ? { search: params } : {}) : params
  const { data } = await api.get('/jobs/', { params: query })
  return data
}

export async function checkAts(payload) {
  const isFormData = payload instanceof FormData
  const config = isFormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {}
  const { data } = await api.post('/applications/check-ats/', payload, config)
  return data
}

export default api
