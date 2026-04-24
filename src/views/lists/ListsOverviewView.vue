<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import {
  addListItem,
  createList,
  deleteListItem,
  getListById,
  getListItemParticipants,
  getLists,
  getListSubmissions,
  getListTrackingById,
  updateList,
  updateListItem,
  uploadListItemImage,
} from '@/api/lists'
import { getPublicListById } from '@/api/publicLists'
import ListFloatingFeedback from '@/components/lists/ListFloatingFeedback.vue'
import ListFormModal from '@/components/lists/ListFormModal.vue'
import ListItemParticipantsModal from '@/components/lists/ListItemParticipantsModal.vue'
import ListTrackingModal from '@/components/lists/ListTrackingModal.vue'

const lists = ref([])
const isLoading = ref(false)
const isSavingForm = ref(false)
const loadingDetailsId = ref(null)
const activeActionMenuId = ref(null)
const pageFeedback = ref(null)
const formFeedback = ref(null)
const listMetricsById = ref({})
const trackingDetailsById = ref({})

const isFormModalOpen = ref(false)
const formMode = ref('create')
const selectedList = ref(null)

const isTrackingModalOpen = ref(false)
const isTrackingLoading = ref(false)
const selectedTrackingListId = ref(null)

const isParticipantsModalOpen = ref(false)
const isParticipantsLoading = ref(false)
const selectedParticipantsItem = ref(null)
const selectedParticipants = ref([])
const participantsFeedback = ref('')
const loadingParticipantsItemId = ref(null)

let feedbackTimer
let formFeedbackTimer

function normalizeId(value) {
  const normalizedId = Number(value)
  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
}

function hasNumber(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

function toNumber(value) {
  const normalizedValue = Number(value)
  return Number.isFinite(normalizedValue) ? normalizedValue : null
}

function pickFirstNumber(...values) {
  for (const value of values) {
    const normalizedValue = toNumber(value)

    if (normalizedValue !== null) {
      return normalizedValue
    }
  }

  return null
}

function pickFirstText(...values) {
  for (const value of values) {
    const normalizedValue = String(value || '').trim()

    if (normalizedValue) {
      return normalizedValue
    }
  }

  return ''
}

function normalizeListItem(item = {}) {
  return {
    id: normalizeId(item?.id ?? item?.itemId ?? item?.listItemId),
    listId: normalizeId(item?.listId),
    name: pickFirstText(item?.name, item?.itemName) || 'Item sem nome',
    description: pickFirstText(item?.description),
    imageUrl: pickFirstText(item?.imageUrl),
    totalQuantity: pickFirstNumber(item?.totalQuantity, item?.quantityTotal) || 0,
    reservedQuantity: pickFirstNumber(item?.reservedQuantity, item?.quantityReserved),
    availableQuantity: pickFirstNumber(item?.availableQuantity, item?.quantityAvailable),
  }
}

function normalizeBaseList(list = {}) {
  return {
    id: normalizeId(list?.id),
    name: pickFirstText(list?.name) || 'Lista sem nome',
    description: pickFirstText(list?.description),
    startsAt: pickFirstText(list?.startsAt),
    endsAt: pickFirstText(list?.endsAt),
    active: typeof list?.active === 'boolean' ? list.active : true,
    items: Array.isArray(list?.items) ? list.items.map(normalizeListItem) : [],
  }
}

function extractListArray(payload) {
  if (Array.isArray(payload)) {
    return payload
  }

  if (Array.isArray(payload?.content)) {
    return payload.content
  }

  if (Array.isArray(payload?.items) && payload.items.some((entry) => entry?.name || entry?.id)) {
    return payload.items
  }

  return []
}

function normalizeSubmissionCollection(payload) {
  const rawSubmissions = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.submissions)
      ? payload.submissions
      : Array.isArray(payload?.content)
        ? payload.content
        : Array.isArray(payload?.items) &&
            payload.items.some((entry) => Array.isArray(entry?.items))
          ? payload.items
          : []

  return rawSubmissions
    .map((submission, index) => ({
      key: pickFirstText(submission?.submissionId, submission?.id) || `submission-${index}`,
      fullName: pickFirstText(submission?.fullName, submission?.name, submission?.participantName),
      phone: pickFirstText(submission?.phone, submission?.participantPhone),
      confirmedAt:
        submission?.createdAt || submission?.confirmedAt || submission?.submittedAt || '',
      items: Array.isArray(submission?.items)
        ? submission.items
            .map((item, itemIndex) => ({
              key: pickFirstText(item?.id) || `${index}-${itemIndex}`,
              itemId: normalizeId(item?.itemId ?? item?.listItemId ?? item?.id),
              itemName: pickFirstText(item?.itemName, item?.name),
              quantity: pickFirstNumber(item?.quantity, item?.reservedQuantity) || 0,
            }))
            .filter((item) => item.itemId || item.itemName || item.quantity)
        : [],
    }))
    .filter((submission) => submission.fullName || submission.phone || submission.items.length)
}

