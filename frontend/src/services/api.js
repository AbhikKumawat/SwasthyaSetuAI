import axios from 'axios'

// When running through Vite dev server (Docker or local), leave VITE_API_URL empty
// so /api/* is proxied seamlessly to the FastAPI backend.
const API_BASE = import.meta.env.VITE_API_URL || ''

const api = axios.create({
  baseURL: `${API_BASE}/api`,
  timeout: 30000,
})

export const checkHealth = () => api.get('/health')
export const fetchLanguages = () => api.get('/languages')
export const fetchCapabilities = () => api.get('/languages/capabilities')
export const fetchLanguageDetail = (code) => api.get(`/languages/${code}`)

export const transcribeAudio = (formData) =>
  api.post('/transcribe', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })

export const translateText = (payload) => api.post('/translate', payload)
export const textToSpeech = (payload) => api.post('/tts', payload)

export const submitConsultation = (payload) => api.post('/consultation', payload)
export const getConsultation = (id) => api.get(`/consultation/${id}`)
export const listConsultations = () => api.get('/consultations')
export const doctorRespond = (id, payload) => api.post(`/consultation/${id}/respond`, payload)
export const deleteConsultation = (id) => api.delete(`/consultation/${id}`)
export const clearConsultations = (status) =>
  api.delete('/consultations', { params: status ? { status } : {} })

export default api
