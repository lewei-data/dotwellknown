import DefaultTheme from 'vitepress/theme'
import Diagnose from './Diagnose.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }: { app: any }) {
    app.component('Diagnose', Diagnose)
  }
}
