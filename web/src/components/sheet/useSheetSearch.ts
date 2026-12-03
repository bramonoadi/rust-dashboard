import { useEffect, useRef, useState } from "react"

const SEARCH_DELAY_MS = 300

/**
 * Text for a list's search box, kept in step with the `q` in the URL.
 * Typing calls `commit` after a short pause, so each keystroke is not a request;
 * when the URL changes from outside (top bar search, back button) the box follows it.
 */
export function useSheetSearch(urlQ: string | undefined, commit: (q: string | undefined) => void) {
  const [query, setQuery] = useState(urlQ ?? "")
  const [syncedQ, setSyncedQ] = useState(urlQ)
  if (syncedQ !== urlQ) {
    setSyncedQ(urlQ)
    setQuery(urlQ ?? "")
  }

  // Always call the latest commit without restarting the timer on every render.
  const commitRef = useRef(commit)
  useEffect(() => {
    commitRef.current = commit
  })

  useEffect(() => {
    const next = query.trim() || undefined
    if (next === urlQ) return
    const timer = window.setTimeout(() => commitRef.current(next), SEARCH_DELAY_MS)
    return () => window.clearTimeout(timer)
    // Only typing starts the timer; urlQ changes are handled above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  return [query, setQuery] as const
}
