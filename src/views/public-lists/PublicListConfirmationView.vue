<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const submission = ref(null)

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

function loadStoredConfirmation() {
  if (typeof window === 'undefined') {
    return null
  }

  const submissionId = normalizeId(route.query.submissionId)
  const listId = normalizeId(route.params.id)

  const keys = [
    submissionId ? `public-list-confirmation:${submissionId}` : '',
    listId ? `public-list-confirmation:latest:${listId}` : '',
  ].filter(Boolean)

  for (const key of keys) {
    const storedValue = window.sessionStorage.getItem(key)

    if (!storedValue) {
      continue
    }

    try {
      return JSON.parse(storedValue)
    } catch {
      window.sessionStorage.removeItem(key)
    }
  }

  return null
}

const totalConfirmedQuantity = computed(() =>
  Array.isArray(submission.value?.items)
    ? submission.value.items.reduce(
        (accumulator, item) => accumulator + (Number(item?.quantity) || 0),
        0,
      )
    : 0,
)

onMounted(() => {
  submission.value = loadStoredConfirmation()
})
</script>

<template>
  <main class="confirmation-page">
    <section class="confirmation-card">
      <p class="eyebrow">Confirmacao</p>

      <template v-if="submission">
        <h1>Participacao confirmada</h1>
        <p class="lead">
          Obrigado, {{ submission.fullName }}. Sua selecao foi registrada com sucesso nesta lista.
        </p>

        <div class="summary-grid">
          <article class="summary-item">
            <span>Lista</span>
            <strong>{{ submission.listName }}</strong>
          </article>

          <article class="summary-item">
            <span>Telefone</span>
            <strong>{{ submission.phone }}</strong>
          </article>

          <article class="summary-item">
            <span>Confirmado em</span>
            <strong>{{ formatDateTime(submission.createdAt) || 'Agora mesmo' }}</strong>
          </article>

          <article class="summary-item">
            <span>Total de itens</span>
            <strong>{{ totalConfirmedQuantity }}</strong>
          </article>
        </div>

        <section class="items-card">
          <div class="items-header">
            <strong>Itens confirmados</strong>
            <span>{{ submission.items?.length || 0 }} selecionado(s)</span>
          </div>

          <div class="confirmed-list">
            <article
              v-for="item in submission.items"
              :key="item.itemId || item.itemName"
              class="confirmed-item"
            >
              <div>
                <strong>{{ item.itemName }}</strong>
                <p>Quantidade confirmada</p>
              </div>
              <span>{{ item.quantity }}</span>
            </article>
          </div>
        </section>
      </template>

      <template v-else>
        <h1>Confirmacao nao encontrada</h1>
        <p class="lead">
          Nao localizamos uma confirmacao recente para esta lista. Voce pode voltar e fazer uma nova
          selecao normalmente.
        </p>
      </template>

      <div class="actions">
        <RouterLink to="/listas" class="primary-link">Ver listas disponiveis</RouterLink>
        <RouterLink v-if="submission?.listId" :to="`/listas/${submission.listId}`" class="ghost-link">
          Voltar para a lista
        </RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.confirmation-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 1rem;
  background:
    radial-gradient(circle at top left, rgba(222, 235, 247, 0.74), transparent 25%),
    linear-gradient(180deg, #fcfdfd 0%, #f4f7fb 100%);
}

.confirmation-card,
.items-card {
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.confirmation-card {
  width: min(100%, 760px);
  display: grid;
  gap: 1.1rem;
  padding: 1.35rem;
}

.eyebrow {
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
  font-size: clamp(2rem, 7vw, 2.9rem);
  line-height: 1.04;
}

.lead,
.confirmed-item p {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.65;
}

.summary-grid,
.confirmed-list {
  display: grid;
  gap: 0.85rem;
}

.summary-item,
.confirmed-item {
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.9);
}

.summary-item {
  display: grid;
  gap: 0.3rem;
  padding: 1rem;
}

.summary-item span,
.items-header span {
  color: var(--color-muted);
  font-size: 0.84rem;
  font-weight: 600;
}

.summary-item strong,
.confirmed-item strong,
.items-header strong {
  color: var(--color-ink);
}

.items-card {
  display: grid;
  gap: 1rem;
  padding: 1rem;
}

.items-header,
.confirmed-item,
.actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.confirmed-item {
  padding: 0.95rem 1rem;
}

.confirmed-item span {
  width: fit-content;
  min-width: 2.4rem;
  padding: 0.42rem 0.72rem;
  border-radius: 999px;
  background: rgba(25, 95, 167, 0.08);
  color: #195fa7;
  font-size: 0.9rem;
  font-weight: 700;
  text-align: center;
}

.actions {
  flex-wrap: wrap;
}

.primary-link,
.ghost-link {
  min-height: 3.1rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.9rem 1.1rem;
  border-radius: 1rem;
  font-weight: 700;
  text-decoration: none;
}

.primary-link {
  background: #195fa7;
  color: #f8fbff;
}

.ghost-link {
  color: #195fa7;
}

@media (min-width: 760px) {
  .confirmation-page {
    padding: 2rem;
  }

  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
