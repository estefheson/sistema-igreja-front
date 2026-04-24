<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { createPublicListSubmission, getPublicListById } from '@/api/publicLists'

const route = useRoute()
const router = useRouter()

const publicList = ref(null)
const isLoading = ref(false)
const isSubmitting = ref(false)
const feedback = ref('')
const currentStep = ref('selection')
const selectedQuantities = reactive({})
const checkoutForm = reactive({
  fullName: '',
  phone: '',
})
const fieldErrors = reactive({
  fullName: '',
  phone: '',
})

function normalizeId(value) {
  const normalizedId = Number(value)
  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
}

function formatDateTime(value) {
  if (!value) {
    return ''
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatPeriod(startsAt, endsAt) {
  const formattedStart = formatDateTime(startsAt)
  const formattedEnd = formatDateTime(endsAt)

  if (formattedStart && formattedEnd) {
    return `${formattedStart} ate ${formattedEnd}`
  }

  return formattedEnd || formattedStart || 'Periodo nao informado'
}

function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage
}

function normalizeItem(item) {
  const id = normalizeId(item?.id)
  const totalQuantity = Number(item?.totalQuantity) || 0
  const reservedQuantity = Number(item?.reservedQuantity) || 0
  const availableQuantity = Math.max(Number(item?.availableQuantity) || 0, 0)

  return {
    id,
    name: String(item?.name || '').trim() || 'Item sem nome',
    description: String(item?.description || '').trim(),
    imageUrl: String(item?.imageUrl || '').trim(),
    totalQuantity,
    reservedQuantity,
    availableQuantity,
  }
}

function normalizePublicList(data) {
  return {
    id: normalizeId(data?.id),
    name: String(data?.name || '').trim() || 'Lista sem nome',
    description: String(data?.description || '').trim(),
    startsAt: data?.startsAt || '',
    endsAt: data?.endsAt || '',
    periodLabel: formatPeriod(data?.startsAt, data?.endsAt),
    items: Array.isArray(data?.items) ? data.items.map(normalizeItem) : [],
  }
}

function resetSelectionState() {
  Object.keys(selectedQuantities).forEach((key) => {
    delete selectedQuantities[key]
  })

  currentStep.value = 'selection'
  feedback.value = ''
  checkoutForm.fullName = ''
  checkoutForm.phone = ''
  fieldErrors.fullName = ''
  fieldErrors.phone = ''
}

function setQuantity(item, nextQuantity) {
  const normalizedQuantity = Math.max(Math.min(nextQuantity, item.availableQuantity), 0)

  if (normalizedQuantity === 0) {
    delete selectedQuantities[item.id]
    return
  }

  selectedQuantities[item.id] = normalizedQuantity
}

function increaseQuantity(item) {
  setQuantity(item, (selectedQuantities[item.id] || 0) + 1)
}

function decreaseQuantity(item) {
  setQuantity(item, (selectedQuantities[item.id] || 0) - 1)
}

function getQuantity(itemId) {
  return Number(selectedQuantities[itemId]) || 0
}

function formatPhoneInput(value) {
  const digits = String(value || '')
    .replace(/\D/g, '')
    .slice(0, 11)

  if (digits.length <= 2) {
    return digits ? `(${digits}` : ''
  }

  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  }

  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }

  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

function handlePhoneInput(event) {
  checkoutForm.phone = formatPhoneInput(event?.target?.value || checkoutForm.phone)
  fieldErrors.phone = ''
}

const selectedItems = computed(() => {
  if (!publicList.value?.items?.length) {
    return []
  }

  return publicList.value.items
    .map((item) => ({
      ...item,
      selectedQuantity: getQuantity(item.id),
    }))
    .filter((item) => item.selectedQuantity > 0)
})

const totalSelectedQuantity = computed(() =>
  selectedItems.value.reduce((accumulator, item) => accumulator + item.selectedQuantity, 0),
)

const canContinue = computed(() => totalSelectedQuantity.value > 0)

function validateCheckoutForm() {
  const normalizedFullName = checkoutForm.fullName.trim()
  const phoneDigits = checkoutForm.phone.replace(/\D/g, '')

  fieldErrors.fullName = normalizedFullName ? '' : 'Informe seu nome completo.'
  fieldErrors.phone =
    phoneDigits.length >= 10 ? '' : 'Informe um telefone valido para confirmacao.'

  return !fieldErrors.fullName && !fieldErrors.phone
}

function goToCheckout() {
  if (!canContinue.value) {
    feedback.value = 'Selecione pelo menos um item para continuar.'
    return
  }

  feedback.value = ''
  currentStep.value = 'checkout'
}

