import { useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

type Mode = "polling" | "webhook"
type Lane = 0 | 1 | 2
type Tone = "waste" | "hit" | "neutral"

type Row =
  | { kind: "msg"; t: string; from: Lane; to: Lane; label: string; short: string; reply?: string; tone: Tone }
  | { kind: "idle"; t: string }

type Step = {
  title: string
  meta: string
  body: string
  code?: string
  total: number
  wasted: number
  latency: string
  paid: boolean
  lanes: Lane[]
}

const lanes = [
  { name: "Customer", sub: "checkout" },
  { name: "Stripe", sub: "" },
  { name: "Your backend", sub: "/api/v1/payments" },
]

const pollRequest = "GET /v1/payment_intents/pi_123"

const rows: Record<Mode, Row[]> = {
  polling: [
    {
      kind: "msg",
      t: "0s",
      from: 2,
      to: 1,
      label: pollRequest,
      short: "GET status",
      reply: "200 · not paid yet",
      tone: "waste",
    },
    {
      kind: "msg",
      t: "60s",
      from: 2,
      to: 1,
      label: pollRequest,
      short: "GET status",
      reply: "200 · not paid yet",
      tone: "waste",
    },
    {
      kind: "msg",
      t: "120s",
      from: 2,
      to: 1,
      label: pollRequest,
      short: "GET status",
      reply: "200 · not paid yet",
      tone: "waste",
    },
    { kind: "msg", t: "135s", from: 0, to: 1, label: "Completes payment", short: "Pays", tone: "neutral" },
    {
      kind: "msg",
      t: "180s",
      from: 2,
      to: 1,
      label: pollRequest,
      short: "GET status",
      reply: "200 · succeeded",
      tone: "hit",
    },
  ],
  webhook: [
    {
      kind: "msg",
      t: "0s",
      from: 2,
      to: 1,
      label: "Register endpoint",
      short: "Register",
      reply: "200 · one-time setup",
      tone: "neutral",
    },
    { kind: "idle", t: "60s" },
    { kind: "idle", t: "120s" },
    { kind: "msg", t: "135s", from: 0, to: 1, label: "Completes payment", short: "Pays", tone: "neutral" },
    {
      kind: "msg",
      t: "135s",
      from: 1,
      to: 2,
      label: "POST /api/v1/payments/stripe",
      short: "POST event",
      reply: "200 OK · HMAC verified",
      tone: "hit",
    },
  ],
}

const steps: Record<Mode, Step[]> = {
  polling: [
    {
      title: "Poll #1: payment still pending",
      meta: "t = 0s · Your backend → Stripe",
      body: "Your backend asks Stripe for the payment status on a fixed 60 second timer. The customer has not paid yet, so the answer has nothing new.",
      code: `${pollRequest}\n→ 200 { "status": "requires_payment_method" }`,
      total: 1,
      wasted: 1,
      latency: "Pending",
      paid: false,
      lanes: [2, 1],
    },
    {
      title: "Poll #2: still pending",
      meta: "t = 60s · Your backend → Stripe",
      body: "A minute later the timer fires again. Same request, same answer. It spent bandwidth and rate-limit quota to learn nothing.",
      code: `${pollRequest}\n→ 200 { "status": "requires_payment_method" }`,
      total: 2,
      wasted: 2,
      latency: "Pending",
      paid: false,
      lanes: [2, 1],
    },
    {
      title: "Poll #3: a third wasted request",
      meta: "t = 120s · Your backend → Stripe",
      body: "Three full round trips so far, and not one of them carried new information.",
      code: `${pollRequest}\n→ 200 { "status": "requires_payment_method" }`,
      total: 3,
      wasted: 3,
      latency: "Pending",
      paid: false,
      lanes: [2, 1],
    },
    {
      title: "The customer pays",
      meta: "t = 135s · Customer → Stripe",
      body: "The payment succeeds at Stripe right away. Your backend does not know yet. It has to wait for the next tick of its timer.",
      code: `payment_intent pi_123\nstatus: requires_payment_method → succeeded\n(your backend has not asked yet)`,
      total: 3,
      wasted: 3,
      latency: "Waiting…",
      paid: true,
      lanes: [0, 1],
    },
    {
      title: "Poll #4: payment finally found",
      meta: "t = 180s · Your backend → Stripe",
      body: "The next poll sees the payment, 45 seconds after the customer paid. Only now can your backend confirm the order.",
      code: `${pollRequest}\n→ 200 { "status": "succeeded", "amount": 4900 }`,
      total: 4,
      wasted: 3,
      latency: "45s",
      paid: true,
      lanes: [2, 1],
    },
    {
      title: "Polling summary: overhead and delay",
      meta: "Complete · 4 requests · 3 wasted · 45s delay",
      body: "Polling trades simplicity for waste. A shorter interval cuts the delay but multiplies the wasted requests. A longer one saves requests but confirms orders later.",
      code: "Summary: 4 requests (75% wasted) · 45s delay",
      total: 4,
      wasted: 3,
      latency: "45s",
      paid: true,
      lanes: [],
    },
  ],
  webhook: [
    {
      title: "Register the endpoint once",
      meta: "t = 0s · Your backend → Stripe",
      body: "Your backend gives Stripe its endpoint URL and the events it wants. You can also add it in the Stripe dashboard. This is setup, not a request about this payment, and no timer is needed.",
      code: `POST /v1/webhook_endpoints\n{ "url": "https://api.example.com/api/v1/payments/stripe",\n  "enabled_events": ["payment_intent.succeeded"] }\n→ 200 Created`,
      total: 0,
      wasted: 0,
      latency: "Pending",
      paid: false,
      lanes: [2, 1],
    },
    {
      title: "Idle: zero requests",
      meta: "t = 60s · no traffic",
      body: "Nothing is sent. Both servers stay quiet and wait for something to actually happen.",
      total: 0,
      wasted: 0,
      latency: "Pending",
      paid: false,
      lanes: [],
    },
    {
      title: "Still idle",
      meta: "t = 120s · no traffic",
      body: "Polling would have made three requests by now. The webhook has made none.",
      total: 0,
      wasted: 0,
      latency: "Pending",
      paid: false,
      lanes: [],
    },
    {
      title: "The customer pays",
      meta: "t = 135s · Customer → Stripe",
      body: "The payment succeeds, and Stripe immediately queues the payment_intent.succeeded event for your endpoint.",
      code: `payment_intent pi_123\nstatus: requires_payment_method → succeeded\nStripe emits payment_intent.succeeded`,
      total: 0,
      wasted: 0,
      latency: "Waiting…",
      paid: true,
      lanes: [0, 1],
    },
    {
      title: "Stripe pushes the event",
      meta: "t = 135s · Stripe → Your backend",
      body: "Stripe sends the signed event to your endpoint the moment the payment succeeds. Your backend verifies the HMAC signature and replies 200 OK.",
      code: `POST /api/v1/payments/stripe\nStripe-Signature: t=1735689735,v1=8a3f9c2e…\n{ "type": "payment_intent.succeeded",\n  "data": { "object": { "id": "pi_123", "amount": 4900 } } }\n→ 200 OK`,
      total: 1,
      wasted: 0,
      latency: "0s",
      paid: true,
      lanes: [1, 2],
    },
    {
      title: "Webhook summary: instant and efficient",
      meta: "Complete · 1 request · 0 wasted · 0s delay",
      body: "No empty loops. Your backend hears about the payment the instant it happens, with one request and nothing wasted.",
      code: "Summary: 1 request (0% wasted) · 0s delay",
      total: 1,
      wasted: 0,
      latency: "0s",
      paid: true,
      lanes: [],
    },
  ],
}

const center = (lane: Lane) => ((lane * 2 + 1) / 6) * 100

export default function PollingVsWebhook({ isDark }: { isDark: boolean }) {
  const [mode, setMode] = useState<Mode>("polling")
  const [step, setStep] = useState(0)

  const list = steps[mode]
  const current = list[step]
  const last = list.length - 1
  const summary = step === last

  const accent = isDark ? "text-[#66acb6]" : "text-[#0B5964]"
  const muted = isDark ? "text-neutral-400" : "text-neutral-500"
  const faint = isDark ? "text-neutral-600" : "text-neutral-400"
  const line = isDark ? "border-neutral-800" : "border-neutral-200"
  const panel = isDark ? "bg-white/[0.03]" : "bg-neutral-900/[0.03]"
  const strong = isDark ? "text-white" : "text-neutral-900"

  const switchMode = (next: Mode) => {
    setMode(next)
    setStep(0)
  }

  const statTone = (kind: "wasted" | "latency") => {
    if (kind === "wasted") return current.wasted > 0 ? "text-rose-500" : strong
    if (current.latency === "0s") return "text-emerald-500"
    if (/\d/.test(current.latency)) return "text-rose-500"
    return strong
  }

  const stripeSub = current.paid ? "succeeded" : "waiting"

  return (
    <figure
      className={cn(
        "not-prose my-12 rounded-xl border p-4 font-mono md:p-6",
        isDark ? "border-neutral-800 bg-white/[0.02]" : "border-neutral-200 bg-neutral-50/60",
      )}
      aria-label="Interactive comparison of polling and webhooks for a payment"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className={cn("inline-flex rounded-full border p-1", line)} role="tablist" aria-label="Notification mode">
          {(["polling", "webhook"] as const).map(m => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => switchMode(m)}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-medium transition-colors sm:px-4 sm:text-sm",
                mode === m
                  ? isDark
                    ? "bg-white text-neutral-900"
                    : "bg-neutral-900 text-white"
                  : cn(muted, isDark ? "hover:text-neutral-200" : "hover:text-neutral-800"),
              )}
            >
              {m === "polling" ? "Polling (60s)" : "Webhook (push)"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Timeline controls">
          <button
            type="button"
            onClick={() => setStep(s => Math.max(0, s - 1))}
            disabled={step === 0}
            aria-label="Previous step"
            className={cn("rounded-full border p-1.5 transition-colors disabled:opacity-30", line, muted)}
          >
            <ChevronLeft size={16} />
          </button>
          <span className={cn("w-12 text-center font-mono text-xs tabular-nums", muted)} aria-live="polite">
            {step + 1} / {list.length}
          </span>
          <button
            type="button"
            onClick={() => setStep(s => Math.min(last, s + 1))}
            disabled={summary}
            aria-label="Next step"
            className={cn(
              "rounded-full p-1.5 transition-all active:scale-95 disabled:opacity-30",
              isDark ? "bg-white text-neutral-900" : "bg-neutral-900 text-white",
            )}
          >
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            onClick={() => setStep(0)}
            className={cn("ml-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors", muted)}
          >
            Reset
          </button>
        </div>
      </div>

      <dl className={cn("mb-5 grid grid-cols-3 gap-3 rounded-lg p-4", panel)}>
        {[
          ["Requests", String(current.total), strong],
          ["Wasted", String(current.wasted), statTone("wasted")],
          ["Detection delay", current.latency, statTone("latency")],
        ].map(([label, value, tone]) => (
          <div key={label}>
            <dt className={cn("text-xs", muted)}>{label}</dt>
            <dd
              key={`${mode}-${value}`}
              className={cn("animate-fade-up mt-1 text-2xl tabular-nums motion-reduce:animate-none", tone)}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className={cn("rounded-lg px-2 py-4 sm:px-4", panel)}>
        <div className="grid grid-cols-[2.5rem_1fr] sm:grid-cols-[3.5rem_1fr]">
          <div />
          <div className="grid grid-cols-3 gap-2">
            {lanes.map((lane, i) => {
              const active = current.lanes.includes(i as Lane)
              return (
                <div
                  key={lane.name}
                  className={cn(
                    "rounded-full border px-2 py-1.5 text-center transition-colors duration-300",
                    active ? (isDark ? "border-[#66acb6] bg-[#66acb6]/10" : "border-[#0B5964] bg-[#0B5964]/10") : line,
                  )}
                >
                  <p className={cn("text-xs font-medium sm:text-sm", active ? accent : strong)}>{lane.name}</p>
                  <p className={cn("hidden truncate font-mono text-[11px] sm:block", muted)}>
                    {i === 1 ? (
                      <span className={current.paid ? "text-emerald-500" : undefined}>{stripeSub}</span>
                    ) : (
                      lane.sub
                    )}
                  </p>
                </div>
              )
            })}
          </div>
        </div>

        <div className="relative mt-2">
          <div className="pointer-events-none absolute inset-0 left-10 sm:left-14" aria-hidden>
            {[0, 1, 2].map(i => (
              <div
                key={i}
                className={cn("absolute inset-y-0 border-l border-dashed", line)}
                style={{ left: `${center(i as Lane)}%` }}
              />
            ))}
          </div>
          <ol>
            {rows[mode].map((row, i) => {
              const shown = i <= step
              const active = i === step && !summary
              return (
                <li
                  key={`${mode}-${i}`}
                  className={cn(
                    "grid grid-cols-[2.5rem_1fr] items-center rounded-md transition-colors duration-300 sm:grid-cols-[3.5rem_1fr]",
                    active && (isDark ? "bg-white/[0.04]" : "bg-neutral-900/[0.04]"),
                  )}
                  aria-hidden={!shown}
                >
                  <span className={cn("pl-1 font-mono text-[11px] sm:text-xs", shown ? muted : faint)}>t={row.t}</span>
                  <div className="relative h-16">
                    {row.kind === "idle" ? (
                      <span
                        className={cn(
                          "absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full px-2.5 py-1 font-mono text-[11px] whitespace-nowrap italic transition-opacity duration-500",
                          isDark ? "bg-neutral-900 text-neutral-500" : "bg-white text-neutral-400",
                          shown ? "opacity-100" : "opacity-0",
                        )}
                        style={{ left: `${(center(1) + center(2)) / 2}%` }}
                      >
                        Idle · 0 requests
                      </span>
                    ) : (
                      <Message row={row} index={i} shown={shown} active={active} isDark={isDark} />
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        </div>
      </div>

      <div
        key={`${mode}-${step}`}
        className={cn("animate-fade-up mt-5 rounded-lg p-4 motion-reduce:animate-none", panel)}
      >
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className={cn("text-base font-medium", strong)}>{current.title}</p>
          <p className={cn("font-mono text-xs", muted)}>{current.meta}</p>
        </div>
        <p className={cn("text-sm leading-relaxed", isDark ? "text-neutral-300" : "text-neutral-700")}>
          {current.body}
        </p>
        {current.code && (
          <pre
            className={cn(
              "mt-3 overflow-x-auto rounded-md p-3 font-mono text-xs leading-relaxed",
              isDark ? "bg-black/40 text-neutral-300" : "bg-neutral-900/[0.05] text-neutral-700",
            )}
          >
            {current.code}
          </pre>
        )}
      </div>
    </figure>
  )
}

function Message({
  row,
  index,
  shown,
  active,
  isDark,
}: {
  row: Extract<Row, { kind: "msg" }>
  index: number
  shown: boolean
  active: boolean
  isDark: boolean
}) {
  const a = center(row.from)
  const b = center(row.to)
  const left = Math.min(a, b)
  const width = Math.abs(a - b)
  const forward = b > a
  const stroke = active
    ? isDark
      ? "border-[#66acb6]"
      : "border-[#0B5964]"
    : isDark
      ? "border-neutral-500"
      : "border-neutral-400"
  const head = active
    ? isDark
      ? "text-[#66acb6]"
      : "text-[#0B5964]"
    : isDark
      ? "text-neutral-500"
      : "text-neutral-400"
  const replyTone =
    row.tone === "waste"
      ? "text-rose-500/90"
      : row.tone === "hit"
        ? "text-emerald-500"
        : isDark
          ? "text-neutral-400"
          : "text-neutral-500"
  const draw = "transition-transform duration-500 ease-out motion-reduce:transition-none"

  return (
    <div className="absolute inset-y-0" style={{ left: `${left}%`, width: `${width}%` }}>
      <p
        className={cn(
          "absolute top-1 left-1/2 flex -translate-x-1/2 items-center gap-1.5 font-mono text-[10px] whitespace-nowrap transition-opacity duration-300 sm:text-xs",
          isDark ? "text-neutral-200" : "text-neutral-800",
          shown ? "opacity-100" : "opacity-0",
        )}
      >
        <span
          className={cn(
            "flex size-4 shrink-0 items-center justify-center rounded-full border text-[9px]",
            active
              ? cn(stroke, head)
              : isDark
                ? "border-neutral-600 text-neutral-400"
                : "border-neutral-300 text-neutral-500",
          )}
        >
          {index + 1}
        </span>
        <span className="sm:hidden">{row.short}</span>
        <span className="hidden sm:inline">{row.label}</span>
      </p>
      <div
        className={cn("absolute inset-x-0 top-7 border-t-2", stroke, draw)}
        style={{ transform: `scaleX(${shown ? 1 : 0})`, transformOrigin: forward ? "left" : "right" }}
      >
        {forward ? (
          <ChevronRight size={14} className={cn("absolute -top-[8px] -right-1.5", head)} />
        ) : (
          <ChevronLeft size={14} className={cn("absolute -top-[8px] -left-1.5", head)} />
        )}
      </div>
      {row.reply && (
        <>
          <div
            className={cn("absolute inset-x-0 top-10 border-t border-dashed delay-300", stroke, draw)}
            style={{ transform: `scaleX(${shown ? 1 : 0})`, transformOrigin: forward ? "right" : "left" }}
          >
            {forward ? (
              <ChevronLeft size={12} className={cn("absolute -top-[7px] -left-1", head)} />
            ) : (
              <ChevronRight size={12} className={cn("absolute -top-[7px] -right-1", head)} />
            )}
          </div>
          <p
            className={cn(
              "absolute top-11 left-1/2 -translate-x-1/2 font-mono text-[10px] whitespace-nowrap italic transition-opacity delay-300 duration-300 sm:text-xs",
              replyTone,
              shown ? "opacity-100" : "opacity-0",
            )}
          >
            {row.reply}
          </p>
        </>
      )}
    </div>
  )
}
