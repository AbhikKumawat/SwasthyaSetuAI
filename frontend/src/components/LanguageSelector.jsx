import React from 'react'

export default function LanguageSelector({ languages, value, onChange, placeholder }) {
  const scheduled = languages.filter(l => l.is_scheduled)
  const dialects  = languages.filter(l => l.is_dialect)
  const other     = languages.filter(l => !l.is_scheduled && !l.is_dialect)

  return (
    <select className="lang-select" value={value} onChange={e => onChange(e.target.value)}>
      <option value="">{placeholder || 'Select a language...'}</option>
      {other.length > 0 && (
        <optgroup label="English">
          {other.map(l => (
            <option key={l.code} value={l.code}>{l.name} ({l.native_name})</option>
          ))}
        </optgroup>
      )}
      {scheduled.length > 0 && (
        <optgroup label="22 Scheduled Indian Languages">
          {scheduled.map(l => (
            <option key={l.code} value={l.code}>{l.native_name} — {l.name}</option>
          ))}
        </optgroup>
      )}
      {dialects.length > 0 && (
        <optgroup label="Regional Dialects (Manual Text Entry)">
          {dialects.map(l => (
            <option key={l.code} value={l.code}>{l.native_name} — {l.name}</option>
          ))}
        </optgroup>
      )}
    </select>
  )
}
