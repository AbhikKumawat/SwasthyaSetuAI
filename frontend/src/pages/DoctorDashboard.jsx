import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  ArrowRight, CheckCircle2, ClipboardList, Edit3, FileText, Languages, Mic, RefreshCw,
  RotateCcw, Send, ShieldAlert, ShieldCheck, Square, Stethoscope, Trash2, Volume2
} from 'lucide-react'
import {
  fetchLanguages,
  listConsultations,
  transcribeAudio,
  translateText,
  textToSpeech,
  doctorRespond,
  deleteConsultation,
  clearConsultations,
} from '../services/api'
import LanguageSelector from '../components/LanguageSelector.jsx'
import Alert from '../components/Alert.jsx'
import PortalBackdrop from '../components/PortalBackdrop.jsx'
import '../styles/DoctorDashboard.css'

const QUICK_PHRASES = [
  'Please explain when these symptoms started.',
  'Take Paracetamol 500mg twice daily after food for 3 days.',
  'Drink plenty of clean fluids and take adequate rest.',
  'Please visit the nearest Primary Health Centre for a physical examination.',
]

const DOCTOR_LANG_STORAGE_KEY = 'ssai_doctor_language'

function readSavedDoctorLang() {
  try {
    return localStorage.getItem(DOCTOR_LANG_STORAGE_KEY) || 'en-IN'
  } catch {
    return 'en-IN'
  }
}

