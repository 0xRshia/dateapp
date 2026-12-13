export const placeTypes = ['Restaurant', 'Café', 'Outdoors', 'Arts & culture', 'Activity', 'Other']
export const maxPhotos = 8

export function webLink(value) {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password && url.href.length <= 2048) return url.href
  } catch {
    // Invalid URL.
  }
  return null
}