function backToSelection() {
  currentStep.value = 'selection'
}

function saveConfirmation(response) {
  if (typeof window === 'undefined') {
    return
  }

  const submissionId = normalizeId(response?.submissionId)
  const listId = normalizeId(response?.listId)

  if (!submissionId || !listId) {
    return
  }

  const serializedResponse = JSON.stringify(response)

  window.sessionStorage.setItem(`public-list-confirmation:${submissionId}`, serializedResponse)
  window.sessionStorage.setItem(`public-list-confirmation:latest:${listId}`, serializedResponse)
}

async function submitSelection() {
  feedback.value = ''

  if (!validateCheckoutForm()) {
    return
  }

  if (!publicList.value?.id) {
    feedback.value = 'Nao foi possivel identificar a lista selecionada.'
    return
  }

  isSubmitting.value = true

  try {
    const response = await createPublicListSubmission(publicList.value.id, {
      fullName: checkoutForm.fullName.trim(),
      phone: checkoutForm.phone.replace(/\D/g, ''),
      items: selectedItems.value.map((item) => ({
        itemId: item.id,
        quantity: item.selectedQuantity,
      })),
    })

    saveConfirmation(response)

    await router.push({
      name: 'public-lists-confirmation',
      params: {
        id: String(publicList.value.id),
      },
      query: {
        submissionId: String(response.submissionId),
      },
    })
  } catch (error) {
    feedback.value = getErrorMessage(
      error,
      'Nao foi possivel confirmar sua participacao nesta lista.',
    )
  } finally {
    isSubmitting.value = false
  }
}

async function fetchPublicList() {
  const listId = normalizeId(route.params.id)

  if (!listId) {
    publicList.value = null
    feedback.value = 'Lista publica nao encontrada.'
    return
  }

  isLoading.value = true
  feedback.value = ''

  try {
    const data = await getPublicListById(listId)
    publicList.value = normalizePublicList(data)
    resetSelectionState()
  } catch (error) {
    publicList.value = null
    feedback.value = getErrorMessage(
      error,
      'Nao foi possivel carregar os detalhes desta lista publica.',
    )
  } finally {
    isLoading.value = false
  }
}

watch(
  () => route.params.id,
  () => {
    fetchPublicList()
  },
)

onMounted(() => {
  fetchPublicList()
})
</script>

