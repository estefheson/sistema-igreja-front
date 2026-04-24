<template>
  <section class="users-view">
    <header class="page-header">
      <p class="eyebrow">Gestão</p>
      <h1>Users</h1>
      <p class="description">
        Esta tela está pronta para receber listagem, formulário e ações de CRUD consumindo o
        backend autenticado.
      </p>
    </header>

    <article class="placeholder-card">
      <h2>Próximos passos sugeridos</h2>
      <ul>
        <li>Criar serviço em `src/api` para endpoints de usuários.</li>
        <li>Buscar dados com o token JWT enviado automaticamente pelo interceptor.</li>
        <li>Adicionar tabela, paginação e formulário conforme as regras do backend.</li>
      </ul>
    </article>
  </section>
</template>

<style scoped>
.users-view {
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

h1,
h2 {
  margin: 0;
  color: var(--color-ink);
}

.description,
li {
  color: var(--color-muted);
  line-height: 1.7;
}

.description,
ul {
  margin: 0;
}

.placeholder-card {
  padding: 1.5rem;
  border: 1px solid var(--color-border);
  border-radius: 1.25rem;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 20px 45px rgba(24, 33, 52, 0.08);
}

ul {
  padding-left: 1.25rem;
}
</style>
