const STOP = new Set(
  (
    'this that with from have your about what when where which their there they them then than will would could should ' +
    'just like more most some into over also been being were does doing each other only very much many such make made ' +
    'here these those after before again because while through during between under video post posts reel reels shorts watch ' +
    'follow share comment like subscribe new best top'
  ).split(' '),
)

/**
 * Suggest a few distinctive words from a post to offer as "hide posts mentioning ..." choices.
 * Longer words tend to be more specific, so they rank first. Pure and deterministic.
 */
export function suggestKeywords(text: string, max = 4): string[] {
  const words =
    text
      .toLowerCase()
      .normalize('NFKC')
      .match(/[\p{L}][\p{L}\p{N}'-]{3,23}/gu) ?? []
  const seen = new Set<string>()
  for (const w of words) if (!STOP.has(w)) seen.add(w)
  return [...seen].sort((a, b) => b.length - a.length).slice(0, max)
}
