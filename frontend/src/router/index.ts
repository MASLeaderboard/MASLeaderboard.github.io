import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  { path: '/', redirect: '/overview' },
  {
    path: '/overview',
    name: 'overview',
    component: () => import('../views/OverviewView.vue'),
    meta: { title: 'Overview' },
  },
  {
    path: '/leaderboard/:scenarioId?/:taskId?',
    name: 'leaderboard',
    component: () => import('../views/LeaderboardView.vue'),
    meta: { title: 'Leaderboard' },
  },
  {
    path: '/attempts/:scenarioId?/:taskId?',
    name: 'attempts',
    component: () => import('../views/AttemptsView.vue'),
    meta: { title: '응시 상세' },
  },
  {
    path: '/data',
    name: 'data',
    component: () => import('../views/DataView.vue'),
    meta: { title: 'Data' },
  },
  {
    path: '/data/:scenarioId/:taskId/readme',
    name: 'data-readme',
    component: () => import('../views/ReadmeView.vue'),
    meta: { title: 'README' },
  },
  {
    path: '/submit',
    name: 'submit',
    component: () => import('../views/SubmitView.vue'),
    meta: { title: 'Submit' },
  },
  {
    path: '/upload',
    name: 'upload',
    component: () => import('../views/ExcelToJsonView.vue'),
    meta: { title: '엑셀 업로드' },
  },
  { path: '/:pathMatch(.*)*', redirect: '/overview' },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (to.name === 'data-readme' || from.name === 'data-readme') return savedPosition ?? { top: 0 }
  },
})

export default router