function uniqueParticipants(participants) {
  const participantMap = new Map()

  participants.forEach((participant, index) => {
    const key =
      participant?.key ||
      [
        participant?.fullName,
        participant?.phone,
        participant?.quantity,
        participant?.confirmedAt,
        index,
      ].join('-')

    participantMap.set(key, {
      key,
      fullName: pickFirstText(participant?.fullName, participant?.name) || 'Participante sem nome',
      phone: pickFirstText(participant?.phone) || 'Telefone nao informado',
      quantity: pickFirstNumber(participant?.quantity, participant?.reservedQuantity) || 0,
      confirmedAt:
        participant?.confirmedAt || participant?.createdAt || participant?.submittedAt || '',
    })
  })

  return [...participantMap.values()]
}

function buildParticipantsFromSubmissions(submissions, itemId) {
  return uniqueParticipants(
    submissions.flatMap((submission) =>
      submission.items
        .filter((item) => item.itemId === itemId)
        .map((item, index) => ({
          key: `${submission.key}-${itemId}-${index}`,
          fullName: submission.fullName,
          phone: submission.phone,
          quantity: item.quantity,
          confirmedAt: submission.confirmedAt,
        })),
    ),
  )
}

function normalizeParticipantsPayload(payload, itemId = null) {
  if (!payload) {
    return []
  }

  if (Array.isArray(payload) && payload.some((entry) => Array.isArray(entry?.items))) {
    return itemId
      ? buildParticipantsFromSubmissions(normalizeSubmissionCollection(payload), itemId)
      : []
  }

  if (Array.isArray(payload)) {
    return uniqueParticipants(payload)
  }

  if (Array.isArray(payload?.participants)) {
    return uniqueParticipants(payload.participants)
  }

  if (Array.isArray(payload?.submissions)) {
    return itemId
      ? buildParticipantsFromSubmissions(normalizeSubmissionCollection(payload.submissions), itemId)
      : []
  }

  if (Array.isArray(payload?.content)) {
    return normalizeParticipantsPayload(payload.content, itemId)
  }

  return []
}

function buildTrackedItem(itemId, sources, listSubmissions) {
  const totalQuantity = pickFirstNumber(...sources.map((source) => source?.totalQuantity)) || 0
  const directParticipants = uniqueParticipants(
    sources.flatMap((source) => normalizeParticipantsPayload(source?.participants, itemId)),
  )
  const submissionParticipants = listSubmissions.length
    ? buildParticipantsFromSubmissions(listSubmissions, itemId)
    : []
  const participants = uniqueParticipants([...directParticipants, ...submissionParticipants])

  const reservedFromParticipants = participants.reduce(
    (accumulator, participant) => accumulator + (participant.quantity || 0),
    0,
  )
  const reservedQuantity =
    pickFirstNumber(
      ...sources.map((source) => source?.reservedQuantity),
      reservedFromParticipants,
    ) || 0
  const availableQuantity =
    pickFirstNumber(...sources.map((source) => source?.availableQuantity)) ??
    Math.max(totalQuantity - reservedQuantity, 0)
  const progressPercent =
    totalQuantity > 0 ? Math.min(Math.round((reservedQuantity / totalQuantity) * 100), 100) : 0
  const progressDataAvailable =
    sources.some(
      (source) =>
        hasNumber(toNumber(source?.reservedQuantity)) ||
        hasNumber(toNumber(source?.availableQuantity)),
    ) || participants.length > 0

  return {
    id: itemId,
    localKey: `tracked-item-${itemId || Math.random()}`,
    listId: normalizeId(sources.find((source) => source?.listId)?.listId),
    name: pickFirstText(...sources.map((source) => source?.name)) || 'Item sem nome',
    description: pickFirstText(...sources.map((source) => source?.description)),
    imageUrl: pickFirstText(...sources.map((source) => source?.imageUrl)),
    totalQuantity,
    reservedQuantity,
    availableQuantity,
    progressPercent,
    progressDataAvailable,
    participants,
  }
}

