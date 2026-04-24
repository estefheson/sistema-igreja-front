export function pickFirstTextValue(values = []) {
  const match = values
    .map((value) => String(value || '').trim())
    .find((value) => value.length > 0)

  return match || ''
}

export function normalizeRoomCapacity(roomData) {
  const capacityValue =
    roomData?.capacity ??
    roomData?.maxCapacity ??
    roomData?.maximumCapacity ??
    roomData?.roomCapacity ??
    roomData?.limitCapacity ??
    null

  if (capacityValue === null || capacityValue === undefined || capacityValue === '') {
    return null
  }

  const normalizedCapacity = Number(capacityValue)
  return Number.isFinite(normalizedCapacity) && normalizedCapacity > 0 ? normalizedCapacity : null
}

export function getRoomPhotoUrls(roomData) {
  const rawPhotos = Array.isArray(roomData?.photos)
    ? roomData.photos
    : Array.isArray(roomData?.images)
      ? roomData.images
      : []

  const normalizedPhotos = rawPhotos
    .map((photo, index) => ({
      displayOrder: Number(photo?.displayOrder ?? index),
      url: pickFirstTextValue([
        typeof photo === 'string' ? photo : '',
        photo?.imageUrl,
        photo?.url,
        photo?.src,
        photo?.photoUrl,
      ]),
    }))
    .filter((photo) => photo.url)
    .sort((left, right) => left.displayOrder - right.displayOrder)

  return normalizedPhotos.map((photo) => photo.url)
}

export function getRoomPrimaryImageUrl(roomData) {
  const [firstPhotoUrl = ''] = getRoomPhotoUrls(roomData)

  return pickFirstTextValue([
    roomData?.imageUrl,
    roomData?.photoUrl,
    roomData?.image,
    firstPhotoUrl,
  ])
}

export function getRoomInitials(name) {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)

  if (!words.length) {
    return 'AS'
  }

  return words.map((word) => word[0]?.toUpperCase() || '').join('')
}
