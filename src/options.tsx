import { useRef, useState } from 'react'
import { BRAND_NAME, BRAND_TAGLINE } from '~config/brand'
import { clearManualHidden } from '~lib/manual-hidden'
import { parseProfileStrict } from '~lib/storage/profile-schema'
import { useProfile } from '~lib/use-profile'
import type { FilterMode, PlatformId } from '~types'
import { KeywordEditor } from '~components/KeywordEditor'
import '~styles.css'

const PLATFORMS: ReadonlyArray<{ id: PlatformId; label: string; ready: boolean }> = [
  { id: 'youtube', label: 'YouTube', ready: true },
  { id: 'facebook', label: 'Facebook', ready: true },
  { id: 'instagram', label: 'Instagram', ready: true },
]

export default function Options() {
  const { profile, loaded, error, update } = useProfile()
  const [importError, setImportError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  if (!loaded) return <main className="page">Loading…</main>

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'interest-profile.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000) // Firefox needs the URL to outlive click()
  }

  const importJson = async (file: File) => {
    try {
      const next = parseProfileStrict(JSON.parse(await file.text()))
      await update(() => next)
      setImportError(null)
    } catch {
      setImportError('That file is not a valid profile.')
    }
  }

  return (
    <main className="page">
      <h1>{BRAND_NAME}</h1>
      <p className="help">{BRAND_TAGLINE}</p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      <section className="card">
        <label className="row">
          <input
            type="checkbox"
            checked={profile.enabled}
            onChange={(e) => update((p) => ({ ...p, enabled: e.target.checked }))}
          />
          Filtering enabled
        </label>
        <label className="row">
          Mode
          <select
            value={profile.mode}
            onChange={(e) => update((p) => ({ ...p, mode: e.target.value as FilterMode }))}
          >
            <option value="allowlist">Only show what matches my interests</option>
            <option value="blocklist">Only hide what matches my blocked words</option>
          </select>
        </label>
      </section>

      <KeywordEditor
        label="Interests"
        help="In “only show” mode, anything that doesn't mention one of these is hidden. Matches whole words/phrases in titles, channels and descriptions."
        keywords={profile.interests}
        onChange={(interests) => update((p) => ({ ...p, interests }))}
      />
      <KeywordEditor
        label="Blocked words"
        help="Anything mentioning these is always hidden, in either mode."
        keywords={profile.blocked}
        onChange={(blocked) => update((p) => ({ ...p, blocked }))}
      />

      <section className="card">
        <h2>On-page button</h2>
        <label className="row">
          <input
            type="checkbox"
            checked={profile.showButton}
            onChange={(e) => update((p) => ({ ...p, showButton: e.target.checked }))}
          />
          Show a hide button on each post and video
        </label>
        <p className="help">
          Click it to hide that item, everything from its author, or anything mentioning a word from
          it. Every hide can be undone.
        </p>
        <div className="row">
          <button onClick={() => void clearManualHidden()}>Unhide everything I hid by hand</button>
        </div>
      </section>

      <section className="card">
        <h2>Hidden channels, pages and accounts</h2>
        {profile.blockedSources.length === 0 ? (
          <p className="help">None yet. Use the on-page button to hide everything from one.</p>
        ) : (
          profile.blockedSources.map((s) => (
            <div className="row" key={s.id}>
              <span>
                {s.name} <small>({s.id.split(':')[0]})</small>
              </span>
              <button
                aria-label={`Stop hiding ${s.name}`}
                onClick={() =>
                  update((p) => ({
                    ...p,
                    blockedSources: p.blockedSources.filter((x) => x.id !== s.id),
                  }))
                }
              >
                Remove
              </button>
            </div>
          ))
        )}
      </section>

      <section className="card">
        <h2>Platforms</h2>
        {PLATFORMS.map(({ id, label, ready }) => (
          <label className="row" key={id}>
            <input
              type="checkbox"
              disabled={!ready}
              checked={profile.platforms[id]}
              onChange={(e) =>
                update((p) => ({ ...p, platforms: { ...p.platforms, [id]: e.target.checked } }))
              }
            />
            {label}
          </label>
        ))}
      </section>

      <section className="card">
        <h2>Backup</h2>
        <div className="row">
          <button onClick={exportJson}>Export</button>
          <button onClick={() => fileRef.current?.click()}>Import</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void importJson(f)
              e.target.value = ''
            }}
          />
        </div>
        {importError && (
          <p role="alert" className="error">
            {importError}
          </p>
        )}
      </section>
    </main>
  )
}
