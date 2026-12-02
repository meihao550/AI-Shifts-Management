// アプリのエントリポイント。Vue アプリを生成し Pinia / Router を登録してマウントする。
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import naive from 'naive-ui'
// フォントはセルフホスト（外部CDN依存を排除し、オフライン環境でも描画がブロックされないように）
import '@fontsource/m-plus-rounded-1c/400.css'
import '@fontsource/m-plus-rounded-1c/500.css'
import '@fontsource/m-plus-rounded-1c/700.css'
// デザインシステム（Duty Board トークン・基盤スタイル）
import '@/styles/tokens.css'
import App from './App.vue'
import router from './router'
import { isDemo } from './api/client'

async function bootstrap() {
  // デモビルドでは backend なしで動かすため、マウント前にモック adapter を差し込む。
  // 動的 import なので本番ビルド(isDemo=false)ではこのブロックごと tree-shake される。
  if (isDemo) {
    const { mockAdapter } = await import('./api/mock')
    const { api } = await import('./api/client')
    api.defaults.adapter = mockAdapter
  }

  const app = createApp(App)
  app.use(createPinia())
  app.use(router)
  app.use(naive)
  app.mount('#app')
}

bootstrap()
