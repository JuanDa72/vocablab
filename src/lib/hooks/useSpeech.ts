/**
 * Thin React hook over the speech service (src/lib/speech.ts).
 *
 * Exposes an `isSupported` flag, the current English voice list, and `speak`
 * helpers so components can wire up audio buttons without touching the Web
 * Speech API directly. Re-renders when the browser finishes loading voices.
 */
import { useCallback, useEffect, useState } from 'react'
import {
  SLOW_RATE,
  NORMAL_RATE,
  cancel,
  getEnglishVoices,
  isSupported as speechIsSupported,
  onVoicesChanged,
  speak as speakText,
} from '../speech'

export interface UseSpeechResult {
  /** Whether the browser supports speech synthesis at all. */
  isSupported: boolean
  /** Available English voices (may be empty until the engine loads them). */
  voices: SpeechSynthesisVoice[]
  /** Speak at normal rate (1.0x). No-op reject-safe when unsupported. */
  speak: (text: string) => void
  /** Speak slowly (0.75x) for pronunciation practice. */
  speakSlow: (text: string) => void
  /** Stop any current utterance. */
  stop: () => void
}

export function useSpeech(): UseSpeechResult {
  const supported = speechIsSupported()
  // Voice list starts from the current cache (initializer) and is kept in sync via
  // the service's voiceschanged subscription — no synchronous setState needed here.
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getEnglishVoices())

  useEffect(() => {
    if (!supported) return
    return onVoicesChanged((next) => setVoices(next))
  }, [supported])

  useEffect(() => {
    // Avoid leaving speech running when a mode unmounts.
    return () => cancel()
  }, [])

  const run = useCallback(
    (text: string, rate: number) => {
      if (!supported) return
      // Swallow rejections (e.g. unsupported / interrupted) so callers stay simple.
      void speakText(text, { rate }).catch(() => undefined)
    },
    [supported],
  )

  const speak = useCallback((text: string) => run(text, NORMAL_RATE), [run])
  const speakSlow = useCallback((text: string) => run(text, SLOW_RATE), [run])
  const stop = useCallback(() => cancel(), [])

  return { isSupported: supported, voices, speak, speakSlow, stop }
}
