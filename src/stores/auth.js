import { defineStore } from 'pinia'

import api from '@/api/axios'
import {
  getAllMenuPermissionKeys,
  getFirstAccessibleMenu,
  normalizeMenuPermissions,
} from '@/constants/menuPermissions'
import { getMyMenuPermissions } from '@/api/users'

const TOKEN_KEY = 'auth_token'
const USER_KEY = 'auth_user'
const MENU_PERMISSIONS_KEY = 'auth_menu_permissions'

function extractRoleName(role) {
  if (typeof role === 'string') {
    return role
  }

  if (role && typeof role === 'object') {
    return role.name || role.authority || role.role || ''
  }

  return ''
}

function normalizeRoles(roles) {
  if (Array.isArray(roles)) {
    return roles
  }

  if (roles) {
    return [roles]
  }

  return []
}

function normalizeUser(user, fallbackUsername = '') {
  if (!user || typeof user !== 'object') {
    return fallbackUsername ? { username: fallbackUsername, roles: [] } : null
  }

  const normalizedUsername =
    user.username || user.login || user.email || user.name || fallbackUsername || ''

  return {
    ...user,
    username: normalizedUsername,
    roles: normalizeRoles(user.roles || user.authorities),
  }
}

function extractUserFromLoginResponse(data, fallbackUsername = '') {
  if (!data || typeof data !== 'object') {
    return normalizeUser(null, fallbackUsername)
  }

  if (data.user && typeof data.user === 'object') {
    return normalizeUser(
      {
        ...data.user,
        roles: data.user.roles || data.user.authorities || data.roles || data.authorities,
      },
      fallbackUsername,
    )
  }

  return normalizeUser(
    {
      username: data.username || data.login || data.email || fallbackUsername,
      roles: data.roles || data.authorities,
    },
    fallbackUsername,
  )
}

function isAdminRole(role) {
  const normalizedRole = String(extractRoleName(role)).trim().toUpperCase()

  return normalizedRole === 'ADMIN' || normalizedRole === 'ROLE_ADMIN'
}

function isMemberRole(role) {
  const normalizedRole = String(extractRoleName(role)).trim().toUpperCase()

  return normalizedRole === 'MEMBER' || normalizedRole === 'ROLE_MEMBER'
}

function isLeaderRole(role) {
  const normalizedRole = String(extractRoleName(role)).trim().toUpperCase()

  return normalizedRole === 'LEADER' || normalizedRole === 'ROLE_LEADER'
}

function normalizeNumericId(value) {
  const normalizedId = Number(value)
  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
}

function getStoredUser() {
  const storedUser = localStorage.getItem(USER_KEY)

  if (!storedUser) {
    return null
  }

  try {
    return normalizeUser(JSON.parse(storedUser))
  } catch {
    localStorage.removeItem(USER_KEY)
    return null
  }
}

function getStoredMenuPermissions() {
  const storedPermissions = localStorage.getItem(MENU_PERMISSIONS_KEY)

  if (!storedPermissions) {
    return []
  }

  try {
    return normalizeMenuPermissions(JSON.parse(storedPermissions))
  } catch {
    localStorage.removeItem(MENU_PERMISSIONS_KEY)
    return []
  }
}

