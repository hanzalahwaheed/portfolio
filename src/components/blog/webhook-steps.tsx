import { useEffect, useState } from "react"
import { Check, CornerDownRight, Play, RotateCcw, SkipForward, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { instrumentSerif } from "@/lib/fonts"

type Outcome = "pass" | "skip" | "fail" | "handled"

type Scenario = {
  id: string
  label: string
  sender: string
  event: string
  stopAt: number
  outcomes: Outcome[]
  log: string[]
  response: string
  ok: boolean
  result: string
}

const steps = [
  {
    title: "Public endpoint",
    body: "Create a POST route such as /api/v1/payments/stripe, then add its full URL to Stripe's webhooks dashboard.",
  },
  {
    title: "Verify",
    body: "The endpoint is public, so anyone can call it. Stripe signs every request with an HMAC of the body and a secret only you and Stripe share. Recompute it and compare before you trust the payload.",
  },
  {
    title: "Idempotency",
    body: "Delivery is at-least-once, so the same event can arrive twice. Store each event_id and skip any event you have already processed.",
  },
  {
    title: "Ordering",
    body: "subscription.updated can arrive before subscription.created. Never rely on arrival order: compare timestamps or fetch the latest object from Stripe.",
  },
  {
    title: "Respond",
    body: "Return 200 OK once the event is handled so Stripe moves on. Return 400 or 500 when it is not, so Stripe retries.",
  },
]

const scenarios: Scenario[] = [
  {
    id: "valid",
    label: "Valid event",
    sender: "Stripe",
    event: "evt_1A · payment_intent.succeeded",
    stopAt: 5,
    outcomes: ["pass", "pass", "pass", "pass", "pass"],
    log: [
      "POST /api/v1/payments/stripe received",
      "Signature matches the HMAC of the body",
      "evt_1A is new, process it",
      "Event is in order, confirm the order",
      "Respond 200 OK",
    ],
    response: "200 OK",
    ok: true,
    result: "Order confirmed exactly once.",
  },
  {
    id: "forged",
    label: "Forged request",
    sender: "Unknown",
    event: "evt_?? · payment_intent.succeeded",
    stopAt: 2,
    outcomes: ["pass", "fail"],
    log: ["POST /api/v1/payments/stripe received", "Signature does not match, stop here"],
    response: "400",
    ok: false,
    result: "Rejected. Nothing was processed.",
  },
  {
    id: "duplicate",
    label: "Duplicate",
    sender: "Stripe",
    event: "evt_1A · payment_intent.succeeded",
    stopAt: 3,
    outcomes: ["pass", "pass", "skip"],
    log: [
      "POST /api/v1/payments/stripe received",
      "Signature matches the HMAC of the body",
      "evt_1A is already in the database, skip it",
    ],
    response: "200 OK",
    ok: true,
    result: "No second subscription. Stripe stops resending.",
  },
  {
    id: "out-of-order",
    label: "Out of order",
    sender: "Stripe",
    event: "evt_2B · customer.subscription.updated",
    stopAt: 5,
    outcomes: ["pass", "pass", "pass", "handled", "pass"],
    log: [
      "POST /api/v1/payments/stripe received",
      "Signature matches the HMAC of the body",
      "evt_2B is new, process it",
      "No subscription yet, fetch the latest from Stripe and save it",
      "Respond 200 OK",
    ],
    response: "200 OK",
    ok: true,
    result: "The record is correct, whatever the arrival order.",
  },
  {
    id: "server-error",
    label: "Server error",
    sender: "Stripe",
    event: "evt_3C · invoice.paid",
    stopAt: 5,
    outcomes: ["pass", "pass", "pass", "pass", "fail"],
    log: [
      "POST /api/v1/payments/stripe received",
      "Signature matches the HMAC of the body",
      "evt_3C is new, process it",
      "Event is in order, update the invoice",
      "Database not available, respond 500",
    ],
    response: "500",
    ok: false,
    result: "Stripe retries the same event later, with backoff.",
  },
]

const STEP_MS = 750

export default function WebhookSteps({ isDark }: { isDark: boolean }) {
  const [scenarioId, setScenarioId] = useState(scenarios[0].id)
  const [frame, setFrame] = useState(-1)
  const [runId, setRunId] = useState(0)
  const [pinned, setPinned] = useState<number | null>(null)

  const scenario = scenarios.find(s => s.id === scenarioId) ?? scenarios[0]
  const lastFrame = scenario.stopAt + 1
  const running = frame >= 0 && frame < lastFrame
  const done = frame === lastFrame
  const packetCol = frame < 0 ? 0 : done ? 0 : frame
  const activeStep = pinned ?? (frame >= 1 && frame <= scenario.stopAt ? frame - 1 : done ? scenario.stopAt - 1 : 0)

  useEffect(() => {
    if (runId === 0) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduced) {
      setFrame(lastFrame)
      return
    }
    let current = 0
    setFrame(0)
    const id = setInterval(() => {
      current += 1
      setFrame(current)
      if (current >= lastFrame) clearInterval(id)
    }, STEP_MS)
    return () => clearInterval(id)
  }, [runId, lastFrame])

  const play = (id = scenarioId) => {
    setScenarioId(id)
    setPinned(null)
    setRunId(r => r + 1)
  }

  const statusOf = (i: number): Outcome | "idle" | "current" => {
    if (frame < 0 || i >= scenario.stopAt) return "idle"
    if (frame === i + 1 && !done) return "current"
    if (frame > i + 1 || done) return scenario.outcomes[i]
    return "idle"
  }

  const accent = isDark ? "text-[#66acb6]" : "text-[#0B5964]"
  const accentBg = isDark ? "bg-[#66acb6]" : "bg-[#0B5964]"
  const muted = isDark ? "text-neutral-400" : "text-neutral-500"
  const line = isDark ? "border-neutral-800" : "border-neutral-200"
  const packetColor = done ? (scenario.ok ? "bg-emerald-500" : "bg-rose-500") : accentBg
  const visibleLog = scenario.log.slice(0, Math.max(0, Math.min(frame, scenario.stopAt)))

  return (
    <figure
      className={cn(
        "not-prose my-12 rounded-xl border p-5 md:p-7",
        isDark ? "border-neutral-800 bg-white/[0.02]" : "border-neutral-200 bg-neutral-50/60",
      )}
      aria-label="Interactive diagram of the five steps to integrate a webhook"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <figcaption className={cn(instrumentSerif.className, "text-2xl", isDark ? "text-white" : "text-neutral-900")}>
          Five steps for every webhook
        </figcaption>
        <button
          type="button"
          onClick={() => play()}
          disabled={running}
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all active:scale-[0.97] disabled:opacity-50",
            isDark
              ? "bg-white text-neutral-900 hover:bg-neutral-200"
              : "bg-neutral-900 text-white hover:bg-neutral-700",
          )}
        >
          {frame < 0 ? <Play size={14} /> : <RotateCcw size={14} />}
          {frame < 0 ? "Send event" : "Replay"}
        </button>
      </div>

      <div className="mb-8 flex flex-wrap gap-2" role="radiogroup" aria-label="Scenario">
        {scenarios.map(s => {
          const selected = s.id === scenarioId
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => play(s.id)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium tracking-wide transition-colors",
                selected
                  ? isDark
                    ? "border-[#66acb6] bg-[#66acb6]/10 text-[#66acb6]"
                    : "border-[#0B5964] bg-[#0B5964]/10 text-[#0B5964]"
                  : cn(line, muted, isDark ? "hover:text-neutral-200" : "hover:text-neutral-800"),
              )}
            >
              {s.label}
            </button>
          )
        })}
      </div>

      <div className="relative">
        <div
          className={cn("absolute top-5 right-[8.33%] left-[8.33%] h-px", isDark ? "bg-neutral-800" : "bg-neutral-300")}
        />
        <div
          aria-hidden
          className={cn(
            "absolute top-5 z-10 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_12px_currentColor] transition-[left,background-color] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none",
            packetColor,
            frame < 0 && "opacity-0",
          )}
          style={{ left: `${((packetCol + 0.5) / 6) * 100}%` }}
        />
        <ol className="relative grid grid-cols-6">
          <li className="flex flex-col items-center gap-2 text-center">
            <span
              className={cn(
                "flex size-10 items-center justify-center rounded-lg border text-[10px] font-semibold tracking-wider uppercase",
                line,
                isDark ? "bg-neutral-900 text-neutral-300" : "bg-white text-neutral-700",
              )}
            >
              {scenario.sender === "Stripe" ? "S" : "?"}
            </span>
            <span className={cn("hidden text-xs sm:block", muted)}>{scenario.sender}</span>
          </li>
          {steps.map((step, i) => {
            const status = statusOf(i)
            const selected = activeStep === i
            return (
              <li key={step.title} className="flex flex-col items-center gap-2 text-center">
                <button
                  type="button"
                  onClick={() => setPinned(i)}
                  aria-label={`Step ${i + 1}: ${step.title}`}
                  aria-pressed={selected}
                  className={cn(
                    "relative flex size-10 items-center justify-center rounded-full border-2 text-sm font-semibold transition-all duration-300",
                    status === "idle" &&
                      (isDark
                        ? "border-neutral-700 bg-neutral-950 text-neutral-400"
                        : "border-neutral-300 bg-white text-neutral-500"),
                    status === "current" &&
                      cn("scale-110", isDark ? "border-[#66acb6] bg-neutral-950" : "border-[#0B5964] bg-white", accent),
                    status === "pass" && "border-emerald-500 bg-emerald-500 text-white",
                    status === "handled" && "border-sky-500 bg-sky-500 text-white",
                    status === "skip" && "border-amber-500 bg-amber-500 text-white",
                    status === "fail" && "border-rose-500 bg-rose-500 text-white",
                    selected && "ring-2 ring-offset-2",
                    selected &&
                      (isDark ? "ring-neutral-500 ring-offset-neutral-950" : "ring-neutral-400 ring-offset-white"),
                  )}
                >
                  {status === "pass" && <Check size={16} strokeWidth={3} />}
                  {status === "handled" && <CornerDownRight size={16} strokeWidth={3} />}
                  {status === "skip" && <SkipForward size={16} strokeWidth={3} />}
                  {status === "fail" && <X size={16} strokeWidth={3} />}
                  {(status === "idle" || status === "current") && i + 1}
                </button>
                <span
                  className={cn(
                    "hidden text-xs leading-tight sm:block",
                    selected ? (isDark ? "text-white" : "text-neutral-900") : muted,
                  )}
                >
                  {step.title}
                </span>
              </li>
            )
          })}
        </ol>
      </div>

      <div className={cn("mt-8 grid gap-6 border-t pt-6 md:grid-cols-2", line)}>
        <div key={activeStep} className="animate-fade-up motion-reduce:animate-none">
          <p className={cn("mb-2 text-xs font-medium tracking-wider uppercase", accent)}>
            Step {activeStep + 1} · {steps[activeStep].title}
          </p>
          <p className={cn("text-base leading-relaxed", isDark ? "text-neutral-300" : "text-neutral-700")}>
            {steps[activeStep].body}
          </p>
        </div>
        <div
          className={cn(
            "min-h-44 rounded-lg p-4 font-mono text-xs leading-relaxed",
            isDark ? "bg-black/40 text-neutral-300" : "bg-neutral-900/[0.04] text-neutral-700",
          )}
          aria-live="polite"
        >
          <p className={muted}>{frame < 0 ? "Pick a scenario or press Send event" : `→ ${scenario.event}`}</p>
          {visibleLog.map((entry, i) => (
            <p key={`${scenario.id}-${runId}-${entry}`} className="animate-fade-up mt-1.5 motion-reduce:animate-none">
              <span className={muted}>{i + 1}.</span> {entry}
            </p>
          ))}
          {done && (
            <p
              className={cn(
                "animate-fade-up mt-3 border-t pt-3 font-sans text-sm motion-reduce:animate-none",
                line,
                scenario.ok ? "text-emerald-500" : "text-rose-500",
              )}
            >
              ← {scenario.response} · {scenario.result}
            </p>
          )}
        </div>
      </div>
    </figure>
  )
}
