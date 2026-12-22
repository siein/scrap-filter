import type { ClassificationResult, InterestProfile, PostMetadata } from '~types'

/** Lowercase, strip diacritics, collapse whitespace. */
export function normalize(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** CJK, Thai, Lao, Khmer, Myanmar: words are not separated by spaces, so match by substring. */
const NO_WORD_SPACES =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Whole-word/phrase match. A plain `\b` breaks on keywords like "c++", so we use
 * Unicode-aware letter/number lookarounds instead.
 */
function containsTerm(haystack: string, term: string): boolean {
  // Scripts written without spaces between words have no "word boundary" to test for.
  if (NO_WORD_SPACES.test(term)) return haystack.includes(term)
  const re = new RegExp(
    `(?<![\\p{L}\\p{N}\\p{M}])${escapeRegExp(term)}(?![\\p{L}\\p{N}\\p{M}])`,
    'u',
  )
  return re.test(haystack)
}

function cleanTerms(terms: readonly string[]): string[] {
  return terms.map(normalize).filter((t) => t.length > 0)
}

function searchableText(post: PostMetadata): string {
  // Normalise each field separately and join with a newline that normalize() never sees,
  // so a multi-word keyword cannot match across a title/author boundary.
  return [post.title, post.description, post.author, ...(post.tags ?? [])]
    .filter((p): p is string => typeof p === 'string' && p.length > 0)
    .map(normalize)
    .join('\n')
}

/**
 * Decide whether a post should be hidden. Pure function: no I/O, no mutation.
 * Future matchers (e.g. embeddings) should expose the same shape; see ARCHITECTURE.md.
 */
export function classify(post: PostMetadata, profile: InterestProfile): ClassificationResult {
  if (!profile.enabled || !profile.platforms[post.platform]) {
    return { hide: false, reason: 'disabled', matched: [] }
  }

  // A blocked channel/page/account is an exact identity match, so it never over- or under-matches
  // the way a name used as a keyword can.
  const source = post.source
  if (source && profile.blockedSources.some((s) => s.id === source.id)) {
    return { hide: true, reason: 'blocked-source', matched: [source.name] }
  }

  const text = searchableText(post)
  const blocked = cleanTerms(profile.blocked).filter((t) => containsTerm(text, t))
  if (blocked.length > 0) {
    return { hide: true, reason: 'blocked-keyword', matched: blocked }
  }

  if (profile.mode === 'blocklist') {
    return { hide: false, reason: 'no-rules', matched: [] }
  }

  const interests = cleanTerms(profile.interests)
  if (interests.length === 0) {
    return { hide: false, reason: 'no-rules', matched: [] }
  }

  const matched = interests.filter((t) => containsTerm(text, t))
  return matched.length > 0
    ? { hide: false, reason: 'interest-match', matched }
    : { hide: true, reason: 'no-interest-match', matched: [] }
}
