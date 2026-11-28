import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
  ArrowLeft, ArrowRight, Check, CheckCircle2, Copy, Edit3,
  Languages, Mic, MessageSquareText, RotateCcw, Search, Send, ShieldAlert,
  Sparkles, Square, Trash2, UserRound, Volume2, X
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  fetchLanguages,
  fetchLanguageDetail,
  transcribeAudio,
  translateText,
  textToSpeech,
  submitConsultation,
  getConsultation,
} from '../services/api'
import LanguageSelector from '../components/LanguageSelector.jsx'
import CapabilityBadge from '../components/CapabilityBadge.jsx'
import Alert from '../components/Alert.jsx'
import PortalBackdrop from '../components/PortalBackdrop.jsx'
import '../styles/PatientDashboard.css'

const STEPS = [
  { key: 'lang', label: 'Your Language' },
  { key: 'record', label: 'Voice / Text' },
  { key: 'verify', label: 'Verify Text' },
  { key: 'confirm', label: 'Submit' },
]

const STORAGE_KEY = 'ssai_recent_consultations'

function readRecentIds() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  } catch {
    return []
  }
}

function saveRecentId(id) {
  try {
    const prev = readRecentIds().filter(x => x !== id)
    localStorage.setItem(STORAGE_KEY, JSON.stringify([id, ...prev].slice(0, 6)))
  } catch {
    // ignore storage errors
  }
}

function removeRecentIdFromStorage(id) {
  try {
    const next = readRecentIds().filter(x => x !== id)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    return next
  } catch {
    return []
  }
}

function clearRecentIdsStorage() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore storage errors
  }
}

function Stepper({ current }) {
  const idx = STEPS.findIndex(s => s.key === current)
  return (
    <div className="stepper" aria-label="Consultation progress">
      {STEPS.map((s, i) => (
        <React.Fragment key={s.key}>
          <div className={`step-item ${i < idx ? 'done' : ''} ${i === idx ? 'active' : ''}`}>
            <div className="step-circle">{i < idx ? <Check size={14} strokeWidth={2.8} /> : i + 1}</div>
            <span className="step-label">{s.label}</span>
          </div>
          {i < STEPS.length - 1 && <div className={`step-line ${i < idx ? 'filled' : ''}`} />}
        </React.Fragment>
      ))}
    </div>
  )
}