function getDefaultMenuPermissionsForUser(user) {
  const normalizedRoles = normalizeRoles(user?.roles || user?.authorities)

  if (normalizedRoles.some(isLeaderRole)) {
    return [
      'DASHBOARD',
      'MEMBERS',
      'MINISTRIES',
      'ROOM_RESERVATIONS',
      'RESERVATIONS',
      'SCHEDULE_NEEDS',
      'SERVICE_SCALES',
    ]
  }

  if (normalizedRoles.some(isMemberRole)) {
    return ['SERVICE_SCALES', 'RESERVATIONS']
  }

  return []
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem(TOKEN_KEY) || '',
    user: getStoredUser(),
    menuPermissions: getStoredMenuPermissions(),
    menuPermissionsLoaded: Boolean(localStorage.getItem(MENU_PERMISSIONS_KEY)),
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.token),
    isAdmin: (state) => normalizeRoles(state.user?.roles).some(isAdminRole),
    hasLeaderRole: (state) => normalizeRoles(state.user?.roles).some(isLeaderRole),
    memberId: (state) => normalizeNumericId(state.user?.memberId || state.user?.member?.id),
    hasMemberRole: (state) => normalizeRoles(state.user?.roles).some(isMemberRole),
    hasLinkedMember() {
      return Boolean(this.memberId)
    },
    effectiveMenuPermissions(state) {
      if (this.isAdmin) {
        return getAllMenuPermissionKeys()
      }

      if (state.menuPermissionsLoaded) {
        return state.menuPermissions
      }

      return getDefaultMenuPermissionsForUser(state.user)
    },
    defaultAuthorizedPath() {
      const effectivePermissions = new Set(this.effectiveMenuPermissions)
      const firstAccessibleMenu = getFirstAccessibleMenu((menuKey) =>
        this.isAdmin ? true : effectivePermissions.has(String(menuKey).trim().toUpperCase()),
      )
      return firstAccessibleMenu?.to || '/access-denied'
    },
  },
  actions: {
    canAccessMenu(menuKey) {
      if (!menuKey) {
        return true
      }

      if (this.isAdmin) {
        return true
      }

      return this.effectiveMenuPermissions.includes(String(menuKey).trim().toUpperCase())
    },
    setMenuPermissions(menuPermissions, { loaded = true } = {}) {
      this.menuPermissions = normalizeMenuPermissions(menuPermissions)
      this.menuPermissionsLoaded = loaded
      localStorage.setItem(MENU_PERMISSIONS_KEY, JSON.stringify(this.menuPermissions))
    },
    clearMenuPermissions() {
      this.menuPermissions = []
      this.menuPermissionsLoaded = false
      localStorage.removeItem(MENU_PERMISSIONS_KEY)
    },
    async fetchMyMenuPermissions() {
      try {
        const data = await getMyMenuPermissions()
        this.setMenuPermissions(data?.allowedMenus ?? data)
        return this.menuPermissions
      } catch (error) {
        this.setMenuPermissions(getDefaultMenuPermissionsForUser(this.user))
        throw error
      }
    },
    async ensureMenuPermissionsLoaded() {
      if (!this.isAuthenticated) {
        return []
      }

      if (this.menuPermissionsLoaded) {
        return this.menuPermissions
      }

      try {
        return await this.fetchMyMenuPermissions()
      } catch {
        return this.menuPermissions
      }
    },
    async login(username, password) {
      const { data } = await api.post('/api/auth/login', { username, password })
      const token = data?.token || data?.accessToken || data?.jwt

      if (!token) {
        throw new Error('Token JWT não encontrado na resposta do backend.')
      }

      const user = extractUserFromLoginResponse(data, username)

      this.token = token
      this.user = user

      localStorage.setItem(TOKEN_KEY, token)
      localStorage.setItem(USER_KEY, JSON.stringify(user))
      this.setMenuPermissions(data?.menuPermissions || getDefaultMenuPermissionsForUser(user), {
        loaded: true,
      })

      return data
    },
    async changePassword(payload) {
      const { data } = await api.patch('/api/auth/change-password', payload)
      return data
    },
    async forgotPassword(payload) {
      const { data } = await api.post('/api/auth/forgot-password', payload)
      return data
    },
    async resetPassword(payload) {
      const { data } = await api.post('/api/auth/reset-password', payload)
      return data
    },
    logout() {
      this.token = ''
      this.user = null
      this.menuPermissions = []
      this.menuPermissionsLoaded = false

      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
      localStorage.removeItem(MENU_PERMISSIONS_KEY)
    },
  },
})
