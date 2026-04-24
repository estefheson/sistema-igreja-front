<template>
  <RouterView />
</template>

<style>
:root {
  color-scheme: light;
  --color-background: #f4efe7;
  --color-surface: #fffaf4;
  --color-surface-alt: #f0e8dc;
  --color-border: rgba(77, 58, 44, 0.14);
  --color-ink: #1f2937;
  --color-muted: #5b6472;
  --color-accent: #b8673c;
  --font-family-base: 'Aptos', 'Segoe UI', sans-serif;
}

* {
  box-sizing: border-box;
}

html {
  font-family: var(--font-family-base);
  background:
    radial-gradient(circle at top, rgba(255, 215, 175, 0.35), transparent 30%),
    linear-gradient(180deg, #fbf7f1 0%, var(--color-background) 100%);
}

body {
  margin: 0;
  color: var(--color-ink);
  background: transparent;
}

button,
input,
textarea,
select {
  font: inherit;
}

a {
  color: inherit;
}

#app {
  min-height: 100vh;
}
</style>
