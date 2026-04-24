<template>
  <section class="dashboard-view">
    <header class="page-header">
      <p class="eyebrow">Painel</p>
      <h1>Dashboard</h1>
      <p class="description">
        Sua autenticação JWT já está conectada. Agora este espaço pode receber cards, gráficos e
        indicadores vindos do backend Spring Boot.
      </p>
    </header>

    <div class="card-grid">
      <article class="summary-card">
        <span class="label">Status da API</span>
        <strong>Pronta para integração</strong>
        <p>Use `src/api/axios.js` para concentrar chamadas autenticadas do CRUD.</p>
      </article>

      <article class="summary-card">
        <span class="label">Autenticação</span>
        <strong>JWT protegido por rota</strong>
        <p>O router bloqueia páginas privadas quando não existe token salvo.</p>
      </article>
    </div>
  </section>
</template>

<style scoped>
.dashboard-view {
  display: grid;
  gap: 1.5rem;
}

.page-header {
  display: grid;
  gap: 0.75rem;
}

.eyebrow {
  margin: 0;
  color: var(--color-accent);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  color: var(--color-ink);
  font-size: clamp(2rem, 4vw, 2.75rem);
}

.description {
  max-width: 52rem;
  margin: 0;
  color: var(--color-muted);
  line-height: 1.7;
}

.card-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
}

.summary-card {
  display: grid;
  gap: 0.75rem;
  padding: 1.5rem;
  border: 1px solid var(--color-border);
  border-radius: 1.25rem;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 20px 45px rgba(24, 33, 52, 0.08);
}

.label {
  color: var(--color-muted);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

strong {
  color: var(--color-ink);
  font-size: 1.1rem;
}

p {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.6;
}
</style>