function mergeTrackedList(
  baseList,
  trackingPayload = null,
  publicPayload = null,
  submissionsPayload = null,
) {
  const base = normalizeBaseList(baseList)
  const trackingList = trackingPayload ? normalizeBaseList(trackingPayload) : null
  const publicList = publicPayload
    ? {
        ...normalizeBaseList(publicPayload),
        items: extractListArray(publicPayload?.items || publicPayload).map(normalizeListItem),
      }
    : null
  const listSubmissions = normalizeSubmissionCollection(submissionsPayload)
  const allItemSources = [base.items, trackingList?.items || [], publicList?.items || []]
  const itemIds = [
    ...new Set(
      allItemSources
        .flat()
        .map((item) => item?.id)
        .filter(Boolean),
    ),
  ]
  const items = itemIds.map((itemId) =>
    buildTrackedItem(
      itemId,
      allItemSources.flat().filter((item) => item?.id === itemId),
      listSubmissions,
    ),
  )
  const totalQuantity = items.reduce((accumulator, item) => accumulator + item.totalQuantity, 0)
  const reservedQuantity = items.reduce(
    (accumulator, item) => accumulator + item.reservedQuantity,
    0,
  )
  const availableQuantity = items.reduce(
    (accumulator, item) => accumulator + item.availableQuantity,
    0,
  )
  const progressPercent =
    totalQuantity > 0 ? Math.min(Math.round((reservedQuantity / totalQuantity) * 100), 100) : 0
  const uniqueParticipantKeys = new Set(
    items.flatMap((item) =>
      item.participants.map((participant) => `${participant.fullName}-${participant.phone}`),
    ),
  )
  const totalParticipants =
    pickFirstNumber(
      trackingPayload?.totalParticipants,
      trackingPayload?.participantCount,
      submissionsPayload?.totalParticipants,
    ) || uniqueParticipantKeys.size
  const progressDataAvailable =
    items.some((item) => item.progressDataAvailable) ||
    hasNumber(toNumber(trackingPayload?.reservedQuantity)) ||
    hasNumber(toNumber(trackingPayload?.availableQuantity))

  return {
    ...base,
    items,
    totalQuantity,
    reservedQuantity,
    availableQuantity,
    progressPercent,
    totalParticipants,
    progressDataAvailable,
    participantsDataAvailable:
      listSubmissions.length > 0 || items.some((item) => item.participants.length > 0),
    participantsNotice:
      listSubmissions.length > 0 || items.some((item) => item.participants.length > 0)
        ? ''
        : 'Os participantes por item serao exibidos automaticamente assim que o backend administrativo disponibilizar esta consulta.',
    rawSubmissions: listSubmissions,
  }
}

function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage
}

function clearFeedback(scope = 'page') {
  if (scope === 'form') {
    window.clearTimeout(formFeedbackTimer)
    formFeedback.value = null
    return
  }

  window.clearTimeout(feedbackTimer)
  pageFeedback.value = null
}

function setFeedback(scope, type, text, timeout = 4000) {
  if (scope === 'form') {
    formFeedback.value = { type, text }
    window.clearTimeout(formFeedbackTimer)
    formFeedbackTimer = window.setTimeout(() => {
      formFeedback.value = null
    }, timeout)
    return
  }

  pageFeedback.value = { type, text }
  window.clearTimeout(feedbackTimer)
  feedbackTimer = window.setTimeout(() => {
    pageFeedback.value = null
  }, timeout)
}

