// axios ベースの API クライアント。baseURL(本番はビルド時に焼き込み)と JWT 付与を設定。
import axios from 'axios'

// backend のベースURL（本番はビルド時に VITE_API_BASE_URL を焼き込む）。
// OAuth ログインの遷移先など axios 以外でも使うため単一の真実源として export する。
export const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

export const api = axios.create({
  baseURL: `${apiBase}/api`,
  timeout: 30000,
})

// デモモード(VITE_DEMO=true ビルド)のときだけ backend の代わりにモックを使う。
// ダミートークンを仕込むことで auth.restore() → /auth/me が admin を返し、
// 認証ガード(beforeEach / adminOnly)を素通りして全画面が開ける。
// 実際の adapter 差し替えは main.ts がマウント前に行う(起動時の競合を避けるため)。
export const isDemo = import.meta.env.VITE_DEMO === 'true'
if (isDemo) {
  localStorage.setItem('token', 'demo-token')
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  },
)
