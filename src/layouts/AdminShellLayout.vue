<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'

import churchAdminLogo from '@/assets/church-admin-logo.svg'
import ChangeOwnPasswordModal from '@/components/auth/ChangeOwnPasswordModal.vue'
import { buildNavigationGroups } from '@/constants/menuPermissions'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()

const navigationGroups = computed(() => [
  ...buildNavigationGroups((menuKey) => authStore.canAccessMenu(menuKey)),
  {
    title: 'Conta',
    items: [
      { label: 'Alterar minha senha', action: 'password' },
      { label: 'Sair', action: 'logout', tone: 'danger' },
    ],
  },
])

const currentPageLabel = computed(() => {
  if (typeof route.meta.pageLabel === 'string' && route.meta.pageLabel.trim()) {
    return route.meta.pageLabel
  }

  const routeItems = navigationGroups.value
    .flatMap((group) => group.items)
    .filter((item) => item.to)
    .sort((left, right) => right.to.length - left.to.length)

  const currentItem = routeItems.find((item) => route.path.startsWith(item.to))

  return currentItem?.label || 'Painel'
})

const isMobileNavOpen = ref(false)
const isPasswordModalOpen = ref(false)
const isSavingPassword = ref(false)
const passwordFeedback = ref(null)

function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage
}

function toggleMobileNav() {
  isMobileNavOpen.value = !isMobileNavOpen.value
}

function closeMobileNav() {
  isMobileNavOpen.value = false
}

function openPasswordModal() {
  passwordFeedback.value = null
  isPasswordModalOpen.value = true
  closeMobileNav()
}

function closePasswordModal() {
  isPasswordModalOpen.value = false
}

async function handleSaveOwnPassword(payload) {
  passwordFeedback.value = null
  isSavingPassword.value = true

  try {
    await authStore.changePassword(payload)
    passwordFeedback.value = {
      type: 'success',
      text: 'Sua senha foi atualizada com sucesso.',
    }
    closePasswordModal()
  } catch (error) {
    passwordFeedback.value = {
      type: 'error',
      text: getErrorMessage(error, 'Nao foi possivel atualizar sua senha.'),
    }
  } finally {
    isSavingPassword.value = false
  }
}

async function handleLogout() {
  closeMobileNav()
  authStore.logout()
  await router.push('/login')
}

function handleAction(action) {
  if (action === 'password') {
    openPasswordModal()
    return
  }

  if (action === 'logout') {
    handleLogout()
  }
}

watch(
  () => route.fullPath,
  () => {
    closeMobileNav()
  },
)
</script>

<template>
  <div class="layout-shell">
    <div v-if="isMobileNavOpen" class="drawer-overlay" @click="closeMobileNav"></div>

    <aside class="sidebar" :class="{ 'is-open': isMobileNavOpen }">
      <div class="sidebar-top">
        <img :src="churchAdminLogo" alt="Logo da igreja" class="sidebar-logo" />
      </div>

      <nav class="sidebar-nav" aria-label="Principal">
        <section
          v-for="group in navigationGroups"
          :key="group.title"
          class="nav-group"
        >
          <p class="nav-group-title">{{ group.title }}</p>

          <template v-for="item in group.items" :key="`${group.title}-${item.label}`">
            <RouterLink
              v-if="item.to"
              :to="item.to"
              class="nav-link"
              active-class="is-active"
              @click="closeMobileNav"
            >
              {{ item.label }}
            </RouterLink>

            <button
              v-else
              type="button"
              class="nav-link nav-action-button"
              :class="{ 'is-danger': item.tone === 'danger' }"
              @click="handleAction(item.action)"
            >
              {{ item.label }}
            </button>
          </template>
        </section>
      </nav>

      <div class="sidebar-footer">
        <p v-if="passwordFeedback" class="feedback-message" :class="passwordFeedback.type">
          {{ passwordFeedback.text }}
        </p>
      </div>
    </aside>

    <div class="content-shell">
      <header class="topbar">
        <button
          type="button"
          class="menu-button"
          :aria-expanded="isMobileNavOpen ? 'true' : 'false'"
          @click="toggleMobileNav"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        <strong class="current-page">{{ currentPageLabel }}</strong>
      </header>

      <main class="content-area">
        <RouterView />
      </main>
    </div>

    <ChangeOwnPasswordModal
      :is-open="isPasswordModalOpen"
      :user="authStore.user"
      :saving="isSavingPassword"
      :feedback="passwordFeedback"
      @close="closePasswordModal"
      @save="handleSaveOwnPassword"
    />
  </div>