function formatDateTime(value) {
  if (!value) {
    return '-'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return String(value)
  }

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatPeriod(list) {
  return `${formatDateTime(list?.startsAt)} ate ${formatDateTime(list?.endsAt)}`
}

function summarizeDescription(value) {
  const text = String(value || '').trim()

  if (!text) {
    return 'Sem descricao informada.'
  }

  if (text.length <= 96) {
    return text
  }

  return `${text.slice(0, 93)}...`
}

function buildListPayload(payload) {
  return {
    name: payload.name.trim(),
    description: payload.description.trim() || null,
    startsAt: payload.startsAt,
    endsAt: payload.endsAt,
    active: payload.active,
  }
}

function buildItemPayload(item) {
  return {
    name: item.name.trim(),
    description: item.description.trim() || null,
    imageUrl: item.imageUrl === '' ? '' : item.imageUrl || null,
    totalQuantity: Number(item.totalQuantity),
  }
}

async function fetchLists() {
  isLoading.value = true
  activeActionMenuId.value = null

  try {
    const data = await getLists()
    const normalizedLists = extractListArray(data).map(normalizeBaseList)

    lists.value = normalizedLists
    await hydrateListMetrics(normalizedLists)
  } catch (error) {
    setFeedback('page', 'error', getErrorMessage(error, 'Nao foi possivel carregar as listas.'))
  } finally {
    isLoading.value = false
  }
}

async function hydrateListMetrics(listRecords) {
  const results = await Promise.allSettled(
    listRecords.map(async (list) => {
      const [trackingResult, publicResult, submissionsResult] = await Promise.allSettled([
        getListTrackingById(list.id),
        getPublicListById(list.id),
        getListSubmissions(list.id),
      ])

      return mergeTrackedList(
        list,
        trackingResult.status === 'fulfilled' ? trackingResult.value : null,
        publicResult.status === 'fulfilled' ? publicResult.value : null,
        submissionsResult.status === 'fulfilled' ? submissionsResult.value : null,
      )
    }),
  )

  const nextMetricsById = {}

  results.forEach((result) => {
    if (result.status === 'fulfilled' && result.value?.id) {
      nextMetricsById[result.value.id] = result.value
    }
  })

  listMetricsById.value = nextMetricsById
}

async function loadTrackingDetails(listId, { refresh = false } = {}) {
  if (!refresh && trackingDetailsById.value[listId]) {
    return trackingDetailsById.value[listId]
  }

  const [adminResult, trackingResult, publicResult, submissionsResult] = await Promise.allSettled([
    getListById(listId),
    getListTrackingById(listId),
    getPublicListById(listId),
    getListSubmissions(listId),
  ])

  if (adminResult.status !== 'fulfilled') {
    throw adminResult.reason
  }

  const mergedTracking = mergeTrackedList(
    adminResult.value,
    trackingResult.status === 'fulfilled' ? trackingResult.value : null,
    publicResult.status === 'fulfilled' ? publicResult.value : null,
    submissionsResult.status === 'fulfilled' ? submissionsResult.value : null,
  )

  trackingDetailsById.value = {
    ...trackingDetailsById.value,
    [listId]: mergedTracking,
  }
  listMetricsById.value = {
    ...listMetricsById.value,
    [listId]: mergedTracking,
  }

  return mergedTracking
}

function openCreateModal() {
  clearFeedback('form')
  formMode.value = 'create'
  selectedList.value = null
  isFormModalOpen.value = true
}

async function openEditModal(list) {
  activeActionMenuId.value = null
  loadingDetailsId.value = list.id

  try {
    const data = await getListById(list.id)
    selectedList.value = normalizeBaseList(data)
    formMode.value = 'edit'
    clearFeedback('form')
    isFormModalOpen.value = true
  } catch (error) {
    setFeedback('page', 'error', getErrorMessage(error, 'Nao foi possivel carregar a lista.'))
  } finally {
    loadingDetailsId.value = null
  }
}

function closeFormModal() {
  clearFeedback('form')
  isFormModalOpen.value = false
  selectedList.value = null
}

async function syncListItems(listId, nextItems, previousItems = []) {
  const nextExistingIds = new Set(
    nextItems.filter((item) => item?.id).map((item) => Number(item.id)),
  )

  for (const previousItem of previousItems) {
    if (previousItem?.id && !nextExistingIds.has(Number(previousItem.id))) {
      await deleteListItem(previousItem.id)
    }
  }

  for (const item of nextItems) {
    if (item.id) {
      await updateListItem(item.id, buildItemPayload(item))

      if (item.file instanceof File) {
        await uploadListItemImage(item.id, item.file)
      }

      continue
    }

    const updatedList = normalizeBaseList(await addListItem(listId, buildItemPayload(item)))
    const createdItem = [...updatedList.items]
      .sort((left, right) => Number(left.id) - Number(right.id))
      .at(-1)

    if (createdItem?.id && item.file instanceof File) {
      await uploadListItemImage(createdItem.id, item.file)
    }
  }
}

async function handleSaveList(payload) {
  isSavingForm.value = true

  try {
    const listPayload = buildListPayload(payload)
    const normalizedItems = Array.isArray(payload.items) ? payload.items : []
    const previousItems = Array.isArray(selectedList.value?.items) ? selectedList.value.items : []

    if (formMode.value === 'create') {
      const createdList = normalizeBaseList(await createList(listPayload))
      await syncListItems(createdList.id, normalizedItems, [])
      setFeedback('page', 'success', 'Lista criada com sucesso.')
    } else {
      await updateList(selectedList.value.id, listPayload)
      await syncListItems(selectedList.value.id, normalizedItems, previousItems)
      setFeedback('page', 'success', 'Lista atualizada com sucesso.')
    }

    clearFeedback('form')
    trackingDetailsById.value = {}
    listMetricsById.value = {}
    closeFormModal()
    await fetchLists()
  } catch (error) {
    setFeedback('form', 'error', getErrorMessage(error, 'Nao foi possivel salvar a lista.'), 4800)
  } finally {
    isSavingForm.value = false
  }
}

async function openTrackingModal(list) {
  activeActionMenuId.value = null
  isTrackingModalOpen.value = true
  isTrackingLoading.value = true
  selectedTrackingListId.value = list.id

  try {
    await loadTrackingDetails(list.id)
  } catch (error) {
    setFeedback(
      'page',
      'error',
      getErrorMessage(error, 'Nao foi possivel carregar o acompanhamento da lista.'),
    )
    isTrackingModalOpen.value = false
    selectedTrackingListId.value = null
  } finally {
    isTrackingLoading.value = false
  }
}

function closeTrackingModal() {
  isTrackingModalOpen.value = false
  selectedTrackingListId.value = null
  closeParticipantsModal()
}

function closeParticipantsModal() {
  isParticipantsModalOpen.value = false
  selectedParticipantsItem.value = null
  selectedParticipants.value = []
  participantsFeedback.value = ''
  loadingParticipantsItemId.value = null
  isParticipantsLoading.value = false
}

async function openParticipantsModal(item) {
  if (!selectedTrackingList.value?.id || !item?.id) {
    return
  }

  selectedParticipantsItem.value = item
  selectedParticipants.value = item.participants || []
  participantsFeedback.value = ''
  isParticipantsModalOpen.value = true

  if (item.participants?.length) {
    return
  }

  isParticipantsLoading.value = true
  loadingParticipantsItemId.value = item.id

  try {
    const directParticipantsResponse = await getListItemParticipants(
      selectedTrackingList.value.id,
      item.id,
    )
    const directParticipants = normalizeParticipantsPayload(directParticipantsResponse, item.id)

    if (directParticipants.length) {
      selectedParticipants.value = directParticipants
      updateCachedItemParticipants(item.id, directParticipants)
      return
    }

    if (directParticipantsResponse !== null) {
      selectedParticipants.value = []
      updateCachedItemParticipants(item.id, [])
      return
    }

    const cachedSubmissions =
      trackingDetailsById.value[selectedTrackingList.value.id]?.rawSubmissions || []
    const participantsFromSubmissions = cachedSubmissions.length
      ? buildParticipantsFromSubmissions(cachedSubmissions, item.id)
      : []

    if (participantsFromSubmissions.length) {
      selectedParticipants.value = participantsFromSubmissions
      updateCachedItemParticipants(item.id, participantsFromSubmissions)
      return
    }

    participantsFeedback.value =
      'Os dados nominais de participantes deste item ainda nao foram disponibilizados pelo endpoint administrativo atual.'
  } catch (error) {
    participantsFeedback.value = getErrorMessage(
      error,
      'Nao foi possivel carregar os participantes deste item.',
    )
  } finally {
    isParticipantsLoading.value = false
    loadingParticipantsItemId.value = null
  }
}

function updateCachedItemParticipants(itemId, participants) {
  const listId = selectedTrackingList.value?.id

  if (!listId || !trackingDetailsById.value[listId]) {
    return
  }

  const nextTrackedList = {
    ...trackingDetailsById.value[listId],
    items: trackingDetailsById.value[listId].items.map((item) =>
      item.id === itemId
        ? {
            ...item,
            participants,
          }
        : item,
    ),
  }

  trackingDetailsById.value = {
    ...trackingDetailsById.value,
    [listId]: nextTrackedList,
  }
  listMetricsById.value = {
    ...listMetricsById.value,
    [listId]: nextTrackedList,
  }
}

function openEditFromTracking(list) {
  closeTrackingModal()
  openEditModal(list)
}

function toggleActionMenu(listId) {
  activeActionMenuId.value = activeActionMenuId.value === listId ? null : listId
}

function closeActionMenuOnOutsideClick(event) {
  const target = event.target

  if (!(target instanceof Element)) {
    return
  }

  if (!target.closest('.list-card-actions')) {
    activeActionMenuId.value = null
  }
}

const resultsLabel = computed(
  () =>
    `${lists.value.length} ${lists.value.length === 1 ? 'lista encontrada' : 'listas encontradas'}`,
)

const decoratedLists = computed(() =>
  lists.value.map((list) => ({
    ...list,
    tracking: listMetricsById.value[list.id] || null,
  })),
)

const selectedTrackingList = computed(() =>
  selectedTrackingListId.value
    ? trackingDetailsById.value[selectedTrackingListId.value] || null
    : null,
)

onMounted(() => {
  fetchLists()
  window.addEventListener('click', closeActionMenuOnOutsideClick)
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
  window.clearTimeout(formFeedbackTimer)
  window.removeEventListener('click', closeActionMenuOnOutsideClick)
})
</script>

<template>
  <section class="lists-page">
    <ListFloatingFeedback :feedback="pageFeedback" @close="clearFeedback('page')" />

    <div class="page-actions">
      <button type="button" class="primary-button" @click="openCreateModal">Nova lista</button>
    </div>

    <section class="results-card">
      <div class="results-toolbar">
        <strong>{{ resultsLabel }}</strong>
      </div>

      <div v-if="isLoading" class="empty-state">
        <strong>Carregando listas...</strong>
        <p>Estamos buscando os dados atualizados da base.</p>
      </div>

      <div v-else-if="!lists.length" class="empty-state">
        <strong>Nenhuma lista encontrada</strong>
        <p>Cadastre uma nova lista para comecar a acompanhar as participacoes do modulo.</p>
      </div>

      <div v-else class="lists-grid">
        <article v-for="list in decoratedLists" :key="list.id" class="list-card">
          <div class="list-card-top">
            <div class="list-card-copy">
              <strong>{{ list.name }}</strong>
              <p>{{ summarizeDescription(list.description) }}</p>
            </div>

            <div class="list-card-actions">
              <button
                type="button"
                class="icon-action-button"
                :aria-expanded="activeActionMenuId === list.id ? 'true' : 'false'"
                @click.stop="toggleActionMenu(list.id)"
              >
                &#8942;
              </button>

              <div v-if="activeActionMenuId === list.id" class="action-menu">
                <button
                  type="button"
                  class="action-menu-item"
                  :disabled="loadingDetailsId === list.id"
                  @click="openEditModal(list)"
                >
                  {{ loadingDetailsId === list.id ? 'Abrindo...' : 'Editar' }}
                </button>
              </div>
            </div>
          </div>

          <div class="list-card-body">
            <div class="compact-info-row">
              <div class="detail-item">
                <span class="detail-label">Periodo</span>
                <p>{{ formatPeriod(list) }}</p>
              </div>

              <span class="status-badge" :class="list.active ? 'is-active' : 'is-inactive'">
                {{ list.active ? 'Ativa' : 'Inativa' }}
              </span>
            </div>

            <div class="progress-compact">
              <div class="progress-inline">
                <strong>
                  {{
                    list.tracking?.progressDataAvailable
                      ? `${list.tracking.progressPercent}% preenchida`
                      : 'Sem progresso'
                  }}
                </strong>
                <span>
                  {{
                    list.tracking?.progressDataAvailable
                      ? `${list.tracking.reservedQuantity} de ${list.tracking.totalQuantity} reservados`
                      : `${list.items.length} item(ns) cadastrados`
                  }}
                </span>
              </div>

              <div class="progress-track compact-track" aria-hidden="true">
                <span
                  class="progress-bar"
                  :style="{
                    width: `${list.tracking?.progressDataAvailable ? list.tracking.progressPercent : 0}%`,
                  }"
                ></span>
              </div>
            </div>
          </div>

          <div class="list-card-footer">
            <span class="meta-badge">
              {{
                list.tracking?.progressDataAvailable
                  ? `${list.tracking.availableQuantity} disponiveis`
                  : `${list.items.length} item(ns)`
              }}
            </span>

            <button
              type="button"
              class="secondary-button compact-action-button"
              @click="openTrackingModal(list)"
            >
              Ver acompanhamento
            </button>
          </div>
        </article>
      </div>
    </section>

    <ListFormModal
      :is-open="isFormModalOpen"
      :mode="formMode"
      :list="selectedList"
      :saving="isSavingForm"
      :feedback="formFeedback"
      @close="closeFormModal"
      @dismiss-feedback="clearFeedback('form')"
      @save="handleSaveList"
    />

    <ListTrackingModal
      :is-open="isTrackingModalOpen"
      :list="selectedTrackingList"
      :loading="isTrackingLoading"
      :loading-participants-item-id="loadingParticipantsItemId"
      @close="closeTrackingModal"
      @edit="openEditFromTracking"
      @participants="openParticipantsModal"
    />

    <ListItemParticipantsModal
      :is-open="isParticipantsModalOpen"
      :item="selectedParticipantsItem"
      :participants="selectedParticipants"
      :loading="isParticipantsLoading"
      :feedback="participantsFeedback"
      @close="closeParticipantsModal"
    />
  </section>
