/**
 * Interactive SVG roulette wheel.
 *
 * Draws one coloured slice per word. When there are few enough words to stay
 * legible it also prints each word along its slice; past that threshold the
 * parent passes `showLabels={false}` and the wheel shows colour-only segments
 * (all words still spin; the landed word's text appears in the card below).
 * Spins with framer-motion and decelerates onto the chosen index. The
 * landing-rotation maths lives in ./selection.ts.
 */
import { useMemo } from 'react'
import { motion } from 'framer-motion'
import type { WordEntry } from '../../types'

const SEGMENT_COLORS = [
  '#4f46e5', // indigo-600
  '#0891b2', // cyan-600
  '#059669', // emerald-600
  '#d97706', // amber-600
  '#db2777', // pink-600
  '#7c3aed', // violet-600
]

export interface WheelProps {
  /** Every word on the wheel (the full in-play set; no capping). */
  segments: WordEntry[]
  /** Current rotation in degrees (owned by the parent so spins accumulate). */
  rotation: number
  /** Whether a spin animation is in progress. */
  spinning: boolean
  /** Print the word on each slice. False for large sets where text is unreadable. */
  showLabels: boolean
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

/** SVG path for a pie slice from startAngle to endAngle (degrees, clockwise from top). */
function slicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, startAngle)
  const end = polarToCartesian(cx, cy, r, endAngle)
  const largeArc = endAngle - startAngle > 180 ? 1 : 0
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y} Z`
}

/**
 * The wheel is drawn in a fixed SVG coordinate space (VIEWBOX units) and scaled
 * to the container via CSS, so it stays crisp and readable at any rendered size.
 */
const VIEWBOX = 400

export function Wheel({ segments, rotation, spinning, showLabels }: WheelProps) {
  const cx = VIEWBOX / 2
  const cy = VIEWBOX / 2
  const r = VIEWBOX / 2 - 6
  const n = segments.length

  const slices = useMemo(() => {
    if (n === 0) return []
    const seg = 360 / n
    return segments.map((word, i) => {
      const start = i * seg
      const end = (i + 1) * seg
      const mid = start + seg / 2
      // Place the label along the slice's bisector, reading from the hub outward.
      // Anchoring at the inner end and letting the text run toward the rim uses
      // the long dimension of the slice, so words fit even in narrow sectors.
      const inner = polarToCartesian(cx, cy, r * 0.3, mid)
      // On the left half the text would be upside down, so flip it and read
      // from the rim inward instead (anchor at the end).
      const flip = mid > 90 && mid < 270
      const rotate = flip ? mid + 90 : mid - 90
      return {
        id: word.id,
        path: slicePath(cx, cy, r, start, end),
        color: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
        label: word.english,
        labelX: inner.x,
        labelY: inner.y,
        rotate,
        anchor: (flip ? 'end' : 'start') as 'start' | 'end',
      }
    })
  }, [segments, n, cx, cy, r])

  // Font scales with slice width; allow long labels since they run radially.
  const fontSize = n > 10 ? 15 : n > 6 ? 18 : 22
  const maxChars = 14

  return (
    <div className="relative mx-auto w-full max-w-[min(90vw,520px)]">
      {/* Pointer at the top */}
      <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1">
        <div className="h-0 w-0 border-x-[12px] border-t-[22px] border-x-transparent border-t-amber-400 drop-shadow" />
      </div>

      <motion.svg
        viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
        className="mt-3 block aspect-square w-full drop-shadow-xl"
        style={{ transformOrigin: '50% 50%' }}
        animate={{ rotate: rotation }}
        transition={
          spinning
            ? { duration: 4, ease: [0.17, 0.67, 0.12, 0.99] }
            : { duration: 0 }
        }
      >
        <circle cx={cx} cy={cy} r={r} fill="#0f172a" stroke="#1e293b" strokeWidth={3} />
        {slices.map((s) => (
          <g key={s.id}>
            <path d={s.path} fill={s.color} stroke="#0f172a" strokeWidth={1.5} opacity={0.9} />
            {showLabels && (
              <text
                x={s.labelX}
                y={s.labelY}
                fill="#f8fafc"
                fontSize={fontSize}
                fontWeight={600}
                textAnchor={s.anchor}
                dominantBaseline="middle"
                transform={`rotate(${s.rotate} ${s.labelX} ${s.labelY})`}
              >
                {s.label.length > maxChars ? `${s.label.slice(0, maxChars - 1)}…` : s.label}
              </text>
            )}
          </g>
        ))}
        {/* Hub */}
        <circle cx={cx} cy={cy} r={24} fill="#1e293b" stroke="#4f46e5" strokeWidth={3} />
      </motion.svg>
    </div>
  )
}
