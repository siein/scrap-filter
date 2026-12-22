import { useCallback, useEffect, useRef, useState } from 'react'
import type { InterestProfile } from '~types'
import { DEFAULT_PROFILE } from '~lib/storage/profile-schema'
import { loadProfile, onProfileChange, saveProfile } from '~lib/storage/profile-storage'

/**
 * React binding for the stored profile.
 * - `update` takes a pure function (no in-place mutation) and applies it to the LATEST profile,
 *   so two updates in the same tick can't overwrite each other.
 * - Saves are serialised, and a failed save rolls the UI back to what is actually stored.
 */
export function useProfile() {
  const [profile, setProfile] = useState<InterestProfile>(DEFAULT_PROFILE)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const latest = useRef<InterestProfile>(DEFAULT_PROFILE)
  const saves = useRef<Promise<void>>(Promise.resolve())

  const apply = useCallback((next: InterestProfile) => {
    latest.current = next
    setProfile(next)
  }, [])

  useEffect(() => {
    let alive = true
    loadProfile()
      .then((p) => {
        if (!alive) return
        apply(p)
        setLoaded(true)
      })
      .catch(() => {
        if (!alive) return
        setError('Could not load settings.')
        setLoaded(true)
      })
    const off = onProfileChange((p) => alive && apply(p))
    return () => {
      alive = false
      off()
    }
  }, [apply])

  const update = useCallback(
    (fn: (p: InterestProfile) => InterestProfile): Promise<void> => {
      const previous = latest.current
      const next = fn(previous)
      apply(next)
      saves.current = saves.current.then(async () => {
        try {
          await saveProfile(next)
          setError(null)
        } catch (err) {
          // Roll back only if nothing newer has been applied since.
          if (latest.current === next) apply(previous)
          setError(err instanceof Error ? err.message : 'Could not save settings.')
        }
      })
      return saves.current
    },
    [apply],
  )

  return { profile, loaded, error, update }
}
