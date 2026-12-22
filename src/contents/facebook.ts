import type { PlasmoCSConfig } from 'plasmo'
import { createFacebookAdapter } from '~adapters/facebook/facebook-adapter'
import { requestClassification } from '~lib/messages'
import { startRunner } from '~lib/runner'
import { onProfileChange } from '~lib/storage/profile-storage'

export const config: PlasmoCSConfig = {
  matches: ['https://www.facebook.com/*'],
  run_at: 'document_idle',
}

const runner = startRunner({ adapter: createFacebookAdapter(), classify: requestClassification })

// Only a profile change needs every item re-classified; new posts are picked up by the runner's
// MutationObserver as the feed renders (Facebook is a SPA).
onProfileChange(() => runner.rescan())
