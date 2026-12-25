import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url ?? ''
    if (error.response?.status === 401
      && !requestUrl.endsWith('/auth/login')
      && window.location.pathname !== '/admin/login') {
      window.location.assign('/admin/login')
    }
    return Promise.reject(error)
  },
)

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return error.response?.data?.message || error.message || fallback
}

export default api
