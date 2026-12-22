import browser from 'webextension-polyfill'
import { BRAND_NAME } from '~config/brand'
import { useProfile } from '~lib/use-profile'
import '~styles.css'

export default function Popup() {
  const { profile, loaded, update } = useProfile()
  if (!loaded) return <main className="popup">Loading…</main>

  return (
    <main className="popup">
      <h1>{BRAND_NAME}</h1>
      <label className="row">
        <input
          type="checkbox"
          checked={profile.enabled}
          onChange={(e) => update((p) => ({ ...p, enabled: e.target.checked }))}
        />
        Filtering {profile.enabled ? 'on' : 'off'}
      </label>
      <p className="help">
        {profile.interests.length} interests · {profile.blocked.length} blocked words
      </p>
      <button onClick={() => browser.runtime.openOptionsPage()}>Edit keywords</button>
    </main>
  )
}
