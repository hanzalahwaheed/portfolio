import { useEffect, useSyncExternalStore } from "react"
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react"
import {
  applyColorScheme,
  colorSchemes,
  readColorScheme,
  setColorScheme,
  subscribeColorScheme,
  subscribeSystemColorScheme,
  type ColorScheme,
} from "@/lib/color-scheme"

const options: Record<ColorScheme, { label: string; Icon: LucideIcon }> = {
  system: { label: "System", Icon: Monitor },
  light: { label: "Light", Icon: Sun },
  dark: { label: "Dark", Icon: Moon },
}

const ThemeSwitcher = () => {
  const scheme = useSyncExternalStore(subscribeColorScheme, readColorScheme, () => "system" as const)

  useEffect(() => {
    if (scheme !== "system") return
    return subscribeSystemColorScheme(() => applyColorScheme("system"))
  }, [scheme])

  return (
    <div role="group" aria-label="Color theme" className="font-ui flex items-center gap-5">
      {colorSchemes.map(option => {
        const { label, Icon } = options[option]
        const selected = option === scheme

        return (
          <button
            key={option}
            type="button"
            onClick={() => setColorScheme(option)}
            aria-pressed={selected}
            className={`flex cursor-pointer items-center gap-1.5 border-b pb-1 text-[0.7rem] tracking-[0.2em] uppercase transition-colors duration-300 ${
              selected ? "border-paper text-paper" : "text-paper-dim hover:text-paper border-transparent"
            }`}
          >
            <Icon size={12} aria-hidden="true" />
            {label}
          </button>
        )
      })}
    </div>
  )
}

export default ThemeSwitcher
