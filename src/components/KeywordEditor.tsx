import { useRef, useState, type FormEvent } from 'react'
import { normalize } from '~lib/classifier/keyword-classifier'

const MAX_KEYWORDS = 500 // matches the profile schema; the byte limit is enforced on save

interface Props {
  readonly label: string
  readonly help: string
  readonly keywords: readonly string[]
  readonly onChange: (next: readonly string[]) => void
}

const has = (list: readonly string[], value: string, ignoreIndex = -1) =>
  list.some((k, i) => i !== ignoreIndex && normalize(k) === normalize(value))

/** Add / edit / remove a list of keywords. Never mutates `keywords`. */
export function KeywordEditor({ label, help, keywords, onChange }: Props) {
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<{ index: number; value: string } | null>(null)
  // Enter/Escape unmount the input, which can fire a trailing blur: swallow that one blur.
  const skipBlur = useRef(false)

  const add = (e: FormEvent) => {
    e.preventDefault()
    const value = draft.trim()
    if (!value || keywords.length >= MAX_KEYWORDS || has(keywords, value)) return
    onChange([...keywords, value])
    setDraft('')
  }

  const startEdit = (index: number, value: string) => {
    skipBlur.current = false
    setEditing({ index, value })
  }

  const commitEdit = () => {
    if (skipBlur.current) {
      skipBlur.current = false
      return
    }
    if (!editing) return
    const value = editing.value.trim()
    const unchanged = value === keywords[editing.index]
    setEditing(null)
    if (unchanged) return
    if (!value) onChange(keywords.filter((_, i) => i !== editing.index))
    else if (!has(keywords, value, editing.index)) {
      onChange(keywords.map((k, i) => (i === editing.index ? value : k)))
    }
  }

  return (
    <section className="card">
      <h2>{label}</h2>
      <p className="help">{help}</p>
      <form onSubmit={add} className="row">
        <input
          aria-label={`Add to ${label}`}
          value={draft}
          maxLength={100}
          placeholder="Add a keyword or phrase…"
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" disabled={keywords.length >= MAX_KEYWORDS}>
          Add
        </button>
      </form>
      <ul className="chips">
        {keywords.map((k, i) => (
          <li key={`${k}-${i}`}>
            {editing?.index === i ? (
              <input
                autoFocus
                aria-label={`Edit ${k}`}
                value={editing.value}
                maxLength={100}
                onChange={(e) => setEditing({ index: i, value: e.target.value })}
                onBlur={commitEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    commitEdit()
                    skipBlur.current = true
                  } else if (e.key === 'Escape') {
                    skipBlur.current = true
                    setEditing(null)
                  }
                }}
              />
            ) : (
              <>
                <button className="chip" onClick={() => startEdit(i, k)}>
                  {k}
                </button>
                <button
                  className="x"
                  aria-label={`Remove ${k}`}
                  onClick={() => onChange(keywords.filter((_, j) => j !== i))}
                >
                  ×
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
