import React, { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import { Activity, Globe, ShieldCheck, Stethoscope, UserRound } from 'lucide-react'
import { checkHealth } from './services/api'
import PatientDashboard from './pages/PatientDashboard.jsx'
import DoctorDashboard from './pages/DoctorDashboard.jsx'
import LanguageMatrix from './pages/LanguageMatrix.jsx'
import './styles/App.css'

export default function App() {
  const [health, setHealth] = useState({ status: 'checking', provider_configured: false })

  useEffect(() => {
    checkHealth()
      .then(r => setHealth(r.data))
      .catch(() => setHealth({ status: 'offline', provider_configured: false }))
  }, [])

  const isHealthy = health.status === 'healthy'
  const isReady = isHealthy && health.provider_configured

  return (
    <BrowserRouter>
      <header className="app-header">
        <nav className="navbar">
          <NavLink to="/" className="nav-brand">
            <div className="nav-emblem" aria-hidden="true">
              <Activity size={20} strokeWidth={2.4} />
            </div>
            <div className="nav-brand-text">
              <span className="nav-title">SwasthyaSetu AI</span>
              <span className="nav-subtitle">स्वास्थ्यसेतु • Multilingual Care Bridge</span>
            </div>
          </NavLink>

          <div className="nav-links" role="navigation" aria-label="Main navigation">
            <NavLink to="/" end className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              <UserRound size={15} />
              <span>Patient</span>
            </NavLink>
            <NavLink to="/doctor" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              <Stethoscope size={15} />
              <span>Doctor</span>
            </NavLink>
            <NavLink to="/languages" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              <Globe size={15} />
              <span>Languages</span>
            </NavLink>
          </div>

          <div
            className={`nav-status-pill ${isReady ? 'ready' : isHealthy ? 'warn' : ''}`}
            title={
              isReady
                ? 'Backend healthy & Sarvam AI key configured'
                : isHealthy
                ? 'Backend online — Sarvam AI API key missing in .env'
                : 'Backend unreachable'
            }
          >
            <span className="status-dot" />
            <span className="nav-status-text">
              {isReady ? 'Sarvam AI Ready' : isHealthy ? 'API Key Needed' : 'Offline'}
            </span>
          </div>
        </nav>

        <div className="safety-strip">
          <ShieldCheck size={15} />
          <span>
            Clinical Communication Aid Only — Does not generate medical diagnoses or prescribe treatment.
          </span>
        </div>
      </header>

      <main className="app-main">
        <Routes>
          <Route path="/" element={<PatientDashboard />} />
          <Route path="/doctor" element={<DoctorDashboard />} />
          <Route path="/languages" element={<LanguageMatrix />} />
        </Routes>
      </main>

      <footer className="footer">
        <strong>Medical Safety Notice:</strong> SwasthyaSetu AI translates patient-doctor communication
        with mandatory clinician review. All medical decisions must be made by a licensed healthcare professional.
      </footer>
    </BrowserRouter>
  )
}
