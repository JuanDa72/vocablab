import type { ComponentType } from 'react'
import { motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'
import type { LucideProps } from 'lucide-react'

export interface ComingSoonProps {
  title: string
  description: string
  icon?: ComponentType<LucideProps>
}

/** Clean placeholder shown for modes that arrive in later phases. */
export function ComingSoon({ title, description, icon: Icon = Sparkles }: ComingSoonProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-16 text-center"
    >
      <div className="rounded-full bg-indigo-500/10 p-4 text-indigo-400">
        <Icon size={32} />
      </div>
      <div className="space-y-1">
        <h2 className="text-xl font-semibold text-slate-100">{title}</h2>
        <p className="mx-auto max-w-sm text-sm text-slate-400">{description}</p>
      </div>
      <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-300">
        Próximamente
      </span>
    </motion.div>
  )
}
