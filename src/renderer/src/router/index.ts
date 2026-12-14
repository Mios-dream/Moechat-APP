import { type RouteLocationGeneric, createRouter, createWebHashHistory } from 'vue-router'
import Tabs from '../views/AppTabs.vue'
import TipsView from '../views/TipsView.vue'
import OnboardingView from '../views/OnboardingView.vue'

const router = createRouter({
  history: createWebHashHistory('/'),
  routes: [
    { path: '/', redirect: '/tabs' },
    { path: '/tabs', name: 'tabs', component: Tabs },
    { path: '/onboarding', name: 'onboarding', component: OnboardingView },
    { path: '/tips', name: 'tips', component: TipsView },
    // 保留旧入口，统一经过主窗口的导航和窗口控制。
    ...[
      'home',
      'assistant-duty',
      'assistant-space',
      'assistant-manager',
      'plugin-manager',
      'setting'
    ].map((name) => ({
      path: '/' + name,
      name,
      redirect: (to: RouteLocationGeneric) => ({
        path: '/tabs',
        query: { ...to.query, tab: name === 'home' ? 'assistant-space' : name }
      })
    })),
    { path: '/:pathMatch(.*)*', redirect: '/tabs' }
  ]
})

export default router
