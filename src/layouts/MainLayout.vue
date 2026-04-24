<script setup>
import { computed, ref } from 'vue'
import { RouterLink, RouterView, useRouter } from 'vue-router'

import ChangeOwnPasswordModal from '@/components/auth/ChangeOwnPasswordModal.vue'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const router = useRouter()

const navigationItems = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Users', to: '/users' },
  { label: 'Members', to: '/members' },
  { label: 'Ministries', to: '/ministries' },
  { label: 'Ambientes', to: '/rooms' },
  { label: 'Reservar ambientes', to: '/reservations/rooms' },
  { label: 'Reservas', to: '/reservations' },
  { label: 'Necessidades de escala', to: '/schedule-needs' },
]

const displayName = computed(() => authStore.user?.username || 'Administrador')
const isPasswordModalOpen = ref(false)
const isSavingPassword = ref(false)
const passwordFeedback = ref(null)

function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage
}

function openPasswordModal() {
  passwordFeedback.value = null
  isPasswordModalOpen.value = true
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
      text: getErrorMessage(error, 'Não foi possível atualizar sua senha.'),
    }
  } finally {
    isSavingPassword.value = false
  }
}

async function handleLogout() {
  authStore.logout()
  await router.push('/login')
}
</script>

<template>
  <div class="layout-shell">
    <aside class="sidebar">
      <div class="sidebar-brand">
        <p class="eyebrow">Igreja System</p>
        <strong>Painel Administrativo</strong>
      </div>

      <nav class="sidebar-nav" aria-label="Principal">
        <RouterLink
          v-for="item in navigationItems"
          :key="item.to"
          :to="item.to"
          class="nav-link"
          active-class="is-active"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="sidebar-footer">
        <p>Logado como {{ displayName }}</p>
        <button type="button" @click="openPasswordModal">Alterar minha senha</button>
        <button type="button" @click="handleLogout">Sair</button>
        <p v-if="passwordFeedback" class="feedback-message" :class="passwordFeedback.type">
          {{ passwordFeedback.text }}
        </p>
      </div>
    </aside>

    <main class="content-area">
      <RouterView />
    </main>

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
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(240px, 280px) 1fr;
}

.sidebar {
  display: grid;
  gap: 2rem;
  align-content: start;
  padding: 2rem;
  background:
    linear-gradient(180deg, rgba(30, 37, 52, 0.98), rgba(52, 67, 88, 0.96)),
    #1f2937;
  color: #f5efe4;
}

.sidebar-brand,
.sidebar-footer {
  display: grid;
  gap: 0.6rem;
}

.eyebrow {
  margin: 0;
  color: rgba(255, 216, 177, 0.75);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

strong {
  font-size: 1.3rem;
  line-height: 1.2;
}

.sidebar-nav {
  display: grid;
  gap: 0.75rem;
}

.nav-link {
  padding: 0.9rem 1rem;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 1rem;
  color: inherit;
  text-decoration: none;
  background: rgba(255, 255, 255, 0.03);
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.nav-link:hover,
.nav-link.is-active {
  transform: translateX(2px);
  border-color: rgba(255, 216, 177, 0.35);
  background: rgba(255, 216, 177, 0.12);
}

.sidebar-footer {
  margin-top: auto;
}

.sidebar-footer p {
  margin: 0;
  color: rgba(245, 239, 228, 0.8);
  line-height: 1.6;
}

.feedback-message {
  padding: 0.85rem 0.95rem;
  border-radius: 0.95rem;
  font-size: 0.94rem;
  font-weight: 600;
}

.feedback-message.success {
  background: rgba(31, 145, 102, 0.18);
  color: #d9fff0;
}

.feedback-message.error {
  background: rgba(181, 54, 44, 0.18);
  color: #ffe2df;
}

button {
  width: fit-content;
  padding: 0.8rem 1.1rem;
  border: 1px solid rgba(255, 216, 177, 0.22);
  border-radius: 999px;
  background: rgba(255, 216, 177, 0.08);
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.content-area {
  padding: 2rem;
}

@media (max-width: 900px) {
  .layout-shell {
    grid-template-columns: 1fr;
  }

  .sidebar {
    gap: 1.25rem;
    padding: 1.25rem;
  }

  .sidebar-nav {
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  }

  .content-area {
    padding: 1.25rem;
  }
}
</style>
