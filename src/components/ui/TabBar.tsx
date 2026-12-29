import type { ComponentType } from 'react'
import { motion } from 'framer-motion'
import type { LucideProps } from 'lucide-react'
import { cn } from '../../lib/cn'

export interface TabItem {
  id: string
  label: string
  icon: ComponentType<LucideProps>
}

export interface TabBarProps {
  tabs: readonly TabItem[]
  activeId: string
  onChange: (id: string) => void
}

export function TabBar({ tabs, activeId, onChange }: TabBarProps) {
  return (
    <nav
      className="flex gap-1 overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/60 p-1"
      role="tablist"
      aria-label="Secciones"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon
        const active = tab.id === activeId
        return (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            role="tab"
            aria-selected={active}
            aria-controls={`panel-${tab.id}`}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900',
              active ? 'text-white' : 'text-slate-400 hover:text-slate-200',
            )}
          >
            {active && (
              <motion.span
                layoutId="tab-active"
                className="absolute inset-0 rounded-lg bg-indigo-600"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              />
            )}
            <span className="relative flex items-center gap-2">
              <Icon size={16} />
              {tab.label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
