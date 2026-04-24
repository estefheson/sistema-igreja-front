export const MEMBER_DESCRIPTION_MAX_LENGTH = 1000
export const MEMBER_CREATE_DRAFT_KEY = 'member_create_draft'

export function sanitizeDigits(value = '') {
  return String(value).replace(/\D/g, '')
}

export function limitDigits(value = '', maxLength) {
  return sanitizeDigits(value).slice(0, maxLength)
}

export function isValidCpf(value = '') {
  const cpf = limitDigits(value, 11)

  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) {
    return false
  }

  let sum = 0

  for (let index = 0; index < 9; index += 1) {
    sum += Number(cpf[index]) * (10 - index)
  }

  let firstDigit = (sum * 10) % 11

  if (firstDigit === 10) {
    firstDigit = 0
  }

  if (firstDigit !== Number(cpf[9])) {
    return false
  }

  sum = 0

  for (let index = 0; index < 10; index += 1) {
    sum += Number(cpf[index]) * (11 - index)
  }

  let secondDigit = (sum * 10) % 11

  if (secondDigit === 10) {
    secondDigit = 0
  }

  return secondDigit === Number(cpf[10])
}

export function formatPhoneInput(value = '') {
  const digits = limitDigits(value, 11)

  if (!digits) {
    return ''
  }

  if (digits.length <= 2) {
    return `(${digits}`
  }

  if (digits.length <= 7) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  }

  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

export function sanitizePhone(value = '') {
  return limitDigits(value, 11)
}

export function createEmptyMemberForm() {
  return {
    fullName: '',
    cpf: '',
    birthDate: '',
    email: '',
    phone: '',
    membershipStartDate: '',
    description: '',
    active: true,
  }
}

export function normalizeDescription(value = '') {
  return String(value).slice(0, MEMBER_DESCRIPTION_MAX_LENGTH)
}

export function hasMemberFormContent(form) {
  return Boolean(
    form.fullName ||
      form.cpf ||
      form.birthDate ||
      form.email ||
      form.phone ||
      form.membershipStartDate ||
      form.description ||
      form.active === false,
  )
}

export function serializeMemberDraft(form) {
  return {
    fullName: String(form.fullName || ''),
    cpf: limitDigits(form.cpf, 11),
    birthDate: String(form.birthDate || ''),
    email: String(form.email || ''),
    phone: sanitizePhone(form.phone),
    membershipStartDate: String(form.membershipStartDate || ''),
    description: normalizeDescription(form.description),
    active: form.active !== false,
  }
}

export function loadMemberCreateDraft() {
  if (typeof window === 'undefined') {
    return null
  }

  const rawDraft = window.sessionStorage.getItem(MEMBER_CREATE_DRAFT_KEY)

  if (!rawDraft) {
    return null
  }

  try {
    const parsedDraft = JSON.parse(rawDraft)

    return {
      ...createEmptyMemberForm(),
      ...parsedDraft,
      cpf: limitDigits(parsedDraft?.cpf, 11),
      phone: sanitizePhone(parsedDraft?.phone),
      description: normalizeDescription(parsedDraft?.description),
      active: parsedDraft?.active !== false,
    }
  } catch {
    window.sessionStorage.removeItem(MEMBER_CREATE_DRAFT_KEY)
    return null
  }
}

export function saveMemberCreateDraft(form) {
  if (typeof window === 'undefined') {
    return
  }

  window.sessionStorage.setItem(MEMBER_CREATE_DRAFT_KEY, JSON.stringify(serializeMemberDraft(form)))
}

export function clearMemberCreateDraft() {
  if (typeof window === 'undefined') {
    return
  }

  window.sessionStorage.removeItem(MEMBER_CREATE_DRAFT_KEY)
}
