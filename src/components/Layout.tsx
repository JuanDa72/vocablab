import { useState } from 'react'
import { motion } from 'framer-motion'
import { GraduationCap } from 'lucide-react'
import { TabBar } from './ui'
import { MODES } from '../features/modes'

export function Layout() {
  const [activeId, setActiveId] = useState<string>(MODES[0]!.id)
  const active = MODES.find((m) => m.id === activeId) ?? MODES[0]!

  const tabs = MODES.map((m) => ({ id: m.id, label: m.label, icon: m.icon }))

  return (
    <div className="min-h-full bg-slate-950 text-slate-100">
      <div className="mx-auto flex max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6">
        <header className="flex items-center gap-3">
          <span className="rounded-xl bg-indigo-600 p-2 text-white">
            <GraduationCap size={22} />
          </span>
          <div>
            <h1 className="text-lg font-bold tracking-tight">VocabLab</h1>
            <p className="text-xs text-slate-400">Tu laboratorio de vocabulario inglés-español</p>
          </div>
        </header>

        <TabBar tabs={tabs} activeId={activeId} onChange={setActiveId} />

        <motion.main
          key={active.id}
          id={`panel-${active.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${active.id}`}
          tabIndex={0}
          className="focus:outline-none"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
        >
          {active.element}
        </motion.main>
      </div>
    </div>
  )
}
