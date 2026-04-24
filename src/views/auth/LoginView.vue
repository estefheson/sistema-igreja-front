<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import churchAdminLogo from '@/assets/church-admin-logo.svg'
import ForgotPasswordModal from '@/components/auth/ForgotPasswordModal.vue'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()

const credentials = reactive({
  username: '',
  password: '',
})

const errorMessage = ref('')
const isForgotPasswordModalOpen = ref(false)
const isSubmitting = ref(false)

function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage
}

async function handleSubmit() {
  errorMessage.value = ''
  isSubmitting.value = true

  try {
    await authStore.login(credentials.username, credentials.password)

    const redirectTo =
      typeof route.query.redirect === 'string'
        ? route.query.redirect
        : authStore.defaultAuthorizedPath

    await router.push(redirectTo)
  } catch (error) {
    errorMessage.value = getErrorMessage(error, 'Nao foi possivel fazer login.')
  } finally {
    isSubmitting.value = false
  }
}

function openForgotPasswordModal() {
  isForgotPasswordModalOpen.value = true
}

function closeForgotPasswordModal() {
  isForgotPasswordModalOpen.value = false
}
</script>

<template>
  <main class="login-page">
    <section class="login-card" aria-label="Acesso ao sistema administrativo">
      <img :src="churchAdminLogo" alt="Logo da igreja" class="brand-logo" />

      <header class="login-header">
        <p class="eyebrow">IGREJA BATISTA DA GRACA</p>
        <h1>Painel Administrativo</h1>
        <p class="subtitle">Acesse com suas credenciais.</p>
      </header>

      <form class="login-form" @submit.prevent="handleSubmit">
        <label class="field">
          <span>Usuario</span>
          <input
            v-model="credentials.username"
            type="text"
            name="username"
            autocomplete="username"
            placeholder="Digite seu usuario"
            required
          />
        </label>

        <label class="field">
          <span>Senha</span>
          <input
            v-model="credentials.password"
            type="password"
            name="password"
            autocomplete="current-password"
            placeholder="Digite sua senha"
            required
          />
        </label>

        <p v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</p>

        <button type="button" class="link-button" @click="openForgotPasswordModal">
          Esqueci minha senha
        </button>

        <RouterLink to="/listas" class="public-link">
          Ver listas disponiveis
        </RouterLink>

        <button type="submit" class="submit-button" :disabled="isSubmitting">
          {{ isSubmitting ? 'Entrando...' : 'Entrar' }}
        </button>
      </form>

      <footer class="card-footer">
        <p class="mission-statement">
          Uma igreja em missao, um povo em Cristo, uma igreja que estuda a Palavra.
        </p>
      </footer>
    </section>

    <ForgotPasswordModal :is-open="isForgotPasswordModalOpen" @close="closeForgotPasswordModal" />
  </main>
</template>

<style scoped>
.login-page {
  --login-blue: #195fa7;
  --login-text: #27313f;
  --login-muted: #667184;

  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 1rem;
  background:
    linear-gradient(180deg, #fdfcf9 0%, #f5efe7 100%);
}

.login-card {
  width: min(100%, 420px);
  display: grid;
  gap: 1.25rem;
  padding: 1.5rem;
  border: 1px solid rgba(39, 49, 63, 0.08);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 18px 40px rgba(18, 33, 56, 0.08);
}

.brand-logo {
  width: min(100%, 6.25rem);
  height: auto;
  display: block;
  margin: 0 auto 0.2rem;
}

.login-header,
.card-footer {
  display: grid;
  gap: 0.55rem;
}

.eyebrow {
  margin: 0;
  color: var(--login-blue);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  text-align: center;
}

h1 {
  margin: 0;
  color: var(--login-text);
  font-family: 'Aptos', 'Segoe UI', 'Helvetica Neue', sans-serif;
  letter-spacing: -0.02em;
  font-size: clamp(1.9rem, 6vw, 2.3rem);
  line-height: 1.06;
  text-align: center;
}

.subtitle,
.mission-statement {
  margin: 0;
  color: var(--login-muted);
  line-height: 1.55;
  text-align: center;
}

.login-form {
  display: grid;
  gap: 1rem;
}

.field {
  display: grid;
  gap: 0.48rem;
}

.field span {
  color: var(--login-text);
  font-size: 0.92rem;
  font-weight: 600;
}

input {
  width: 100%;
  min-height: 3.4rem;
  padding: 0.95rem 1rem;
  border: 1px solid rgba(39, 49, 63, 0.14);
  border-radius: 1rem;
  background: #ffffff;
  color: var(--login-text);
  font: inherit;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    background-color 0.2s ease;
}

input::placeholder {
  color: #93a0b1;
}

input:focus {
  outline: none;
  border-color: rgba(25, 95, 167, 0.56);
  box-shadow: 0 0 0 4px rgba(25, 95, 167, 0.12);
  background: #fffefe;
}

.error-message {
  margin: 0;
  padding: 0.92rem 1rem;
  border: 1px solid rgba(181, 54, 44, 0.16);
  border-radius: 1rem;
  background: rgba(181, 54, 44, 0.08);
  color: #97362f;
  font-size: 0.94rem;
  line-height: 1.55;
}

.link-button,
.public-link,
.submit-button {
  font: inherit;
  cursor: pointer;
}

.link-button {
  width: fit-content;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--login-blue);
  font-size: 0.92rem;
  font-weight: 600;
  justify-self: start;
}

.link-button:hover:not(:disabled) {
  text-decoration: underline;
}

.public-link {
  width: fit-content;
  color: var(--login-muted);
  font-size: 0.92rem;
  font-weight: 600;
  text-decoration: none;
  justify-self: start;
  transition: color 0.2s ease;
}

.public-link:hover {
  color: var(--login-blue);
}

.submit-button {
  width: 100%;
  min-height: 3.5rem;
  padding: 0.95rem 1rem;
  border: none;
  border-radius: 1rem;
  background: #195fa7;
  color: #f8fbff;
  font-weight: 700;
  letter-spacing: 0.01em;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease;
}

.submit-button:hover:not(:disabled) {
  transform: translateY(-1px);
}

.submit-button:disabled {
  opacity: 0.72;
  cursor: wait;
}

.card-footer {
  padding-top: 0.2rem;
}

.mission-statement {
  font-size: 0.84rem;
  line-height: 1.65;
  text-wrap: balance;
}

@media (min-width: 768px) {
  .login-page {
    padding: 2rem;
  }

  .login-card {
    width: min(100%, 430px);
    padding: 2rem;
  }
}
</style>