export default function PatientDashboard() {
  const [mode, setMode] = useState('new') // 'new' | 'reply'
  const [step, setStep] = useState('lang')

  const [languages, setLanguages] = useState([])
  const [patientLang, setPatientLang] = useState('hi-IN')
  const [patLangDetail, setPatLangDetail] = useState(null)

  const [autoDetect, setAutoDetect] = useState(false)
  const [mixedLanguage, setMixedLanguage] = useState(false)

  const [recording, setRecording] = useState(false)
  const [timer, setTimer] = useState(0)
  const [audioBlob, setAudioBlob] = useState(null)
  const [audioUrl, setAudioUrl] = useState(null)

  const [transcript, setTranscript] = useState('')
  const [detectedLang, setDetectedLang] = useState(null)
  const [sttConfidence, setSttConfidence] = useState(null)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [warn, setWarn] = useState('')
  const [consultId, setConsultId] = useState('')
  const [copied, setCopied] = useState(false)

  // Reply lookup & patient-side re-translation state
  const [recentIds, setRecentIds] = useState(readRecentIds)
  const [lookupId, setLookupId] = useState('')
  const [consultRecord, setConsultRecord] = useState(null)
  const [replyTargetLang, setReplyTargetLang] = useState('')
  const [displayedReply, setDisplayedReply] = useState('')
  const [replyWarn, setReplyWarn] = useState('')
  const [replyAudioUrl, setReplyAudioUrl] = useState(null)
  const [replyTtsWarn, setReplyTtsWarn] = useState('')

  const mrRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)

  useEffect(() => {
    fetchLanguages()
      .then(r => setLanguages(r.data))
      .catch(() => setError('Unable to reach backend API. Ensure the backend service is running on port 8000.'))
  }, [])

  useEffect(() => {
    if (patientLang) {
      fetchLanguageDetail(patientLang)
        .then(r => setPatLangDetail(r.data))
        .catch(() => setPatLangDetail(null))
    } else {
      setPatLangDetail(null)
    }
  }, [patientLang])

  const getLangName = (code) => {
    if (!code) return 'Not set'
    const l = languages.find(x => x.code === code || x.short_code === code)
    return l ? `${l.name} (${l.native_name})` : code
  }

  const resetConsultation = () => {
    setStep('lang')
    setAudioBlob(null)
    setAudioUrl(null)
    setTranscript('')
    setDetectedLang(null)
    setSttConfidence(null)
    setError('')
    setWarn('')
    setConsultId('')
    setCopied(false)
    if (timerRef.current) clearInterval(timerRef.current)
    setTimer(0)
    setRecording(false)
  }

  const fmtTime = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

  // ── Microphone Recording ──────────────────────────────────────────────────
  const startRec = useCallback(async () => {
    setError('')
    setWarn('')
    setAudioBlob(null)
    setAudioUrl(null)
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
        setAudioBlob(blob)
        setAudioUrl(URL.createObjectURL(blob))
        stream.getTracks().forEach(t => t.stop())
        if (timerRef.current) clearInterval(timerRef.current)
      }
      mr.start()
      setRecording(true)
      setTimer(0)
      timerRef.current = setInterval(() => setTimer(t => t + 1), 1000)
    } catch {
      setError('Microphone access was denied or unavailable. Please allow microphone permission or type your symptoms below.')
    }
  }, [])

  const stopRec = useCallback(() => {
    if (mrRef.current && recording) {
      mrRef.current.stop()
      setRecording(false)
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [recording])

  // ── Audio Transcription (Sarvam Saaras v4) ────────────────────────────────
  const handleTranscribe = async () => {
    if (!audioBlob) return
    setLoading(true)
    setError('')
    setWarn('')
    try {
      const form = new FormData()
      const ext = (audioBlob.type.split('/')[1] || 'webm').split(';')[0]
      form.append('audio', audioBlob, `patient_recording.${ext}`)
      form.append('language_code', autoDetect ? 'auto' : patientLang)
      form.append('auto_detect', String(autoDetect))
      form.append('mixed_language', String(mixedLanguage))

      const r = await transcribeAudio(form)
      const data = r.data
      if (data.warning) setWarn(data.warning)

      if (!data.supported) {
        setStep('record')
        return
      }
      setTranscript(data.transcript || '')
      setDetectedLang(data.detected_language || null)
      setSttConfidence(data.confidence ?? null)
      if (data.auto_detected && data.detected_language) {
        const matched = languages.find(l => l.code === data.detected_language)
        if (matched) setPatientLang(matched.code)
      }
      setStep('verify')
    } catch (e) {
      setError(e?.response?.data?.detail || 'Audio transcription failed. Please verify your Sarvam API key or type manually.')
    } finally {
      setLoading(false)
    }
  }

  // ── Submit Consultation (in Patient's Native Language) ────────────────────
  const handleSubmit = async () => {
    const clean = transcript.trim()
    if (!clean) {
      setError('Symptoms text cannot be empty.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const r = await submitConsultation({
        patient_language: patientLang,
        original_text: clean,
        detected_language: detectedLang,
        mixed_language_mode: mixedLanguage,
      })
      const id = r.data.id
      setConsultId(id)
      saveRecentId(id)
      setRecentIds(readRecentIds())
      setStep('submitted')
    } catch (e) {
      setError(e?.response?.data?.detail || 'Failed to submit consultation.')
    } finally {
      setLoading(false)
    }
  }

  // ── Patient Check Doctor Reply + Optional Patient-Side Translation & TTS ─
  const handleFetchReply = async (targetId) => {
    const cid = (targetId || lookupId).trim()
    if (!cid) return
    setLookupId(cid)
    setLoading(true)
    setError('')
    setReplyWarn('')
    setReplyAudioUrl(null)
    setReplyTtsWarn('')
    try {
      const r = await getConsultation(cid)
      const rec = r.data
      setConsultRecord(rec)
      setReplyTargetLang(rec.patient_language)
      setDisplayedReply(rec.doctor_response_translated || rec.doctor_response_original || '')
    } catch (e) {
      setConsultRecord(null)
      if (e?.response?.status === 404) {
        setRecentIds(removeRecentIdFromStorage(cid))
      }
      setError(e?.response?.data?.detail || 'Consultation ID not found.')
    } finally {
      setLoading(false)
    }
  }

  const handlePatientReplyTranslate = async (nextLangCode) => {
    setReplyTargetLang(nextLangCode)
    setReplyAudioUrl(null)
    setReplyTtsWarn('')
    setReplyWarn('')
    if (!consultRecord?.doctor_response_original) return

    // If matching the doctor's verified translation for patient_language, show it directly
    if (nextLangCode === consultRecord.patient_language && consultRecord.doctor_response_translated) {
      setDisplayedReply(consultRecord.doctor_response_translated)
      return
    }
    if (nextLangCode === consultRecord.doctor_language) {
      setDisplayedReply(consultRecord.doctor_response_original)
      return
    }

    setLoading(true)
    try {
      const r = await translateText({
        text: consultRecord.doctor_response_original,
        source_language: consultRecord.doctor_language || consultRecord.patient_language,
        target_language: nextLangCode,
      })
      const data = r.data
      if (data.warning) setReplyWarn(data.warning)
      if (data.supported !== false && data.translated_text) {
        setDisplayedReply(data.translated_text)
      } else {
        setDisplayedReply(consultRecord.doctor_response_translated || consultRecord.doctor_response_original)
      }
    } catch (e) {
      setReplyWarn(e?.response?.data?.detail || 'Unable to translate doctor response into selected language.')
    } finally {
      setLoading(false)
    }
  }

  const handlePlayReplyAudio = async () => {
    const textToSpeak = displayedReply || consultRecord?.doctor_response_translated
    const langToSpeak = replyTargetLang || consultRecord?.patient_language
    if (!textToSpeak || !langToSpeak) return
    setLoading(true)
    setReplyTtsWarn('')
    setReplyAudioUrl(null)
    try {
      const r = await textToSpeech({
        text: textToSpeak,
        language_code: langToSpeak,
      })
      const data = r.data
      if (data.warning) setReplyTtsWarn(data.warning)
      if (data.supported && data.audio_base64) {
        const bytes = atob(data.audio_base64)
        const arr = new Uint8Array(bytes.length)
        for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i)
        setReplyAudioUrl(URL.createObjectURL(new Blob([arr], { type: data.content_type || 'audio/wav' })))
      }
    } catch (e) {
      setReplyTtsWarn(e?.response?.data?.detail || 'Unable to generate audio for this response.')
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveRecentId = (id, e) => {
    e.stopPropagation()
    setRecentIds(removeRecentIdFromStorage(id))
    if (consultRecord?.id === id) {
      setConsultRecord(null)
    }
  }

  const handleClearRecentHistory = () => {
    clearRecentIdsStorage()
    setRecentIds([])
  }

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(consultId)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore clipboard restrictions
    }
  }

  const canVoiceRecord = autoDetect || patLangDetail?.capabilities?.stt
  const canAutoDetect = autoDetect || patLangDetail?.capabilities?.auto_detect
  const canMixed = autoDetect || patLangDetail?.capabilities?.mixed_language

  return (
    <div className="patient-page fade-in">
      <PortalBackdrop variant="patient" />
      <div className="page-hero">
        <div>
          <div className="page-eyebrow">
            <UserRound size={14} /> Patient Intake &amp; Reply Portal
          </div>
          <h1>Share Symptoms in Your Language</h1>
          <p>Speak or type in your native language — the doctor will automatically read it in theirs.</p>
        </div>

        <div className="mode-tabs" role="tablist">
          <button
            className={`mode-tab ${mode === 'new' ? 'active' : ''}`}
            onClick={() => { setMode('new'); setError(''); setWarn('') }}
          >
            <Mic size={15} /> New Consultation
          </button>
          <button
            className={`mode-tab ${mode === 'reply' ? 'active' : ''}`}
            onClick={() => {
              setMode('reply')
              setError('')
              setWarn('')
              if (consultId) handleFetchReply(consultId)
            }}
          >
            <MessageSquareText size={15} /> Doctor&apos;s Reply
          </button>
        </div>
      </div>

      {error && <Alert type="error">{error}</Alert>}
      {warn && <Alert type="warn">{warn}</Alert>}

      {/* ═══════════════════════ NEW CONSULTATION FLOW ═══════════════════════ */}
      {mode === 'new' && (
        <>
          {step !== 'submitted' && <Stepper current={step} />}

          {/* STEP 1: PATIENT LANGUAGE ONLY */}
          {step === 'lang' && (
            <div className="card fade-in">
              <div className="card-header-row">
                <div className="card-title-group">
                  <span className="card-icon"><Languages size={18} /></span>
                  <div>
                    <h2>Step 1: Choose Your Native Language</h2>
                    <p className="hint">Select the language you speak. The doctor will translate it into their preferred language on their console.</p>
                  </div>
                </div>
              </div>

              <div className={`lang-box ${patientLang ? 'selected' : ''}`}>
                <div className="lang-box-head">Patient&apos;s Native Language</div>
                <LanguageSelector
                  languages={languages}
                  value={patientLang}
                  onChange={code => {
                    setPatientLang(code)
                    setError('')
                    setWarn('')
                  }}
                  placeholder="Select your language..."
                />
                {patLangDetail && (
                  <div className="capability-row">
                    <CapabilityBadge label="Voice STT" supported={patLangDetail.capabilities?.stt} />
                    <CapabilityBadge label="Translation" supported={patLangDetail.capabilities?.translation} />
                    <CapabilityBadge label="Voice TTS" supported={patLangDetail.capabilities?.tts} />
                    <CapabilityBadge label="Auto-Detect" supported={patLangDetail.capabilities?.auto_detect} />
                    <CapabilityBadge label="Code-Mix" supported={patLangDetail.capabilities?.mixed_language} />
                  </div>
                )}
                {patLangDetail && !patLangDetail.capabilities?.stt && (
                  <Alert type="info">
                    <strong>{patLangDetail.name}</strong> does not currently have speech recognition or automated translation.
                    Manual text entry will be available in the next step without silent language substitution.
                  </Alert>
                )}
              </div>

              <div className="speech-options">
                <label className={`toggle-card ${!canAutoDetect ? 'disabled' : ''}`}>
                  <input
                    type="checkbox"
                    checked={autoDetect}
                    disabled={!canAutoDetect}
                    onChange={e => setAutoDetect(e.target.checked)}
                  />
                  <div>
                    <div className="toggle-title">Automatic Language Detection</div>
                    <div className="toggle-desc">Let Saaras v4 detect the spoken Indian language automatically.</div>
                  </div>
                </label>

                <label className={`toggle-card ${!canMixed ? 'disabled' : ''}`}>
                  <input
                    type="checkbox"
                    checked={mixedLanguage}
                    disabled={!canMixed}
                    onChange={e => setMixedLanguage(e.target.checked)}
                  />
                  <div>
                    <div className="toggle-title">Mixed-Language Speech (Code-Mix)</div>
                    <div className="toggle-desc">For bilingual phrases like Hindi + English medical terms.</div>
                  </div>
                </label>
              </div>

              <div className="btn-group">
                <button
                  className="btn btn-primary btn-lg"
                  onClick={() => {
                    if (!patientLang) {
                      setError('Please select your language.')
                      return
                    }
                    setError('')
                    setStep('record')
                  }}
                >
                  Continue to Symptoms <ArrowRight size={17} />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: RECORD OR MANUAL ENTRY */}
          {step === 'record' && (
            <div className="card fade-in">
              <div className="card-header-row">
                <div className="card-title-group">
                  <span className="card-icon"><Mic size={18} /></span>
                  <div>
                    <h2>Step 2: Record or Type Symptoms</h2>
                    <p className="hint">
                      Language: <strong>{autoDetect ? 'Auto-Detect Enabled' : patLangDetail?.name}</strong>
                      {mixedLanguage ? ' • Code-Mix Mode' : ''}
                    </p>
                  </div>
                </div>
              </div>

              {canVoiceRecord ? (
                <>
                  <div className={`record-stage ${recording ? 'recording' : ''}`}>
                    <button
                      type="button"
                      className={`mic-btn ${recording ? 'recording' : ''}`}
                      onClick={recording ? stopRec : startRec}
                      aria-label={recording ? 'Stop recording' : 'Start voice recording'}
                    >
                      {recording ? <Square size={28} fill="currentColor" /> : <Mic size={32} />}
                    </button>

                    {recording ? (
                      <>
                        <div className="record-timer">{fmtTime(timer)}</div>
                        <p>Recording in progress — tap the square button when finished.</p>
                      </>
                    ) : (
                      <p>
                        Tap the microphone and speak clearly in{' '}
                        <strong>{autoDetect ? 'your Indian language' : patLangDetail?.name}</strong>.
                      </p>
                    )}
                  </div>

                  {audioUrl && (
                    <div className="audio-wrap">
                      <div className="form-label" style={{ marginBottom: 8 }}>
                        <Volume2 size={14} /> Recorded Audio Preview
                      </div>
                      <audio controls src={audioUrl} />
                      <div className="btn-group">
                        <button className="btn btn-primary" onClick={handleTranscribe} disabled={loading}>
                          {loading ? <><span className="spinner" /> Converting Speech to Text…</> : <>Convert Audio to Text <ArrowRight size={16} /></>}
                        </button>
                        <button
                          className="btn btn-secondary"
                          onClick={() => { setAudioBlob(null); setAudioUrl(null); setTimer(0) }}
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
                  Voice recognition is not supported for <strong>{patLangDetail?.name}</strong>.
                  Please type the patient&apos;s symptoms manually below.
                </Alert>
              )}

              <div className="or-divider">or enter text manually</div>

              <div className="form-group">
                <label className="form-label" htmlFor="manual-symptoms">
                  <Edit3 size={14} /> Symptoms in {patLangDetail?.name || 'selected language'}
                </label>
                <textarea
                  id="manual-symptoms"
                  value={transcript}
                  onChange={e => setTranscript(e.target.value)}
                  placeholder={`Type symptoms in ${patLangDetail?.name || 'your language'} (e.g., fever for 2 days, stomach ache)...`}
                />
              </div>

              <div className="btn-group">
                <button
                  className="btn btn-secondary"
                  onClick={() => { setError(''); setStep('verify') }}
                  disabled={!transcript.trim()}
                >
                  Continue with Entered Text <ArrowRight size={16} />
                </button>
                <button className="btn btn-secondary" onClick={() => setStep('lang')}>
                  <ArrowLeft size={16} /> Back
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: VERIFY TRANSCRIPTION */}
          {step === 'verify' && (
            <div className="card fade-in">
              <div className="card-header-row">
                <div className="card-title-group">
                  <span className="card-icon"><Edit3 size={18} /></span>
                  <div>
                    <h2>Step 3: Verify Your Statement</h2>
                    <p className="hint">Please verify or edit the text below so it accurately reflects your symptoms.</p>
                  </div>
                </div>
                {detectedLang && (
                  <span className="cap-pill cap-yes">
                    <Sparkles size={12} /> Detected: {getLangName(detectedLang)}
                    {sttConfidence !== null ? ` (${Math.round(sttConfidence * 100)}%)` : ''}
                  </span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="verify-transcript">
                  Your Symptoms ({patLangDetail?.name})
                </label>
                <textarea
                  id="verify-transcript"
                  value={transcript}
                  onChange={e => setTranscript(e.target.value)}
                  rows={5}
                />
              </div>

              <div className="btn-group">
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    if (!transcript.trim()) {
                      setError('Symptoms text cannot be empty.')
                      return
                    }
                    setError('')
                    setStep('confirm')
                  }}
                  disabled={!transcript.trim()}
                >
                  Review &amp; Submit <ArrowRight size={16} />
                </button>
                <button className="btn btn-secondary" onClick={() => setStep('record')}>
                  <ArrowLeft size={16} /> Back
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: CONFIRM & SUBMIT */}
          {step === 'confirm' && (
            <div className="card fade-in">
              <div className="card-header-row">
                <div className="card-title-group">
                  <span className="card-icon"><CheckCircle2 size={18} /></span>
                  <div>
                    <h2>Step 4: Confirm &amp; Submit Consultation</h2>
                    <p className="hint">Send your verified symptoms to the doctor console. The doctor will automatically view them in their own language.</p>
                  </div>
                </div>
              </div>

              <div className="summary-grid">
                <div className="summary-row">
                  <span className="summary-label">Patient Language</span>
                  <span className="summary-value">{patLangDetail?.name} ({patLangDetail?.native_name})</span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">Your Symptoms</span>
                  <span className="summary-value">{transcript}</span>
                </div>
              </div>

              <div className="disclaimer-banner">
                <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  This submission serves only as a communication aid. It does not generate a medical diagnosis.
                </span>
              </div>

              <div className="btn-group">
                <button className="btn btn-success btn-lg" onClick={handleSubmit} disabled={loading}>
                  {loading ? <><span className="spinner" /> Submitting…</> : <><Send size={16} /> Submit Consultation</>}
                </button>
                <button className="btn btn-secondary" onClick={() => setStep('verify')} disabled={loading}>
                  <ArrowLeft size={16} /> Back
                </button>
              </div>
            </div>
          )}

          {/* SUBMITTED */}
          {step === 'submitted' && (
            <div className="card success-card fade-in">
              <div className="success-icon-circle">
                <CheckCircle2 size={32} />
              </div>
              <h2>Consultation Sent to Doctor</h2>
              <p style={{ marginTop: 6 }}>
                Your symptoms in <strong>{patLangDetail?.name}</strong> are now in the doctor&apos;s consultation queue.
              </p>

              <div className="consult-id-box">
                <span className="hint">Consultation ID:</span>
                <code>{consultId}</code>
                <button type="button" className="btn btn-secondary btn-sm" onClick={copyId}>
                  <Copy size={13} /> {copied ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="btn-group" style={{ justifyContent: 'center' }}>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setMode('reply')
                    handleFetchReply(consultId)
                  }}
                >
                  <MessageSquareText size={16} /> Check Doctor&apos;s Reply
                </button>
                <Link to="/doctor" className="btn btn-indigo">
                  Open Doctor Console <ArrowRight size={15} />
                </Link>
                <button className="btn btn-secondary" onClick={resetConsultation}>
                  Start Another Consultation
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ═══════════════════════ CHECK DOCTOR REPLY MODE ═══════════════════════ */}
      {mode === 'reply' && (
        <div className="card fade-in">
          <div className="card-header-row">
            <div className="card-title-group">
              <span className="card-icon"><Volume2 size={18} /></span>
              <div>
                <h2>View &amp; Listen to Doctor&apos;s Response</h2>
                <p className="hint">Read the doctor&apos;s response translated into your language and listen via audio.</p>
              </div>
            </div>
          </div>

          <div className="lookup-bar">
            <input
              type="text"
              className="input mono"
              placeholder="Paste Consultation ID (UUID)..."
              value={lookupId}
              onChange={e => setLookupId(e.target.value)}
            />
            <button className="btn btn-primary" onClick={() => handleFetchReply()} disabled={loading || !lookupId.trim()}>
              <Search size={15} /> Check Status
            </button>
          </div>

          {recentIds.length > 0 && (
            <div className="recent-chips">
              <span className="hint" style={{ alignSelf: 'center' }}>Recent:</span>
              {recentIds.map(id => (
                <div key={id} className="recent-chip-group">
                  <button type="button" className="recent-chip-btn" onClick={() => handleFetchReply(id)}>
                    {id.slice(0, 8)}…
                  </button>
                  <button
                    type="button"
                    className="recent-chip-remove"
                    title="Remove from history"
                    aria-label={`Remove ${id.slice(0, 8)} from history`}
                    onClick={(e) => handleRemoveRecentId(id, e)}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="recent-clear-btn"
                onClick={handleClearRecentHistory}
              >
                <Trash2 size={12} /> Clear history
              </button>
            </div>
          )}

          {consultRecord && (
            <div style={{ marginTop: 22 }} className="fade-in">
              <div className="summary-grid">
                <div className="summary-row">
                  <span className="summary-label">Status</span>
                  <span className="summary-value">
                    <span className={`consult-status ${consultRecord.status === 'responded' ? 'status-responded' : 'status-pending'}`}>
                      {consultRecord.status === 'responded' ? 'Doctor Approved & Responded' : 'Awaiting Doctor Review'}
                    </span>
                  </span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">Patient Language</span>
                  <span className="summary-value">{getLangName(consultRecord.patient_language)}</span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">Your Symptoms</span>
                  <span className="summary-value">{consultRecord.original_text}</span>
                </div>
              </div>

              {consultRecord.status === 'responded' && consultRecord.doctor_approved ? (
                <div style={{ marginTop: 18 }}>
                  <div className="form-group">
                    <label className="form-label">
                      Read Response In
                    </label>
                    <LanguageSelector
                      languages={languages}
                      value={replyTargetLang || consultRecord.patient_language}
                      onChange={handlePatientReplyTranslate}
                      placeholder="Select language..."
                    />
                  </div>

                  {replyWarn && <Alert type="warn">{replyWarn}</Alert>}

                  <div className="form-group">
                    <label className="form-label">
                      Doctor&apos;s Response ({getLangName(replyTargetLang || consultRecord.patient_language)})
                    </label>
                    <div className="text-display accent">
                      {displayedReply}
                    </div>
                  </div>

                  {consultRecord.doctor_response_original &&
                    consultRecord.doctor_language &&
                    consultRecord.doctor_language !== (replyTargetLang || consultRecord.patient_language) && (
                      <div className="form-group">
                        <label className="form-label">
                          Doctor&apos;s Original ({getLangName(consultRecord.doctor_language)})
                        </label>
                        <div className="text-display">{consultRecord.doctor_response_original}</div>
                      </div>
                    )}

                  <div className="btn-group">
                    <button className="btn btn-primary" onClick={handlePlayReplyAudio} disabled={loading}>
                      {loading ? <><span className="spinner" /> Generating Audio…</> : <><Volume2 size={16} /> Listen to Response</>}
                    </button>
                  </div>

                  {replyTtsWarn && <Alert type="warn">{replyTtsWarn}</Alert>}

                  {replyAudioUrl && (
                    <div className="audio-wrap">
                      <div className="form-label" style={{ marginBottom: 8 }}>
                        <Volume2 size={14} /> Audio Playback ({getLangName(replyTargetLang || consultRecord.patient_language)})
                      </div>
                      <audio controls autoPlay src={replyAudioUrl} />
                    </div>
                  )}
                </div>
              ) : (
                <Alert type="info">
                  This consultation is awaiting review and explicit approval from the doctor. Check back after the doctor responds.
                </Alert>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
