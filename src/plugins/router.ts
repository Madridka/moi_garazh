import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

export const navigation = [
  { path: '/', name: 'home', component: () => import('@/views/HomeView.vue'), label: 'home.title', icon: 'pi pi-home' },
  { path: '/expenses', name: 'journal', component: () => import('@/views/JournalView.vue'), label: 'journal.title', icon: 'pi pi-wallet' },
  { path: '/statistics', name: 'statistics', component: () => import('@/views/StatisticsView.vue'), label: 'statistics.title', icon: 'pi pi-chart-bar' },
  { path: '/cars', name: 'vehicle', component: () => import('@/views/GarageView.vue'), label: 'vehicle.title', icon: 'pi pi-car' },
] as const satisfies readonly (RouteRecordRaw & { label: string; icon: string })[]

export const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [...navigation, { path: '/:pathMatch(.*)*', redirect: { name: 'home' } }],
})
