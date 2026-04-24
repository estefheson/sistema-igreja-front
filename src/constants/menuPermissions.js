export const MENU_DEFINITIONS = [
  {
    key: 'DASHBOARD',
    label: 'Dashboard',
    description: 'Visao geral do sistema.',
    group: 'Principal',
    to: '/dashboard',
    routeName: 'dashboard',
  },
  {
    key: 'LISTS',
    label: 'Listas',
    description: 'Acompanhamento do modulo de listas e acesso ao portal publico.',
    group: 'Principal',
    to: '/lists',
    routeName: 'lists',
  },
  {
    key: 'MEMBERS',
    label: 'Membros',
    description: 'Cadastro e gestao de membros.',
    group: 'Principal',
    to: '/members',
    routeName: 'members',
  },
  {
    key: 'MINISTRIES',
    label: 'Ministerios',
    description: 'Gestao de ministerios e vinculos.',
    group: 'Principal',
    to: '/ministries',
    routeName: 'ministries',
  },
  {
    key: 'ROOMS',
    label: 'Ambientes',
    description: 'Cadastro de ambientes disponiveis.',
    group: 'Operacional',
    to: '/rooms',
    routeName: 'rooms',
  },
  {
    key: 'ROOM_RESERVATIONS',
    label: 'Reservar ambientes',
    description: 'Fluxo de reserva de ambientes.',
    group: 'Operacional',
    to: '/reservations/rooms',
    routeName: 'reservation-rooms',
  },
  {
    key: 'RESERVATIONS',
    label: 'Reservas',
    description: 'Gestao das reservas realizadas.',
    group: 'Operacional',
    to: '/reservations',
    routeName: 'reservations',
  },
  {
    key: 'SCHEDULE_NEEDS',
    label: 'Necessidades de escala',
    description: 'Acompanhamento das necessidades de escala.',
    group: 'Operacional',
    to: '/schedule-needs',
    routeName: 'schedule-needs',
  },
  {
    key: 'SERVICE_SCALES',
    label: 'Escalas de servico',
    description: 'Agenda de escalas do liderado.',
    group: 'Minha agenda',
    to: '/service-assignments',
    routeName: 'service-assignments',
  },
  {
    key: 'USERS',
    label: 'Usuarios',
    description: 'Gestao de usuarios e permissoes.',
    group: 'Sistema',
    to: '/users',
    routeName: 'users',
  },
]

const MENU_KEYS = new Set(MENU_DEFINITIONS.map((menu) => menu.key))

export function normalizeMenuPermissionKey(value) {
  const normalizedKey = String(
    value?.menuKey || value?.key || value?.permissionKey || value?.name || value || '',
  )
    .trim()
    .toUpperCase()

  return MENU_KEYS.has(normalizedKey) ? normalizedKey : ''
}

export function normalizeMenuPermissions(payload) {
  const rawPermissions = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.menuKeys)
      ? payload.menuKeys
      : Array.isArray(payload?.permissions)
        ? payload.permissions
        : Array.isArray(payload?.items)
          ? payload.items
          : Array.isArray(payload?.content)
            ? payload.content
            : []

  return [...new Set(rawPermissions.map(normalizeMenuPermissionKey).filter(Boolean))]
}

export function getAllMenuPermissionKeys() {
  return MENU_DEFINITIONS.map((menu) => menu.key)
}

export function getMenuDefinition(menuKey) {
  return MENU_DEFINITIONS.find((menu) => menu.key === normalizeMenuPermissionKey(menuKey)) || null
}

export function buildNavigationGroups(canAccessMenu) {
  const groupedMenus = new Map()

  MENU_DEFINITIONS.forEach((menu) => {
    if (!canAccessMenu(menu.key)) {
      return
    }

    const currentItems = groupedMenus.get(menu.group) || []
    groupedMenus.set(menu.group, [...currentItems, menu])
  })

  return [...groupedMenus.entries()].map(([title, items]) => ({
    title,
    items: items.map((item) => ({
      key: item.key,
      label: item.label,
      description: item.description,
      to: item.to,
      routeName: item.routeName,
    })),
  }))
}

export function getFirstAccessibleMenu(canAccessMenu) {
  return MENU_DEFINITIONS.find((menu) => canAccessMenu(menu.key)) || null
}
