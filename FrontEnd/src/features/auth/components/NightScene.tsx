import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import cairo from '@/features/auth/assets/cairo-night.webp'
import { cairoRoutes } from '@/features/auth/lib/cairoRoutes'
import { kindGlyphs, statusHex } from '@/features/fleet/lib/vehicleGlyphs'
import type { VehicleKind, VehicleStatus } from '@/shared/types/contracts'
import { useMediaQuery } from '@/shared/ui/useMediaQuery'

const WIDTH = 2000
const HEIGHT = 1250
/** Picture pixels per second. */
const SPEED = { scooter: 36, drone: 55 }
/** Lights behind a vehicle: how far back in picture pixels, and how bright. */
const TRAIL = [
  [34, 0.8],
  [50, 0.5],
  [66, 0.25],
]

type Trip = {
  route: keyof typeof cairoRoutes
  kind: keyof typeof SPEED
  /** How far into the trip it is when the page opens, 0 to 1. */
  start: number
  back?: boolean
}

const trips: Trip[] = [
  { route: 'corniche', kind: 'scooter', start: 0.08 },
  { route: 'corniche', kind: 'scooter', start: 0.12, back: true },
  { route: 'october', kind: 'scooter', start: 0.3 },
  { route: 'october', kind: 'scooter', start: 0.62, back: true },
  { route: 'west', kind: 'scooter', start: 0.2 },
  { route: 'ringroad', kind: 'scooter', start: 0.85 },
  { route: 'bridge', kind: 'scooter', start: 0.35 },
  { route: 'salah', kind: 'scooter', start: 0.4, back: true },
  { route: 'shubra', kind: 'scooter', start: 0.3 },
  { route: 'south', kind: 'scooter', start: 0.25 },
  { route: 'imbaba', kind: 'scooter', start: 0.4, back: true },
  { route: 'river', kind: 'drone', start: 0.8 },
  { route: 'river', kind: 'drone', start: 0.65, back: true },
  { route: 'crossing', kind: 'drone', start: 0.25 },
]

const parked: [number, number, VehicleKind, VehicleStatus][] = [
  [985, 461, 'ev_charger', 'charging'],
  [1776, 522, 'ev_charger', 'charging'],
  [1300, 1032, 'ev_charger', 'charging'],
  [1348, 738, 'scooter', 'idle'],
]

const creditLink = 'inline-flex min-h-6 items-center underline-offset-4 hover:underline'

/** A place on the picture, whatever size the picture is shown at. */
const place = (x: number, y: number) =>
  `translate(${(x / WIDTH) * 100}cqw, ${(y / HEIGHT) * 100}cqh)`

/** Keyframes that follow a route at an even speed. */
function drive(route: string) {
  const numbers = route.split(' ').map(Number)
  let length = 0
  const stops = numbers.flatMap((x, index) => {
    if (index % 2) return []
    const y = numbers[index + 1]
    if (index) length += Math.hypot(x - numbers[index - 2], y - numbers[index - 1])
    return { transform: place(x, y), at: length }
  })
  return {
    length,
    frames: stops.map(({ transform, at }) => ({ transform, offset: at / length })),
  }
}

function Marker({ kind, status }: { kind: VehicleKind; status: VehicleStatus }) {
  return (
    <svg viewBox="-17 -17 34 34" className="absolute -top-4 -left-4 size-8">
      <circle r="15" fill={statusHex[status]} strokeWidth="4" className="stroke-background" />
      <path
        d={kindGlyphs[kind]}
        transform="scale(0.72) translate(-12 -12)"
        fill="none"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-background"
      />
    </svg>
  )
}

/** One vehicle on its way, with a few lights behind it. It fades in and out at the ends. */
function Traveller({ route, kind, start, back = false, still }: Trip & { still: boolean }) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const { frames, length } = drive(cairoRoutes[route])
    const duration = (length / SPEED[kind]) * 1000
    const running = Array.from(host.current?.children ?? []).flatMap((element, index) => {
      // The vehicle is the last child, so it is drawn over its own lights.
      const lag = TRAIL[index]?.[0] ?? 0
      const timing: KeyframeAnimationOptions = {
        duration,
        delay: -((start + 1 - lag / length) % 1) * duration,
        iterations: Infinity,
        direction: back ? 'reverse' : 'normal',
      }
      // Transform and opacity only: the compositor runs these without the main thread.
      return [
        element.animate(frames, timing),
        element.animate({ opacity: [0, 1, 1, 0], offset: [0, 0.05, 0.95, 1] }, timing),
      ]
    })
    if (still) for (const animation of running) animation.pause()
    return () => {
      for (const animation of running) animation.cancel()
    }
  }, [back, kind, route, start, still])

  return (
    <div ref={host}>
      {TRAIL.map(([lag, opacity]) => (
        <span key={lag} className="absolute top-0 left-0 opacity-0">
          <span
            className="absolute -top-[3px] -left-[3px] size-1.5 rounded-full bg-live"
            style={{ opacity }}
          />
        </span>
      ))}
      <span className="absolute top-0 left-0 opacity-0">
        <Marker kind={kind} status="active" />
      </span>
    </div>
  )
}

/**
 * Central Cairo in the live map's colors, with traffic on its real streets. It is a picture, so
 * nobody downloads the map to sign in. It covers the window; phones look at the strip by the Nile.
 */
function CairoAtNight() {
  const still = useMediaQuery('(prefers-reduced-motion: reduce)')
  const stage = {
    '--w': `max(100cqw, ${(WIDTH / HEIGHT) * 100}cqh)`,
    width: 'var(--w)',
    aspectRatio: `${WIDTH} / ${HEIGHT}`,
    left: 'clamp(100cqw - var(--w), 50cqw - var(--focus) * var(--w), 0px)',
    top: '50%',
    translate: '0 -50%',
  } as CSSProperties
  return (
    <div
      className="absolute inset-0 overflow-hidden [--focus:0.589] [container-type:size] md:[--focus:0.5]"
      aria-hidden="true"
    >
      <div className="absolute [container-type:size]" style={stage}>
        <img src={cairo} alt="" className="absolute size-full" />
        {parked.map(([x, y, kind, status]) => (
          <span key={x} className="absolute top-0 left-0" style={{ transform: place(x, y) }}>
            <Marker kind={kind} status={status} />
          </span>
        ))}
        {trips.map((trip) => (
          <Traveller key={`${trip.route}${trip.start}`} still={still} {...trip} />
        ))}
      </div>
    </div>
  )
}

/** For pages outside the app: one panel floating on the city. */
export function NightScene({ children }: { children: ReactNode }) {
  return (
    <main className="relative grid min-h-svh items-center overflow-hidden px-4 py-10 md:p-8 lg:px-16">
      <CairoAtNight />
      <div className="relative mx-auto w-full max-w-[26rem] rounded-2xl border border-border bg-popover p-6 shadow-[0_12px_32px_rgb(0_0_0/45%)] md:mx-0 md:p-8">
        <p className="mb-7 flex items-center gap-2.5 text-[16px] font-medium">
          <img src="/favicon.svg" alt="" className="size-6" />
          Fleet Mission
        </p>
        {children}
      </div>
      <p className="absolute right-0 bottom-0 flex gap-2 rounded-tl-lg bg-background/80 px-2 text-[12px] text-muted-foreground">
        <a href="https://www.openmaptiles.org/" className={creditLink}>
          © OpenMapTiles
        </a>
        <a href="https://www.openstreetmap.org/copyright" className={creditLink}>
          © OpenStreetMap
        </a>
      </p>
    </main>
  )
}
