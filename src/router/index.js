import { createRouter, createWebHistory } from 'vue-router'

import AdminShellLayout from '@/layouts/AdminShellLayout.vue'
import pinia from '@/stores'
import { useAuthStore } from '@/stores/auth'
import AccessDeniedView from '@/views/AccessDeniedView.vue'
import LoginView from '@/views/auth/LoginView.vue'
import DashboardOverviewView from '@/views/DashboardOverviewView.vue'
import ListsOverviewView from '@/views/lists/ListsOverviewView.vue'
import MembersListView from '@/views/members/MembersCompactListView.vue'
import MinistriesListView from '@/views/ministries/MinistriesCompactListView.vue'
import PublicListConfirmationView from '@/views/public-lists/PublicListConfirmationView.vue'
import PublicListDetailView from '@/views/public-lists/PublicListDetailView.vue'
import PublicListsAvailableView from '@/views/public-lists/PublicListsAvailableView.vue'
import ReservationRoomCalendarView from '@/views/reservations/ReservationRoomCalendarCompactView.vue'
import ReservationRoomDetailPage from '@/views/reservations/ReservationRoomDetailCompactPage.vue'
import ReservationsListView from '@/views/reservations/ReservationsCompactListView.vue'
import ReservationRoomsView from '@/views/reservations/ReservationRoomsCompactView.vue'
import ScheduleAssignmentView from '@/views/schedule-assignments/ScheduleAssignmentCompactView.vue'
import ScheduleNeedsListView from '@/views/schedule-needs/ScheduleNeedsCompactListView.vue'
import ServiceAssignmentsCalendarView from '@/views/service-assignments/ServiceAssignmentsCalendarView.vue'
import RoomsListView from '@/views/rooms/RoomsCompactListView.vue'
import UsersListView from '@/views/users/UsersListView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: '/dashboard',
    },
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: {
        guestOnly: true,
      },
    },
    {
      path: '/listas',
      name: 'public-lists',
      component: PublicListsAvailableView,
      meta: {
        pageLabel: 'Listas disponiveis',
      },
    },
    {
      path: '/listas/:id',
      name: 'public-lists-detail',
      component: PublicListDetailView,
      meta: {
        pageLabel: 'Detalhe da lista',
      },
    },
    {
      path: '/listas/:id/confirmacao',
      name: 'public-lists-confirmation',
      component: PublicListConfirmationView,
      meta: {
        pageLabel: 'Confirmacao da lista',
      },
    },
    {
      path: '/',
      component: AdminShellLayout,
      meta: {
        requiresAuth: true,
      },
      children: [
        {
          path: 'dashboard',
          name: 'dashboard',
          component: DashboardOverviewView,
          meta: {
            menuKey: 'DASHBOARD',
            pageLabel: 'Dashboard',
          },
        },
        {
          path: 'users',
          name: 'users',
          component: UsersListView,
          meta: {
            menuKey: 'USERS',
            pageLabel: 'Usuários',
          },
        },
        {
          path: 'lists',
          name: 'lists',
          component: ListsOverviewView,
          meta: {
            menuKey: 'LISTS',
            pageLabel: 'Listas',
          },
        },
        {
          path: 'members',
          name: 'members',
          component: MembersListView,
          meta: {
            menuKey: 'MEMBERS',
            pageLabel: 'Membros',
          },
        },
        {
          path: 'ministries',
          name: 'ministries',
          component: MinistriesListView,
          meta: {
            menuKey: 'MINISTRIES',
            pageLabel: 'Ministérios',
          },
        },
        {
          path: 'rooms',
          name: 'rooms',
          component: RoomsListView,
          meta: {
            menuKey: 'ROOMS',
            pageLabel: 'Ambientes',
          },
        },
        {
          path: 'reservations',
          name: 'reservations',
          component: ReservationsListView,
          meta: {
            menuKey: 'RESERVATIONS',
            pageLabel: 'Reservas',
          },
        },
        {
          path: 'reservations/rooms',
          name: 'reservation-rooms',
          component: ReservationRoomsView,
          meta: {
            menuKey: 'ROOM_RESERVATIONS',
            pageLabel: 'Reservar ambientes',
          },
        },
        {
          path: 'reservations/rooms/:id',
          name: 'reservation-room-details',
          component: ReservationRoomDetailPage,
          meta: {
            menuKey: 'ROOM_RESERVATIONS',
            pageLabel: 'Ambiente',
          },
        },
        {
          path: 'reservations/rooms/:id/calendar',
          name: 'reservation-room-calendar',
          component: ReservationRoomCalendarView,
          meta: {
            menuKey: 'ROOM_RESERVATIONS',
            pageLabel: 'Disponibilidade',
          },
        },
        {
          path: 'schedule-needs',
          name: 'schedule-needs',
          component: ScheduleNeedsListView,
          meta: {
            menuKey: 'SCHEDULE_NEEDS',
            pageLabel: 'Necessidades de escala',
          },
        },
        {
          path: 'schedule-needs/:id/assignments',
          name: 'schedule-assignments',
          component: ScheduleAssignmentView,
          meta: {
            menuKey: 'SCHEDULE_NEEDS',
            pageLabel: 'Montagem da escala',
          },
        },
        {
          path: 'service-assignments',
          name: 'service-assignments',
          component: ServiceAssignmentsCalendarView,
          meta: {
            menuKey: 'SERVICE_SCALES',
            pageLabel: 'Escalas de serviço',
          },
        },
        {
          path: 'access-denied',
          name: 'access-denied',
          component: AccessDeniedView,
          meta: {
            pageLabel: 'Acesso negado',
          },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/dashboard',
    },
  ],
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore(pinia)

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return {
      name: 'login',
      query: {
        redirect: to.fullPath,
      },
    }
  }

  if (to.meta.guestOnly && authStore.isAuthenticated) {
    await authStore.ensureMenuPermissionsLoaded()

    return authStore.defaultAuthorizedPath
  }

  if (to.meta.requiresAuth) {
    await authStore.ensureMenuPermissionsLoaded()
  }

  if (to.meta.requiresLinkedMember && !authStore.hasLinkedMember) {
    return authStore.defaultAuthorizedPath === to.path
      ? { name: 'access-denied' }
      : authStore.defaultAuthorizedPath
  }

  if (to.meta.menuKey && !authStore.canAccessMenu(to.meta.menuKey)) {
    return authStore.defaultAuthorizedPath === to.path
      ? { name: 'access-denied' }
      : authStore.defaultAuthorizedPath
  }

  return true
})

export default router
