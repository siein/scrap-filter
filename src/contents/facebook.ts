import type { PlasmoCSConfig } from 'plasmo'
import { createFacebookAdapter } from '~adapters/facebook/facebook-adapter'
import { withManualHidden } from '~lib/manual-hidden'
import { requestClassification } from '~lib/messages'
import { startOverlay } from '~lib/overlay'
import { startRunner } from '~lib/runner'
import { onProfileChange } from '~lib/storage/profile-storage'

export const config: PlasmoCSConfig = {
  matches: ['https://www.facebook.com/*'],
  run_at: 'document_idle',
}

const adapter = createFacebookAdapter()
const runner = startRunner({ adapter, classify: withManualHidden(requestClassification) })
// The on-page hide button. Placed away from Facebook's own corner buttons.
startOverlay({ adapter, side: 'right', top: 10, offset: 96 })

// Only a profile change needs every item re-classified; new posts are picked up by the runner's
// MutationObserver as the feed renders (Facebook is a SPA).
onProfileChange(() => runner.rescan())
