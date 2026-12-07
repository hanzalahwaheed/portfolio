export const colorSchemes = ["system", "light", "dark"] as const
export type ColorScheme = (typeof colorSchemes)[number]

const storageKey = "color-scheme"
const darkQuery = "(prefers-color-scheme: dark)"

export const colorSchemeInitScript = `(() => {
  let scheme = "system"
  try {
    scheme = localStorage.getItem("${storageKey}") || scheme
  } catch {}
  const dark = scheme === "dark" || (scheme !== "light" && matchMedia("${darkQuery}").matches)
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light")
})()`

export function readColorScheme(): ColorScheme {
  try {
    const stored = localStorage.getItem(storageKey)
    return colorSchemes.find(scheme => scheme === stored) ?? "system"
  } catch {
    return "system"
  }
}

export function applyColorScheme(scheme: ColorScheme) {
  const dark = scheme === "dark" || (scheme === "system" && window.matchMedia(darkQuery).matches)
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light")
}

const listeners = new Set<() => void>()

function storeColorScheme(scheme: ColorScheme) {
  try {
    localStorage.setItem(storageKey, scheme)
    return true
  } catch {
    return false
  }
}

export function setColorScheme(scheme: ColorScheme) {
  storeColorScheme(scheme)
  applyColorScheme(scheme)
  listeners.forEach(listener => listener())
}

export function subscribeColorScheme(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== storageKey) return
    applyColorScheme(readColorScheme())
    listener()
  }

  listeners.add(listener)
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

export function subscribeSystemColorScheme(listener: () => void) {
  const media = window.matchMedia(darkQuery)
  media.addEventListener("change", listener)
  return () => media.removeEventListener("change", listener)
}