</template>

<style scoped>
.layout-shell {
  --color-background: #f4f7fb;
  --color-surface: #ffffff;
  --color-surface-alt: #f6efe5;
  --color-border: rgba(30, 63, 107, 0.12);
  --color-ink: #243142;
  --color-muted: #687488;
  --color-accent: #195fa7;

  min-height: 100vh;
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  background:
    radial-gradient(circle at top left, rgba(222, 235, 247, 0.72), transparent 24%),
    linear-gradient(180deg, #fafcfe 0%, #f3f6fa 100%);
}

.drawer-overlay {
  position: fixed;
  inset: 0;
  z-index: 25;
  background: rgba(19, 28, 42, 0.36);
}

.sidebar {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100dvh;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 1.25rem;
  padding: 1.2rem 1rem 1rem;
  border-right: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  overflow: hidden;
}

.sidebar-top,
.nav-group,
.sidebar-footer {
  display: grid;
}

.sidebar-top {
  justify-items: start;
}

.sidebar-logo {
  width: 4rem;
  height: auto;
  display: block;
}

.sidebar-nav {
  display: grid;
  gap: 1.1rem;
  align-content: start;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding-right: 0.35rem;
  margin-right: -0.35rem;
}

.nav-group {
  gap: 0.5rem;
}

.nav-group-title {
  margin: 0;
  color: var(--color-accent);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.nav-link {
  padding: 0.85rem 0.95rem;
  border: 1px solid transparent;
  border-radius: 1rem;
  background: transparent;
  color: var(--color-muted);
  font: inherit;
  font-weight: 500;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    color 0.2s ease,
    transform 0.2s ease;
}

.nav-link:hover,
.nav-link.is-active {
  border-color: rgba(25, 95, 167, 0.14);
  background: rgba(25, 95, 167, 0.08);
  color: var(--color-accent);
  transform: translateX(2px);
}

.nav-action-button {
  width: 100%;
}

.nav-action-button.is-danger {
  color: #9f2f29;
}

.sidebar-footer {
  align-content: end;
}

.feedback-message {
  margin: 0;
  padding: 0.9rem 1rem;
  border-radius: 1rem;
  font-size: 0.92rem;
  font-weight: 600;
}

.feedback-message.success {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.feedback-message.error {
  background: rgba(181, 54, 44, 0.12);
  color: #9f2f29;
}

.content-shell {
  min-width: 0;
  display: grid;
  grid-template-rows: auto 1fr;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--color-border);
  background: rgba(250, 252, 254, 0.92);
  backdrop-filter: blur(10px);
}

.menu-button {
  width: 2.9rem;
  height: 2.9rem;
  display: none;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 0.26rem;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 0.95rem;
  background: white;
  cursor: pointer;
}

.menu-button span {
  width: 1rem;
  height: 2px;
  border-radius: 999px;
  background: var(--color-ink);
}

.current-page {
  color: var(--color-ink);
  font-size: 1.05rem;
  font-weight: 700;
}

.content-area {
  padding: 1.25rem;
}

@media (max-width: 960px) {
  .layout-shell {
    grid-template-columns: 1fr;
  }

  .sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 30;
    width: min(86vw, 320px);
    transform: translateX(-100%);
    transition: transform 0.25s ease;
    box-shadow: 12px 0 36px rgba(21, 37, 59, 0.12);
  }

  .sidebar.is-open {
    transform: translateX(0);
  }

  .menu-button {
    display: inline-flex;
  }

  .content-area,
  .topbar {
    padding-left: 1rem;
    padding-right: 1rem;
  }
}
</style>