<template>
  <main class="public-list-detail-page">
    <header class="hero-card">
      <div class="hero-copy">
        <RouterLink to="/listas" class="ghost-link">Voltar para as listas</RouterLink>
        <p class="eyebrow">Participacao publica</p>
        <h1>{{ publicList?.name || 'Lista publica' }}</h1>
        <p>
          {{
            publicList?.description ||
            'Selecione os itens desejados e finalize sua participacao com nome e telefone.'
          }}
        </p>
      </div>

      <div class="hero-meta">
        <span class="period-chip">{{ publicList?.periodLabel || 'Periodo nao informado' }}</span>
        <span class="step-chip">
          {{ currentStep === 'selection' ? 'Etapa 1 de 2' : 'Etapa 2 de 2' }}
        </span>
      </div>
    </header>

    <p v-if="feedback" class="feedback-message" role="alert">
      {{ feedback }}
    </p>

    <section v-if="isLoading" class="state-card">
      <strong>Carregando detalhes da lista...</strong>
      <p>Estamos organizando os itens disponiveis para a sua selecao.</p>
    </section>

    <section v-else-if="!publicList" class="state-card">
      <strong>Lista indisponivel</strong>
      <p>Esta lista nao foi encontrada ou ja saiu do periodo de participacao publica.</p>
      <RouterLink to="/listas" class="primary-link">Ver outras listas</RouterLink>
    </section>

    <section v-else-if="!publicList.items.length" class="state-card">
      <strong>Esta lista ainda nao possui itens disponiveis</strong>
      <p>Volte em outro momento ou veja outras listas publicas abertas.</p>
      <RouterLink to="/listas" class="primary-link">Ver listas disponiveis</RouterLink>
    </section>

    <template v-else>
      <section v-if="currentStep === 'selection'" class="content-grid">
        <div class="items-grid">
          <article v-for="item in publicList.items" :key="item.id" class="item-card">
            <div class="item-media">
              <img
                v-if="item.imageUrl"
                :src="item.imageUrl"
                :alt="`Imagem de ${item.name}`"
                class="item-image"
              />
              <div v-else class="item-placeholder">
                <span>{{ item.name.slice(0, 1) }}</span>
              </div>
            </div>

            <div class="item-copy">
              <strong>{{ item.name }}</strong>
              <p>{{ item.description || 'Sem descricao adicional para este item.' }}</p>
            </div>

            <div class="item-meta">
              <span>{{ item.availableQuantity }} disponivel(eis)</span>
              <small>{{ item.totalQuantity }} total</small>
            </div>

            <div class="quantity-control">
              <button
                type="button"
                class="quantity-button"
                :disabled="getQuantity(item.id) === 0"
                @click="decreaseQuantity(item)"
              >
                -
              </button>

              <strong class="quantity-value">{{ getQuantity(item.id) }}</strong>

              <button
                type="button"
                class="quantity-button"
                :disabled="getQuantity(item.id) >= item.availableQuantity"
                @click="increaseQuantity(item)"
              >
                +
              </button>
            </div>
          </article>
        </div>

        <aside class="summary-card">
          <div class="summary-header">
            <div>
              <span class="summary-label">Resumo da selecao</span>
              <strong>{{ totalSelectedQuantity }} item(ns)</strong>
            </div>
            <span class="summary-pill">{{ selectedItems.length }} selecionado(s)</span>
          </div>

          <div v-if="!selectedItems.length" class="summary-empty">
            Escolha os itens desejados para continuar.
          </div>

          <div v-else class="summary-list">
            <article v-for="item in selectedItems" :key="item.id" class="summary-item">
              <div>
                <strong>{{ item.name }}</strong>
                <p>{{ item.selectedQuantity }} unidade(s)</p>
              </div>
              <span>{{ item.availableQuantity }} disponivel(eis)</span>
            </article>
          </div>

          <button type="button" class="primary-button" :disabled="!canContinue" @click="goToCheckout">
            Continuar
          </button>
        </aside>
      </section>

      <section v-else class="checkout-grid">
        <article class="summary-card">
          <div class="summary-header">
            <div>
              <span class="summary-label">Itens confirmados</span>
              <strong>{{ totalSelectedQuantity }} item(ns)</strong>
            </div>
            <span class="summary-pill">{{ selectedItems.length }} selecionado(s)</span>
          </div>

          <div class="summary-list">
            <article v-for="item in selectedItems" :key="item.id" class="summary-item">
              <div>
                <strong>{{ item.name }}</strong>
                <p>{{ item.selectedQuantity }} unidade(s)</p>
              </div>
              <span>{{ item.availableQuantity }} disponivel(eis)</span>
            </article>
          </div>

          <button type="button" class="secondary-button" @click="backToSelection">
            Ajustar selecao
          </button>
        </article>

        <form class="checkout-card" @submit.prevent="submitSelection">
          <div class="checkout-copy">
            <span class="summary-label">Fechamento</span>
            <strong>Confirme sua participacao</strong>
            <p>Informe seu nome completo e telefone para concluir sua selecao nesta lista.</p>
          </div>

          <label class="field">
            <span>Nome completo</span>
            <input
              v-model="checkoutForm.fullName"
              type="text"
              placeholder="Digite seu nome completo"
              autocomplete="name"
              @input="fieldErrors.fullName = ''"
            />
            <small v-if="fieldErrors.fullName" class="field-error">{{ fieldErrors.fullName }}</small>
          </label>

          <label class="field">
            <span>Telefone</span>
            <input
              :value="checkoutForm.phone"
              type="tel"
              placeholder="(00) 00000-0000"
              autocomplete="tel"
              @input="handlePhoneInput"
            />
            <small v-if="fieldErrors.phone" class="field-error">{{ fieldErrors.phone }}</small>
          </label>

          <button type="submit" class="primary-button" :disabled="isSubmitting">
            {{ isSubmitting ? 'Confirmando...' : 'Confirmar participacao' }}
          </button>
        </form>
      </section>
    </template>
  </main>
</template>

