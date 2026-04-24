export function timeToMinutes(value) {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) {
    return null
  }

  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

export function minutesToTime(value) {
  const hours = String(Math.floor(value / 60)).padStart(2, '0')
  const minutes = String(value % 60).padStart(2, '0')
  return `${hours}:${minutes}`
}

export function generateHalfHourTimeOptions(start = '00:00', end = '23:30') {
  const startMinutes = timeToMinutes(start)
  const endMinutes = timeToMinutes(end)

  if (startMinutes === null || endMinutes === null || endMinutes < startMinutes) {
    return []
  }

  const options = []

  for (let current = startMinutes; current <= endMinutes; current += 30) {
    options.push(minutesToTime(current))
  }

  return options
}

export const HALF_HOUR_TIME_OPTIONS = generateHalfHourTimeOptions()
