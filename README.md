# VocabLab

App local-first para estudiar vocabulario personal inglés-español. Modo oscuro por
defecto, sin backend (los datos viven en IndexedDB vía Dexie).

> Estado: **Fase 1** — Gestor de Vocabulario funcional. Los demás modos (Ruleta,
> Escucha, Rellenar Frase, Juegos) muestran un marcador "Próximamente".

## Requisitos

- Node 18+ (probado con Node 22).

## Comandos

```bash
npm install     # instalar dependencias (ya hecho)
npm run dev      # servidor de desarrollo
npm run build    # build de producción (tsc -b && vite build)
npm run preview  # previsualizar el build
npm run lint     # oxlint
npx tsc --noEmit # comprobación estricta de tipos
```

## Stack

React 19 · Vite · TypeScript (strict) · Tailwind CSS v4 (`@tailwindcss/vite`) ·
Dexie (IndexedDB) · lucide-react · framer-motion.

## Estructura

```
src/
  types/            # modelo de dominio (WordEntry, WordStats, ...)
  lib/
    srs.ts          # stats por defecto + estado de dominio (SM-2 listo para Fase 4)
    ioFormats.ts    # JSON/CSV e importador rápido (funciones puras)
    fileDownload.ts # descarga/lectura de archivos en el navegador
    cn.ts           # utilidad de clases
    hooks/useWords.ts
  db/
    database.ts     # instancia Dexie (tabla `words`)
    wordRepository.ts # capa de acceso a datos (getAll, add, update, ...)
    seed.ts         # 10 palabras de ejemplo en el primer arranque
  components/
    ui/             # primitivas reutilizables (Button, Input, Card, Modal, Badge, TabBar)
    Layout.tsx      # cabecera + tabs + contenido del modo activo
    ComingSoon.tsx  # marcador "Próximamente"
  features/
    modes.tsx       # registro central de modos/pestañas
    vocabulary/     # Gestor de Vocabulario (Fase 1)
```

## Añadir un nuevo modo (pestaña)

Edita `src/features/modes.tsx` y añade una entrada a `MODES`:

```tsx
{ id: 'quiz', label: 'Quiz', icon: SomeIcon, element: <QuizMode /> }
```

El `Layout` y la `TabBar` se construyen desde esa lista, así que no hace falta
tocar ningún otro archivo.
```