export default function DoctorDashboard() {
  const [consultations, setConsultations] = useState([])
  const [filter, setFilter] = useState('all')
  const [selected, setSelected] = useState(null)
  const [languages, setLanguages] = useState([])
  const [doctorLang, setDoctorLang] = useState(readSavedDoctorLang)

  // Patient symptoms auto-translated into Doctor's chosen language
  const [patientSymptomsInDocLang, setPatientSymptomsInDocLang] = useState('')
  const [translatingSymptoms, setTranslatingSymptoms] = useState(false)
  const [symptomTranslateWarn, setSymptomTranslateWarn] = useState('')

  // Doctor response (Voice or Text)
  const [doctorResp, setDoctorResp] = useState('')
  const [replyInputMode, setReplyInputMode] = useState('text') // 'text' | 'voice'
  const [mixedVoice, setMixedVoice] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recTimer, setRecTimer] = useState(0)
  const [docAudioBlob, setDocAudioBlob] = useState(null)
  const [docAudioUrl, setDocAudioUrl] = useState(null)

  const [translatedResp, setTranslatedResp] = useState('')
  const [translationGenerated, setTranslationGenerated] = useState(false)
  const [translationSupported, setTranslationSupported] = useState(true)
  const [ttsAudioUrl, setTtsAudioUrl] = useState(null)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [warn, setWarn] = useState('')
  const [safetyNotes, setSafetyNotes] = useState([])
  const [submitted, setSubmitted] = useState(false)
  const [approved, setApproved] = useState(false)
  const [confirmClearMode, setConfirmClearMode] = useState(null) // null | 'responded' | 'all'

  const mrRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)

  useEffect(() => {
    fetchLanguages().then(r => setLanguages(r.data)).catch(() => {})
    loadConsultations()
  }, [])

  const loadConsultations = () => {
    listConsultations()
      .then(r => setConsultations(r.data))
      .catch(() => setError('Failed to load consultations from backend.'))
  }

  const getLangObj = (code) =>
    languages.find(x => x.code === code || x.short_code === code)

  const getLangName = (code) => {
    if (!code) return 'Not set'
    const l = getLangObj(code)
    return l ? `${l.name} (${l.native_name})` : code
  }

  const getShortLang = (code) => {
    if (!code) return 'Doctor'
    const l = getLangObj(code)
    return l ? l.name : code
  }

  const translatePatientSymptoms = useCallback(async (c, targetLang) => {
    if (!c) return
    setSymptomTranslateWarn('')
    if (c.patient_language === targetLang) {
      setPatientSymptomsInDocLang(c.original_text)
      return
    }
    // Reuse stored translation only if doctor language matches & it isn't empty
    if (c.doctor_language === targetLang && c.translated_text?.trim()) {
      setPatientSymptomsInDocLang(c.translated_text)
      return
    }

    setTranslatingSymptoms(true)
    setPatientSymptomsInDocLang('')
    try {
      const r = await translateText({
        text: c.original_text,
        source_language: c.patient_language,
        target_language: targetLang,
      })
      const data = r.data
      if (data.warning) setSymptomTranslateWarn(data.warning)
      if (data.supported !== false && data.translated_text) {
        setPatientSymptomsInDocLang(data.translated_text)
      } else {
        setPatientSymptomsInDocLang('')
      }
    } catch (e) {
      setSymptomTranslateWarn(
        e?.response?.data?.detail || 'Could not translate patient symptoms into the selected doctor language.'
      )
      setPatientSymptomsInDocLang(c.translated_text || '')
    } finally {
      setTranslatingSymptoms(false)
    }
  }, [])

  const selectConsultation = (c) => {
    setSelected(c)
    setDoctorResp(c.doctor_response_original || '')
    setDocAudioBlob(null)
    setDocAudioUrl(null)
    setRecording(false)
    setRecTimer(0)
    if (timerRef.current) clearInterval(timerRef.current)
    setTranslatedResp(c.doctor_response_translated || '')
    setTranslationGenerated(Boolean(c.doctor_response_translated))
    setTranslationSupported(true)
    setTtsAudioUrl(null)
    setError('')
    setWarn('')
    setSafetyNotes(c.safety_warnings || [])
    setSubmitted(false)
    setApproved(Boolean(c.doctor_approved))

    translatePatientSymptoms(c, doctorLang)
  }

  const handleDoctorLangChange = (nextLang) => {
    if (!nextLang) return
    setDoctorLang(nextLang)
    try {
      localStorage.setItem(DOCTOR_LANG_STORAGE_KEY, nextLang)
    } catch {
      // ignore storage errors
    }
    if (selected) {
      translatePatientSymptoms(selected, nextLang)
      // Reset pending draft translation if doctor switched response language
      if (!selected.doctor_approved) {
        setTranslationGenerated(false)
        setTranslatedResp('')
        setTtsAudioUrl(null)
        setApproved(false)
      }
    }
  }

  const fmtTime = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

  const startDoctorRec = useCallback(async () => {
    setError('')
    setWarn('')
    setDocAudioBlob(null)
    setDocAudioUrl(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      chunksRef.current = []
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : ''
      const mr = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      mrRef.current = mr
      mr.ondataavailable = e => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
      }
      mr.onstop = () => {
        const rawType = mr.mimeType || 'audio/webm'
        const cleanType = rawType.split(';')[0].trim().toLowerCase() || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type: cleanType })
        setDocAudioBlob(blob)
        setDocAudioUrl(URL.createObjectURL(blob))
        stream.getTracks().forEach(t => t.stop())
        if (timerRef.current) clearInterval(timerRef.current)
      }
      mr.start()
      setRecording(true)
      setRecTimer(0)
      timerRef.current = setInterval(() => setRecTimer(t => t + 1), 1000)
    } catch {
      setError('Microphone access was denied or unavailable. Switch to Text mode or allow mic permissions.')
    }
  }, [])

  const stopDoctorRec = useCallback(() => {
    if (mrRef.current && recording) {
      mrRef.current.stop()
      setRecording(false)
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [recording])

  const translateDoctorText = async (sourceText, autoGenerateAudio = false) => {
    if (!sourceText.trim()) {
      setError('Please enter or record your response before translating.')
      return
    }
    setError('')
    setWarn('')
    setSafetyNotes([])
    const r = await translateText({
      text: sourceText,
      source_language: doctorLang,
      target_language: selected.patient_language,
    })
    const data = r.data
    setTranslationSupported(data.supported !== false)
    if (data.warning) setWarn(data.warning)
    if (data.safety_notes?.length) setSafetyNotes(data.safety_notes)
    const nextTranslated = data.supported !== false ? (data.translated_text || '') : ''
    setTranslatedResp(nextTranslated)
    setTranslationGenerated(true)
    setApproved(false)

    if (autoGenerateAudio && data.supported !== false && nextTranslated.trim()) {
      const patLangObj = getLangObj(selected.patient_language)
      if (patLangObj?.capabilities?.tts) {
        try {
          const ttsRes = await textToSpeech({
            text: nextTranslated,
            language_code: selected.patient_language,
          })
          const ttsData = ttsRes.data
          if (ttsData.supported && ttsData.audio_base64) {
            const bytes = atob(ttsData.audio_base64)
            const arr = new Uint8Array(bytes.length)
            for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i)
            setTtsAudioUrl(URL.createObjectURL(new Blob([arr], { type: ttsData.content_type || 'audio/wav' })))
          }
        } catch {
          // non-fatal: doctor can still manually preview audio or send text
        }
      }
    }
  }

  const handleTranslate = async () => {
    if (!doctorResp.trim()) {
      setError('Please enter your response before translating.')
      return
    }
    setLoading(true)
    try {
      await translateDoctorText(doctorResp, false)
    } catch (e) {
      setError(e?.response?.data?.detail || 'Translation request failed.')
    } finally {
      setLoading(false)
    }
  }

  const handleDoctorVoiceTranscribe = async (andTranslate = true) => {
    if (!docAudioBlob) return
    setLoading(true)
    setError('')
    setWarn('')
    setTtsAudioUrl(null)
    try {
      const form = new FormData()
      const ext = (docAudioBlob.type.split('/')[1] || 'webm').split(';')[0]
      form.append('audio', docAudioBlob, `doctor_recording.${ext}`)
      form.append('language_code', doctorLang)
      form.append('auto_detect', 'false')
      form.append('mixed_language', String(mixedVoice))

      const r = await transcribeAudio(form)
      const data = r.data
      if (data.warning) setWarn(data.warning)
      if (!data.supported || !data.transcript?.trim()) {
        return
      }
      setDoctorResp(data.transcript)
      if (andTranslate) {
        await translateDoctorText(data.transcript, true)
      } else {
        setReplyInputMode('text')
      }
    } catch (e) {
      setError(e?.response?.data?.detail || 'Voice transcription failed. Try again or switch to Text mode.')
    } finally {
      setLoading(false)
    }
  }

  const handleTTS = async () => {
    if (!translatedResp.trim()) return
    setLoading(true)
    setWarn('')
    setTtsAudioUrl(null)
    try {
      const r = await textToSpeech({
        text: translatedResp,
        language_code: selected.patient_language,
      })
      const data = r.data
      if (data.warning) setWarn(data.warning)
      if (data.supported && data.audio_base64) {
        const bytes = atob(data.audio_base64)
        const arr = new Uint8Array(bytes.length)
        for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i)
        setTtsAudioUrl(URL.createObjectURL(new Blob([arr], { type: data.content_type || 'audio/wav' })))
      }
    } catch (e) {
      setWarn(e?.response?.data?.detail || 'Audio generation unavailable for this language.')
    } finally {
      setLoading(false)
    }
  }

  const handleSend = async () => {
    if (!translatedResp.trim()) {
      setError('Translated patient response cannot be empty.')
      return
    }
    if (!approved) {
      setError('Doctor verification checkbox must be confirmed before sharing with the patient.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const r = await doctorRespond(selected.id, {
        doctor_response_original: doctorResp,
        doctor_response_translated: translatedResp,
        doctor_language: doctorLang,
        patient_language: selected.patient_language,
        doctor_approved: approved,
      })
      setSelected(r.data)
      setSubmitted(true)
      loadConsultations()
    } catch (e) {
      setError(e?.response?.data?.detail || 'Failed to send response.')
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteOne = async (id, e) => {
    if (e) e.stopPropagation()
    setError('')
    try {
      await deleteConsultation(id)
      if (selected?.id === id) {
        setSelected(null)
        setSubmitted(false)
      }
      setConsultations(prev => prev.filter(c => c.id !== id))
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to delete consultation.')
    }
  }

  const handleBulkClear = async (statusFilter) => {
    setError('')
    try {
      await clearConsultations(statusFilter === 'all' ? undefined : statusFilter)
      setConfirmClearMode(null)
      if (statusFilter === 'all' || selected?.status === statusFilter) {
        setSelected(null)
        setSubmitted(false)
      }
      loadConsultations()
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to clear consultation history.')
    }
  }

  const visibleConsults = consultations.filter(c => {
    if (filter === 'pending') return c.status !== 'responded'
    if (filter === 'responded') return c.status === 'responded'
    return true
  })

  return (
    <div className="doctor-page fade-in">
      <PortalBackdrop variant="doctor" />
      <div className="doctor-hero-bar">
        <div>
          <div className="page-eyebrow" style={{ color: 'var(--indigo-600)' }}>
            <Stethoscope size={14} /> Clinician Review &amp; Response Console
          </div>
          <h1>Patient Consultation Queue</h1>
          <p>Select your preferred language below. Patient symptoms convert automatically into your language, and your reply converts back to theirs.</p>
        </div>

        <div className="doctor-lang-picker">
          <label className="form-label" htmlFor="doctor-working-lang">
            <Languages size={14} /> Doctor&apos;s Language
          </label>
          <LanguageSelector
            languages={languages}
            value={doctorLang}
            onChange={handleDoctorLangChange}
            placeholder="Select doctor language..."
          />
        </div>
      </div>

      {error && <Alert type="error">{error}</Alert>}
      {warn && <Alert type="warn">{warn}</Alert>}

      <div className="doctor-layout">
        {/* ── Sidebar Queue ─────────────────────────────────── */}
        <aside className="consult-sidebar">
          <div className="sidebar-head">
            <h3><ClipboardList size={15} /> Consultations ({consultations.length})</h3>
            <button className="btn btn-secondary btn-sm" onClick={loadConsultations}>
              <RefreshCw size={13} /> Refresh
            </button>
          </div>

          <div className="sidebar-filters">
            {['all', 'pending', 'responded'].map(f => (
              <button
                key={f}
                className={`sidebar-filter-btn ${filter === f ? 'active' : ''}`}
                onClick={() => setFilter(f)}
              >
                {f === 'all' ? 'All' : f === 'pending' ? 'Pending' : 'Responded'}
              </button>
            ))}
          </div>

          {consultations.length > 0 && (
            <div className="sidebar-history-actions">
              {confirmClearMode ? (
                <div className="clear-confirm-bar">
                  <span>
                    {confirmClearMode === 'responded'
                      ? 'Delete all completed history?'
                      : 'Delete ALL consultations?'}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn-inline-danger"
                      onClick={() => handleBulkClear(confirmClearMode)}
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      className="btn-inline-neutral"
                      onClick={() => setConfirmClearMode(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {consultations.some(c => c.status === 'responded') && (
                    <button
                      type="button"
                      className="history-action-btn"
                      onClick={() => setConfirmClearMode('responded')}
                    >
                      <Trash2 size={12} /> Clear Responded
                    </button>
                  )}
                  <button
                    type="button"
                    className="history-action-btn danger"
                    onClick={() => setConfirmClearMode('all')}
                  >
                    <Trash2 size={12} /> Clear All
                  </button>
                </>
              )}
            </div>
          )}

          <div className="consult-list">
            {visibleConsults.length === 0 && (
              <div className="consult-empty">
                No consultations match this filter. Submit a case from the Patient portal to see it here.
              </div>
            )}
            {visibleConsults.map(c => (
              <div
                key={c.id}
                className={`consult-item ${selected?.id === c.id ? 'selected' : ''}`}
                onClick={() => selectConsultation(c)}
              >
                <div className="consult-item-top">
                  <span className="consult-item-langs">
                    {getShortLang(c.patient_language)} → {getShortLang(c.doctor_language || doctorLang)}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className={`consult-status ${c.status === 'responded' ? 'status-responded' : 'status-pending'}`}>
                      {c.status}
                    </span>
                    <button
                      type="button"
                      className="item-delete-btn"
                      title="Delete consultation"
                      aria-label={`Delete consultation ${c.id.slice(0, 8)}`}
                      onClick={(e) => handleDeleteOne(c.id, e)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div className="consult-item-preview">{c.original_text || c.translated_text}</div>
                <div className="consult-item-time mono">ID: {c.id.slice(0, 8)}</div>
              </div>
            ))}
          </div>
        </aside>

        {/* ── Main Consultation Workspace ────────────────────── */}
        <section>
          {!selected && (
            <div className="card detail-empty">
              <div className="detail-empty-icon"><FileText size={26} /></div>
              <h3>Select a Consultation</h3>
              <p className="hint" style={{ marginTop: 6 }}>
                Choose a patient case from the left queue to view symptoms translated into{' '}
                <strong>{getShortLang(doctorLang)}</strong>.
              </p>
            </div>
          )}

          {selected && !submitted && (
            <>
              {/* Patient Symptoms Card */}
              <div className="card fade-in">
                <div className="card-header-row">
                  <div className="card-title-group">
                    <span className="card-icon indigo"><FileText size={18} /></span>
                    <div>
                      <h2>Patient Symptoms</h2>
                      <p className="hint mono">Consultation ID: {selected.id}</p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={`consult-status ${selected.status === 'responded' ? 'status-responded' : 'status-pending'}`}>
                      {selected.status}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm btn-delete-outline"
                      onClick={() => handleDeleteOne(selected.id)}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>

                {symptomTranslateWarn && <Alert type="warn">{symptomTranslateWarn}</Alert>}

                <div className="translation-pair">
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Original ({getLangName(selected.patient_language)})</label>
                    <div className="text-display">{selected.original_text}</div>
                  </div>
                  <div className="translation-arrow"><ArrowRight size={18} /></div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Converted to {getLangName(doctorLang)}</label>
                    <div className="text-display accent">
                      {translatingSymptoms ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)' }}>
                          <span className="spinner dark" /> Translating into {getShortLang(doctorLang)}…
                        </span>
                      ) : patientSymptomsInDocLang ? (
                        patientSymptomsInDocLang
                      ) : (
                        <span className="hint">Automated translation unavailable for this language pair — see original patient text on the left.</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="disclaimer-banner" style={{ marginTop: 16 }}>
                  <ShieldAlert size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{selected.disclaimer}</span>
                </div>
              </div>

              {/* Doctor Response Composer */}
              <div className="card fade-in">
                <div className="card-header-row">
                  <div className="card-title-group">
                    <span className="card-icon indigo"><Stethoscope size={18} /></span>
                    <div>
                      <h2>Compose Doctor Response</h2>
                      <p className="hint">Respond by voice or text in {getShortLang(doctorLang)}. Your reply will be translated to {getShortLang(selected.patient_language)}.</p>
                    </div>
                  </div>

                  <div className="doctor-mode-tabs" role="tablist" aria-label="Doctor response input mode">
                    <button
                      type="button"
                      className={`doctor-mode-tab ${replyInputMode === 'voice' ? 'active' : ''}`}
                      onClick={() => setReplyInputMode('voice')}
                    >
                      <Mic size={14} /> Voice
                    </button>
                    <button
                      type="button"
                      className={`doctor-mode-tab ${replyInputMode === 'text' ? 'active' : ''}`}
                      onClick={() => setReplyInputMode('text')}
                    >
                      <Edit3 size={14} /> Text
                    </button>
                  </div>
                </div>

                {replyInputMode === 'voice' ? (
                  <div className="fade-in">
                    {getLangObj(doctorLang)?.capabilities?.stt !== false ? (
                      <>
                        <div className={`doc-record-stage ${recording ? 'recording' : ''}`}>
                          <button
                            type="button"
                            className={`doc-mic-btn ${recording ? 'recording' : ''}`}
                            onClick={recording ? stopDoctorRec : startDoctorRec}
                            aria-label={recording ? 'Stop voice response recording' : 'Record voice response'}
                          >
                            {recording ? <Square size={24} fill="currentColor" /> : <Mic size={28} />}
                          </button>
                          {recording ? (
                            <>
                              <div className="doc-record-timer">{fmtTime(recTimer)}</div>
                              <p className="hint">Recording in {getShortLang(doctorLang)} — click stop when finished.</p>
                            </>
                          ) : (
                            <p className="hint">
                              Tap the microphone to dictate your medical instructions in{' '}
                              <strong>{getShortLang(doctorLang)}</strong>.
                            </p>
                          )}
                        </div>

                        <label className="doc-codemix-toggle">
                          <input
                            type="checkbox"
                            checked={mixedVoice}
                            onChange={e => setMixedVoice(e.target.checked)}
                          />
                          <span>Mixed-language speech (Code-Mix, e.g. English + Hindi medication instructions)</span>
                        </label>

                        {docAudioUrl && (
                          <div className="audio-wrap">
                            <div className="form-label" style={{ marginBottom: 8 }}>
                              <Volume2 size={14} /> Recorded Voice Preview
                            </div>
                            <audio controls src={docAudioUrl} />
                            <div className="btn-group">
                              <button
                                type="button"
                                className="btn btn-indigo"
                                onClick={() => handleDoctorVoiceTranscribe(true)}
                                disabled={loading}
                              >
                                {loading
                                  ? <><span className="spinner" /> Transcribing &amp; Translating…</>
                                  : <>Transcribe &amp; Translate to {getShortLang(selected.patient_language)} <ArrowRight size={16} /></>}
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => handleDoctorVoiceTranscribe(false)}
                                disabled={loading}
                              >
                                <Edit3 size={15} /> Transcribe to Text Box
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => { setDocAudioBlob(null); setDocAudioUrl(null); setRecTimer(0) }}
                                disabled={loading}
                              >
                                <RotateCcw size={15} /> Re-record
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <Alert type="info">
                        Speech recognition is not supported for <strong>{getShortLang(doctorLang)}</strong>.
                        Please switch to <strong>Text</strong> mode to type your response.
                      </Alert>
                    )}
                  </div>
                ) : (
                  <div className="fade-in">
                    <div className="template-chips">
                      {QUICK_PHRASES.map(phrase => (
                        <button
                          key={phrase}
                          type="button"
                          className="template-chip"
                          onClick={() => setDoctorResp(prev => (prev ? `${prev} ${phrase}` : phrase))}
                        >
                          + {phrase}
                        </button>
                      ))}
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="doctor-reply-box">
                        Response in {getLangName(doctorLang)}
                      </label>
                      <textarea
                        id="doctor-reply-box"
                        value={doctorResp}
                        onChange={e => setDoctorResp(e.target.value)}
                        placeholder={`Enter instructions in ${getShortLang(doctorLang)}...`}
                        rows={4}
                      />
                    </div>

                    <div className="btn-group">
                      <button
                        className="btn btn-indigo"
                        onClick={handleTranslate}
                        disabled={loading || !doctorResp.trim()}
                      >
                        {loading
                          ? <><span className="spinner" /> Translating…</>
                          : <>Translate to {getShortLang(selected.patient_language)} <ArrowRight size={16} /></>}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          setError('')
                          setWarn('Manual translation mode — enter verified patient-language text below.')
                          setTranslationSupported(false)
                          setTranslationGenerated(true)
                          setApproved(false)
                        }}
                        disabled={loading || !doctorResp.trim()}
                      >
                        Enter Translation Manually
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Translation Verification & Approval Gate */}
              {translationGenerated && (
                <div className="card fade-in">
                  <div className="card-header-row">
                    <div className="card-title-group">
                      <span className="card-icon"><ShieldCheck size={18} /></span>
                      <div>
                        <h2>Verify &amp; Approve Translation</h2>
                        <p className="hint">Mandatory clinician approval is required before sharing with the patient.</p>
                      </div>
                    </div>
                  </div>

                  {!translationSupported && (
                    <Alert type="warn">
                      Automated translation is not supported for <strong>{getShortLang(selected.patient_language)}</strong>.
                      Enter an accurate human translation below.
                    </Alert>
                  )}

                  {safetyNotes.length > 0 && (
                    <Alert type="warn">
                      <strong>Safety Verification Needed:</strong> {safetyNotes.join(' ')}
                    </Alert>
                  )}

                  <div className="translation-pair">
                    <div className="form-group">
                      <label className="form-label" htmlFor="doctor-orig-edit">
                        Doctor Text ({getShortLang(doctorLang)}) — Editable
                      </label>
                      <textarea
                        id="doctor-orig-edit"
                        value={doctorResp}
                        onChange={e => setDoctorResp(e.target.value)}
                        rows={4}
                      />
                    </div>
                    <div className="translation-arrow"><ArrowRight size={18} /></div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="doctor-translated-edit">
                        Patient Sees ({getShortLang(selected.patient_language)}) — Editable
                      </label>
                      <textarea
                        id="doctor-translated-edit"
                        value={translatedResp}
                        onChange={e => setTranslatedResp(e.target.value)}
                        rows={4}
                      />
                    </div>
                  </div>

                  <div className="btn-group">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={handleTTS}
                      disabled={loading || !translatedResp.trim()}
                    >
                      <Volume2 size={16} /> Preview Patient Audio
                    </button>
                  </div>

                  {ttsAudioUrl && (
                    <div className="audio-wrap">
                      <div className="form-label" style={{ marginBottom: 8 }}>
                        <Volume2 size={14} /> Patient Voice Preview
                      </div>
                      <audio controls src={ttsAudioUrl} />
                    </div>
                  )}

                  <label className="approval-box">
                    <input
                      type="checkbox"
                      checked={approved}
                      onChange={e => setApproved(e.target.checked)}
                    />
                    <span>
                      I have reviewed the translated instructions, verified all medication names, dosages, units, and frequencies, and approve sharing this response with the patient.
                    </span>
                  </label>

                  <button
                    className="btn btn-success btn-lg"
                    onClick={handleSend}
                    disabled={loading || !approved || !translatedResp.trim()}
                  >
                    {loading ? <><span className="spinner" /> Sending…</> : <><Send size={16} /> Approve &amp; Send to Patient</>}
                  </button>
                </div>
              )}
            </>
          )}

          {selected && submitted && (
            <div className="card success-card fade-in">
              <div className="success-icon-circle">
                <CheckCircle2 size={32} />
              </div>
              <h2>Approved Response Delivered</h2>
              <p style={{ marginTop: 6 }}>
                The patient can now view and listen to your approved response in{' '}
                <strong>{getShortLang(selected.patient_language)}</strong> using ID <code className="mono">{selected.id}</code>.
              </p>
              <div className="btn-group" style={{ justifyContent: 'center' }}>
                <button className="btn btn-primary" onClick={() => setSubmitted(false)}>
                  Edit Response
                </button>
                <button className="btn btn-secondary" onClick={() => { setSelected(null); setSubmitted(false) }}>
                  Back to Queue
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
