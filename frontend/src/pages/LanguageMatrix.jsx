import React, { useState, useEffect } from 'react'
import { Check, Globe, Search, X } from 'lucide-react'
import { fetchCapabilities } from '../services/api'
import Alert from '../components/Alert.jsx'
import '../styles/LanguageMatrix.css'

const FILTERS = [
  'All',
  '22 Scheduled',
  'Regional Dialects',
  'STT Supported',
  'Translation Supported',
  'TTS Supported',
  'Missing Voice Output',
]

export default function LanguageMatrix() {
  const [matrix, setMatrix] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')

  useEffect(() => {
    fetchCapabilities()
      .then(r => {
        setMatrix(r.data)
        setLoading(false)
      })
      .catch(() => {
        setError('Unable to load language capability matrix from backend.')
        setLoading(false)
      })
  }, [])

  const filtered = matrix.filter(lang => {
    const q = search.trim().toLowerCase()
    const matchSearch =
      !q ||
      lang.name.toLowerCase().includes(q) ||
      lang.native_name.toLowerCase().includes(q) ||
      lang.code.toLowerCase().includes(q) ||
      lang.script.toLowerCase().includes(q)
    if (!matchSearch) return false
    if (filter === '22 Scheduled') return lang.is_scheduled
    if (filter === 'Regional Dialects') return lang.is_dialect
    if (filter === 'STT Supported') return lang.stt
    if (filter === 'Translation Supported') return lang.translation
    if (filter === 'TTS Supported') return lang.tts
    if (filter === 'Missing Voice Output') return !lang.tts
    return true
  })

  const CapCell = ({ supported, provider }) => (
    <td className="cap-cell" title={provider || 'Not supported — manual fallback used'}>
      <span className={`cap-icon ${supported ? 'yes' : 'no'}`}>
        {supported ? <Check size={14} strokeWidth={2.6} /> : <X size={14} strokeWidth={2.2} />}
      </span>
    </td>
  )

  return (
    <div className="matrix-page fade-in">
      <div className="page-hero">
        <div>
          <div className="page-eyebrow"><Globe size={14} /> Multilingual Capability Registry</div>
          <h1>Language Capability Matrix</h1>
          <p>
            Verified per-feature availability across all 22 Scheduled Indian Languages, English, and 8 regional dialects.
            Unsupported capabilities trigger manual entry rather than silent language substitution.
          </p>
        </div>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      {!loading && !error && (
        <div className="stats-strip">
          <div className="stat-card">
            <div className="stat-num">{matrix.length}</div>
            <div className="stat-label">Total Registered</div>
          </div>
          <div className="stat-card">
            <div className="stat-num">{matrix.filter(l => l.is_scheduled).length}</div>
            <div className="stat-label">Scheduled Languages</div>
          </div>
          <div className="stat-card">
            <div className="stat-num">{matrix.filter(l => l.stt).length}</div>
            <div className="stat-label">STT (Saaras v4)</div>
          </div>
          <div className="stat-card">
            <div className="stat-num">{matrix.filter(l => l.translation).length}</div>
            <div className="stat-label">Translate (Sarvam v1)</div>
          </div>
          <div className="stat-card">
            <div className="stat-num">{matrix.filter(l => l.tts).length}</div>
            <div className="stat-label">TTS (Bulbul v4 Flash)</div>
          </div>
        </div>
      )}

      <div className="matrix-controls">
        <div className="matrix-search-wrap">
          <Search size={16} className="matrix-search-icon" />
          <input
            type="text"
            className="matrix-search"
            placeholder="Search language, native script, script family, or BCP-47 code..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="filter-tabs">
          {FILTERS.map(f => (
            <button
              key={f}
              className={`filter-btn ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="spinner dark" /> Loading capability registry...
        </div>
      ) : (
        <>
          <div className="matrix-info">
            Showing <strong>{filtered.length}</strong> of <strong>{matrix.length}</strong> languages
          </div>

          <div className="matrix-table-wrap">
            <table className="matrix-table">
              <thead>
                <tr>
                  <th>Language</th>
                  <th>Native Script</th>
                  <th>Writing System</th>
                  <th>Code</th>
                  <th>Category</th>
                  <th style={{ textAlign: 'center' }}>STT</th>
                  <th style={{ textAlign: 'center' }}>Translate</th>
                  <th style={{ textAlign: 'center' }}>TTS</th>
                  <th style={{ textAlign: 'center' }}>Auto-Detect</th>
                  <th style={{ textAlign: 'center' }}>Code-Mix</th>
                  <th>Provider</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(lang => (
                  <tr key={lang.code} className={lang.is_dialect ? 'row-dialect' : ''}>
                    <td className="lang-name">{lang.name}</td>
                    <td className="lang-native">{lang.native_name}</td>
                    <td>{lang.script}</td>
                    <td className="lang-code"><code>{lang.code}</code></td>
                    <td>
                      <span className={`type-badge ${lang.is_scheduled ? 'scheduled' : lang.is_dialect ? 'dialect' : 'other'}`}>
                        {lang.is_scheduled ? 'Scheduled' : lang.is_dialect ? 'Dialect' : 'English'}
                      </span>
                    </td>
                    <CapCell supported={lang.stt} provider={lang.stt_provider} />
                    <CapCell supported={lang.translation} provider={lang.translation_provider} />
                    <CapCell supported={lang.tts} provider={lang.tts_provider} />
                    <CapCell supported={lang.auto_detect} provider={lang.stt_provider} />
                    <CapCell supported={lang.mixed_language} provider={lang.stt_provider} />
                    <td className="provider-text">{lang.provider_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="matrix-legend">
            <span><strong>Providers:</strong> STT / Auto-Detect / Code-Mix = Sarvam AI Saaras v4 • Translation = Sarvam Translate v1 • TTS = Sarvam Bulbul v4 Flash</span>
          </div>
        </>
      )}
    </div>
  )
}
