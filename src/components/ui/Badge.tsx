import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

type Tone = 'slate' | 'indigo' | 'emerald' | 'amber'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone
}

const TONES: Record<Tone, string> = {
  slate: 'bg-slate-700/60 text-slate-300',
  indigo: 'bg-indigo-500/20 text-indigo-300',
  emerald: 'bg-emerald-500/20 text-emerald-300',
  amber: 'bg-amber-500/20 text-amber-300',
}

export function Badge({ tone = 'slate', className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        TONES[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  )
}
