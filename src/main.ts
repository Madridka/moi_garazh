import { createApp } from 'vue'
import App from '@/App.vue'
import { registerPlugins } from '@/plugins'
import { router } from '@/plugins/router'
import '@/assets/style.css'

const app = createApp(App)
registerPlugins(app)
void router.isReady().then(() => app.mount('#app'))