<style scoped>
.public-list-detail-page {
  min-height: 100vh;
  display: grid;
  gap: 1rem;
  padding: 1rem;
  background:
    radial-gradient(circle at top left, rgba(222, 235, 247, 0.74), transparent 25%),
    linear-gradient(180deg, #fcfdfd 0%, #f4f7fb 100%);
}

.hero-card,
.summary-card,
.checkout-card,
.item-card,
.state-card {
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.hero-card {
  display: grid;
  gap: 1rem;
  padding: 1.25rem;
}

.hero-copy,
.checkout-copy,
.item-copy,
.summary-list,
.items-grid,
.content-grid,
.checkout-grid {
  display: grid;
  gap: 1rem;
}

.ghost-link,
.primary-link {
  width: fit-content;
  text-decoration: none;
}

.ghost-link {
  color: #195fa7;
  font-weight: 600;
}

.primary-link {
  color: #f8fbff;
}

.eyebrow,
.summary-label {
  margin: 0;
  color: #195fa7;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  color: var(--color-ink);
  font-size: clamp(1.9rem, 7vw, 2.8rem);
  line-height: 1.04;
}

.hero-copy p:last-child,
.checkout-copy p,
.item-copy p,
.summary-item p,
.state-card p {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.65;
}

.hero-meta,
.item-meta,
.quantity-control,
.summary-header,
.summary-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.period-chip,
.step-chip,
.summary-pill {
  width: fit-content;
  padding: 0.38rem 0.68rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
}

.period-chip {
  background: rgba(25, 95, 167, 0.08);
  color: #195fa7;
}

.step-chip {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.summary-pill {
  background: rgba(25, 95, 167, 0.08);
  color: #195fa7;
}

.items-grid {
  align-content: start;
}

.item-card {
  display: grid;
  gap: 0.9rem;
  padding: 1rem;
}

.item-media {
  overflow: hidden;
  border-radius: 1.15rem;
  background: rgba(25, 95, 167, 0.08);
}

.item-image,
.item-placeholder {
  width: 100%;
  aspect-ratio: 16 / 10;
}

.item-image {
  display: block;
  object-fit: cover;
}

.item-placeholder {
  display: grid;
  place-items: center;
}

.item-placeholder span {
  color: #195fa7;
  font-size: 2rem;
  font-weight: 800;
  text-transform: uppercase;
}

.item-copy strong,
.checkout-copy strong,
.summary-header strong,
.summary-item strong {
  color: var(--color-ink);
}

.item-meta span,
.item-meta small,
.summary-item span {
  color: var(--color-muted);
  font-size: 0.88rem;
}

.quantity-control {
  justify-content: start;
}

.quantity-button,
.quantity-value {
  min-width: 2.6rem;
  height: 2.6rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.95rem;
}

.quantity-button {
  border: 1px solid rgba(30, 63, 107, 0.12);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
  font: inherit;
  font-size: 1.15rem;
  font-weight: 700;
  cursor: pointer;
}

.quantity-button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.quantity-value {
  color: var(--color-ink);
  font-size: 1rem;
}

.summary-card,
.checkout-card {
  display: grid;
  gap: 1rem;
  padding: 1.15rem;
}

.summary-empty {
  padding: 1rem;
  border: 1px dashed rgba(30, 63, 107, 0.16);
  border-radius: 1rem;
  color: var(--color-muted);
  text-align: center;
}

.field {
  display: grid;
  gap: 0.48rem;
}

.field span {
  color: var(--color-ink);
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
  color: var(--color-ink);
  font: inherit;
}

input:focus {
  outline: none;
  border-color: rgba(25, 95, 167, 0.56);
  box-shadow: 0 0 0 4px rgba(25, 95, 167, 0.12);
}

.field-error {
  color: #97362f;
  font-size: 0.84rem;
  line-height: 1.5;
}

.feedback-message {
  margin: 0;
  padding: 0.95rem 1rem;
  border: 1px solid rgba(181, 54, 44, 0.16);
  border-radius: 1rem;
  background: rgba(181, 54, 44, 0.08);
  color: #97362f;
  line-height: 1.6;
}

.state-card {
  display: grid;
  gap: 0.5rem;
  padding: 2rem 1.25rem;
  text-align: center;
}

.state-card strong {
  color: var(--color-ink);
}

.primary-button,
.secondary-button,
.primary-link {
  min-height: 3.2rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.9rem 1.1rem;
  border: none;
  border-radius: 1rem;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.primary-button,
.primary-link {
  background: #195fa7;
  color: #f8fbff;
}

.secondary-button {
  border: 1px solid rgba(30, 63, 107, 0.12);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

.primary-button:disabled {
  opacity: 0.72;
  cursor: wait;
}

@media (min-width: 900px) {
  .public-list-detail-page {
    padding: 2rem;
  }

  .hero-card {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
  }

  .content-grid {
    grid-template-columns: minmax(0, 1.6fr) minmax(320px, 0.9fr);
    align-items: start;
  }

  .checkout-grid {
    grid-template-columns: minmax(320px, 0.9fr) minmax(0, 1.1fr);
    align-items: start;
  }

  .items-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
