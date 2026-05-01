import { createRouter, createWebHistory } from 'vue-router'
import Layout from '../layout/index.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: Layout,
      redirect: '/dashboard',
      children: [
        {
          path: 'dashboard',
          name: 'Dashboard',
          meta: { title: '仪表盘' },
          component: () => import('../views/dashboard/index.vue'),
        },
        {
          path: 'terminal',
          name: 'Terminal',
          meta: { title: '交互终端' },
          component: () => import('../views/terminal/index.vue'),
        },
        {
          path: 'memory',
          name: 'Memory',
          meta: { title: '记忆中心' },
          component: () => import('../views/memory/index.vue'),
        },
        {
          path: 'tools',
          name: 'Tools',
          meta: { title: '工具管理' },
          component: () => import('../views/tools/index.vue'),
        },
      ],
    },
  ],
})

export default router