</template>

<style scoped>
.lists-page {
  display: grid;
  gap: 0.85rem;
}

.page-actions,
.results-toolbar,
.list-card-top,
.compact-info-row,
.progress-inline {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 0.75rem;
}

.page-actions {
  justify-content: end;
}

.results-card {
  display: grid;
  gap: 0.85rem;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 1.35rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 16px 34px rgba(24, 33, 52, 0.05);
}

.results-toolbar strong {
  color: var(--color-ink);
  font-size: 0.98rem;
}

.lists-grid {
  display: grid;
  gap: 0.7rem;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
}

.list-card {
  position: relative;
  display: grid;
  gap: 0.62rem;
  padding: 0.82rem 0.88rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: #ffffff;
  box-shadow: 0 8px 20px rgba(24, 33, 52, 0.04);
}

.list-card-copy,
.list-card-body,
.detail-item,
.progress-compact {
  display: grid;
  gap: 0.22rem;
}

.list-card-copy {
  min-width: 0;
  padding-right: 2rem;
}

.list-card-copy strong {
  color: var(--color-ink);
  font-size: 0.96rem;
  line-height: 1.2;
}

.list-card-copy p,
.detail-item p,
.progress-inline span {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.84rem;
  line-height: 1.4;
}

.list-card-copy p {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.detail-label {
  color: var(--color-muted);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.compact-info-row {
  align-items: end;
}

.progress-inline {
  align-items: center;
}

.progress-inline strong {
  color: var(--color-ink);
  font-size: 0.84rem;
  line-height: 1.2;
}

.progress-track {
  width: 100%;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(25, 95, 167, 0.08);
}

.compact-track {
  height: 0.34rem;
}

.progress-bar {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #195fa7 0%, #3f8bd5 100%);
}

.list-card-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: center;
  justify-content: space-between;
}

.list-card-actions {
  position: absolute;
  top: 0.68rem;
  right: 0.68rem;
}

.icon-action-button {
  width: 1.65rem;
  min-width: 1.65rem;
  height: 1.65rem;
  padding: 0;
  border: 1px solid rgba(30, 63, 107, 0.12);
  border-radius: 0.62rem;
  background: rgba(255, 255, 255, 0.94);
  color: var(--color-muted);
  font-size: 0.76rem;
  line-height: 1;
}

.icon-action-button:hover:not(:disabled) {
  border-color: rgba(25, 95, 167, 0.18);
  background: rgba(240, 247, 255, 0.9);
  color: var(--color-ink);
  transform: none;
}

.action-menu {
  position: absolute;
  top: calc(100% + 0.35rem);
  right: 0;
  z-index: 2;
  min-width: 9rem;
  display: grid;
  padding: 0.24rem;
  border: 1px solid rgba(30, 63, 107, 0.12);
  border-radius: 0.85rem;
  background: rgba(255, 255, 255, 0.99);
  box-shadow: 0 14px 28px rgba(24, 33, 52, 0.1);
}

.action-menu-item {
  padding: 0.62rem 0.74rem;
  border: none;
  border-radius: 0.68rem;
  background: transparent;
  color: var(--color-ink);
  font: inherit;
  font-size: 0.88rem;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}

.action-menu-item:hover:not(:disabled) {
  background: rgba(25, 95, 167, 0.08);
  transform: none;
}

.status-badge,
.meta-badge {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  padding: 0.24rem 0.5rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
}

.status-badge.is-active {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.status-badge.is-inactive {
  background: rgba(181, 54, 44, 0.12);
  color: #9f2f29;
}

.meta-badge {
  background: rgba(25, 95, 167, 0.08);
  color: #195fa7;
}

.empty-state {
  display: grid;
  gap: 0.45rem;
  padding: 1.5rem 0.95rem;
  border: 1px dashed var(--color-border);
  border-radius: 1rem;
  text-align: center;
}

.empty-state strong {
  color: var(--color-ink);
}

.empty-state p {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.55;
}

button {
  padding: 0.72rem 1rem;
  border: none;
  border-radius: 999px;
  background: #195fa7;
  color: #f8fbff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;
}

button:hover:not(:disabled) {
  transform: translateY(-1px);
}

button:disabled {
  opacity: 0.7;
  cursor: wait;
}

.primary-button {
  background: #195fa7;
}

.secondary-button {
  border: 1px solid rgba(30, 63, 107, 0.12);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

.compact-action-button {
  padding: 0.58rem 0.9rem;
  font-size: 0.84rem;
}

@media (max-width: 760px) {
  .page-actions {
    justify-content: stretch;
  }

  .page-actions > .primary-button {
    width: 100%;
  }

  .results-card {
    padding: 0.82rem;
    border-radius: 1.1rem;
  }

  .lists-grid {
    grid-template-columns: 1fr;
    gap: 0.62rem;
  }

  .list-card {
    gap: 0.55rem;
    padding: 0.72rem 0.76rem;
    border-radius: 0.92rem;
  }

  .list-card-copy {
    padding-right: 1.85rem;
  }

  .list-card-copy strong {
    font-size: 0.92rem;
  }

  .list-card-copy p,
  .detail-item p,
  .progress-inline span {
    font-size: 0.8rem;
  }

  .detail-label {
    font-size: 0.64rem;
  }

  .progress-inline {
    gap: 0.35rem;
    flex-direction: column;
    align-items: start;
  }

  .compact-info-row {
    align-items: start;
    gap: 0.45rem;
  }

  .list-card-footer {
    gap: 0.35rem;
    align-items: stretch;
  }

  .compact-action-button {
    width: 100%;
    padding: 0.56rem 0.86rem;
    font-size: 0.82rem;
  }
}

@media (min-width: 1180px) {
  .lists-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
