import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios'

const API_BASE_URL = (import.meta as { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL || 'http://localhost:8000'

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Attach Bearer token for authenticated requests
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('docly_token')
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url: string = error.config?.url || ''
    if (
      error.response?.status === 401 &&
      !url.includes('/auth/login') &&
      !url.includes('/auth/register')
    ) {
      localStorage.removeItem('docly_token')
      localStorage.removeItem('docly_user_id')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export const documentApi = {
  list: () => api.get('/documents'),
  get: (id: number) => api.get(`/documents/${id}`),
  create: (data: { title: string; content?: any }) => api.post('/documents', data),
  update: (id: number, data: { title?: string; content?: any }) =>
    api.patch(`/documents/${id}`, data),
  delete: (id: number) => api.delete(`/documents/${id}`),
}

export const shareApi = {
  create: (data: { document_id: number; user_id: number; permission?: string }) =>
    api.post('/shares', data),
  list: () => api.get('/shares'),
  listForDocument: (documentId: number) =>
    api.get(`/documents/${documentId}/shares`),
  delete: (shareId: number) => api.delete(`/shares/${shareId}`),
}

export const uploadApi = {
  import: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post('/uploads/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  upload: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post('/uploads', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}

export const authApi = {
  register: (data: { name: string; email: string; password: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
}

export const userApi = {
  me: () => api.get('/users/me'),
  list: (email?: string) => api.get('/users', { params: email ? { email } : undefined }),
  create: (data: { email: string; name: string }) => api.post('/users', data),
}