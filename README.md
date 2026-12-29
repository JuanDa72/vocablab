# VocabLab

App local-first para estudiar vocabulario personal inglés-español. Modo oscuro por
defecto. Los datos viven en IndexedDB vía Dexie; el frontend no necesita servidor.

Hay además un **backend opcional** (`server/`) que solo sirve para generar frases
de ejemplo con la IA de Google Gemini manteniendo la API key **en el servidor**
(nunca en el navegador). El modo "Rellenar Frase" funciona igual sin backend ni
key: usa los ejemplos guardados de cada palabra o, si no hay, plantillas locales.

> Estado: **Fase 4** — Ruleta, Escucha, Rellenar Frase (cloze) y SM-2 completos.

## Requisitos

- Node 18+ para el frontend. El backend requiere **Node 22+** (usa `fetch` global
  y `node --env-file`).

## Comandos (frontend)

```bash
npm install     # instalar dependencias (ya hecho)
npm run dev      # servidor de desarrollo
npm run build    # build de producción (tsc -b && vite build)
npm run preview  # previsualizar el build
npm run lint     # oxlint
npx tsc --noEmit # comprobación estricta de tipos
```

## Backend opcional (frases con IA)

La API key de Gemini se guarda **solo en el servidor**, en `server/.env`, que está
en `.gitignore` y **nunca se comitea**. El navegador llama a `/api/*`, que Vite
redirige al backend (ver el proxy en `vite.config.ts`); la key no llega al cliente.

```bash
cd server
npm install                 # instalar express + cors (ya hecho)
cp .env.example .env         # crear tu .env
#   edita server/.env y pon:  GEMINI_API_KEY=tu_clave
npm start                    # arranca en http://localhost:8787
```

O, desde la raíz del proyecto (tras crear `server/.env`):

```bash
npm run server   # node --env-file=server/.env server/index.js
```

En desarrollo, abre dos terminales: una con `npm run dev` (frontend) y otra con el
backend. Comprueba el backend con `curl http://localhost:8787/api/health`
→ `{"ok":true}`.

### Sin key / sin backend

Si falta `GEMINI_API_KEY` el endpoint responde 503 y el frontend hace *fallback*
automático: primero usa un ejemplo guardado de la palabra y, si no hay, una
plantilla local. Así el modo cloze **siempre** funciona offline. El endpoint
`GET /api/health` responde `{ ok: true }` aunque no haya key.

Endpoint principal: `POST /api/generate-sentence` con
`{ word, spanish?, definition? }` → `{ sentence, blankWord }`. Puerto configurable
con `PORT` (por defecto 8787) y modelo con `GEMINI_MODEL`
(por defecto `gemini-3.5-flash-lite`).

## Despliegue en Vercel

El frontend (estático) y el backend (como *serverless function*) se despliegan
juntos en Vercel. La carpeta `api/` contiene las funciones que Vercel expone
automáticamente en `/api/*` (las mismas rutas que usa el frontend):

- `api/generate-sentence.js` → `POST /api/generate-sentence`
- `api/health.js` → `GET /api/health`

Pasos:

1. En [vercel.com](https://vercel.com) → **Add New → Project** → importa el repo
   de GitHub `vocablab`. Vercel detecta Vite y usa `npm run build` → `dist`
   (ya fijado en `vercel.json`).
2. En **Settings → Environment Variables** añade `GEMINI_API_KEY` con tu clave
   de Google AI Studio (y opcionalmente `GEMINI_MODEL`). La clave vive **solo en
   Vercel**, nunca en el código ni en el navegador.
3. **Deploy**. Cada `git push` a `main` vuelve a desplegar.

La carpeta local `server/` (Express) se mantiene solo para desarrollo; en
producción se usan las funciones de `api/`. Sin `GEMINI_API_KEY` en Vercel, el
modo cloze sigue funcionando con el *fallback* de frases guardadas/plantillas.


## Stack

React 19 · Vite · TypeScript (strict) · Tailwind CSS v4 (`@tailwindcss/vite`) ·
Dexie (IndexedDB) · lucide-react · framer-motion.

## Estructura

```
src/
  types/            # modelo de dominio (WordEntry, WordStats, ...)
  lib/
    srs.ts          # stats por defecto, estado de dominio y SM-2 (review/quality)
    ioFormats.ts    # JSON/CSV e importador rápido (funciones puras)
    weightedPick.ts # selección de palabras ponderada por dificultad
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
  features/
    modes.tsx       # registro central de modos/pestañas
    vocabulary/     # Gestor de Vocabulario
    roulette/       # Modo Ruleta (usa SM-2 al puntuar)
    listening/      # Modo Escucha + validador tolerante a acentos
    cloze/          # Modo Rellenar Frase (aiService, clozeText, ClozeMode)
    games/          # Juegos
server/             # backend opcional: proxy a Gemini (la key vive aquí)
  index.js          # Express: /api/health + /api/generate-sentence
  .env.example      # plantilla; copiar a .env (ignorado por git)
```

## Añadir un nuevo modo (pestaña)

Edita `src/features/modes.tsx` y añade una entrada a `MODES`:

```tsx
{ id: 'quiz', label: 'Quiz', icon: SomeIcon, element: <QuizMode /> }
```

El `Layout` y la `TabBar` se construyen desde esa lista, así que no hace falta
tocar ningún otro archivo.
```
