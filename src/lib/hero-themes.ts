const heroBackgrounds = [
  {
    src: "/images/hero-forest.webp",
    accent: "#7fc79b",
    tint: "rgba(127, 199, 155, 0.08)",
    lightAccent: "#2f7a50",
    lightTint: "rgba(47, 122, 80, 0.08)",
  },
  {
    src: "/images/hero-rose.webp",
    accent: "#cf9a92",
    tint: "rgba(207, 154, 146, 0.08)",
    lightAccent: "#9a4f46",
    lightTint: "rgba(154, 79, 70, 0.08)",
  },
  {
    src: "/images/hero-blue.webp",
    accent: "#93a8e0",
    tint: "rgba(147, 168, 224, 0.08)",
    lightAccent: "#3d5aa8",
    lightTint: "rgba(61, 90, 168, 0.08)",
  },
]

export const heroStyles =
  heroBackgrounds
    .map(
      (hero, index) =>
        `${index === 0 ? ":root," : ""}html[data-hero="${index}"]{--hero-background:url("${hero.src}");--brass:${hero.accent};--accent-tint:${hero.tint};--aurora:${hero.accent}}` +
        `html[data-hero="${index}"][data-theme="light"]{--brass:${hero.lightAccent};--accent-tint:${hero.lightTint}}`,
    )
    .join("") + ".hero-background{background-image:var(--hero-background)}"

export const heroInitScript = `(() => {
  let index = 0
  try {
    const stored = Number(localStorage.getItem("hero-bg-index"))
    if (Number.isSafeInteger(stored) && stored >= 0) index = stored % ${heroBackgrounds.length}
    localStorage.setItem("hero-bg-index", String((index + 1) % ${heroBackgrounds.length}))
  } catch {}
  document.documentElement.setAttribute("data-hero", String(index))
})()`
