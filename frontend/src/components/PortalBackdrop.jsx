import React from 'react'
import '../styles/PortalBackdrop.css'

/**
 * Portal-specific ambient clinical SVG background scenes.
 * Fixed behind page content with pointer-events: none so card readability stays crisp.
 */
export default function PortalBackdrop({ variant = 'patient' }) {
  if (variant === 'doctor') {
    return (
      <div className="portal-backdrop portal-backdrop-doctor" aria-hidden="true">
        <div className="backdrop-glow glow-doctor-a" />
        <div className="backdrop-glow glow-doctor-b" />
        <div className="backdrop-grid doctor-grid" />

        {/* Top-Right Clinical Stethoscope + Shield + ECG Horizon */}
        <svg
          className="backdrop-svg backdrop-top-right"
          viewBox="0 0 520 420"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Subtle concentric diagnostic rings */}
          <circle cx="380" cy="145" r="145" stroke="#1E4E79" strokeOpacity="0.07" strokeWidth="1.5" strokeDasharray="6 8" />
          <circle cx="380" cy="145" r="105" stroke="#0D6E5D" strokeOpacity="0.08" strokeWidth="1.5" />
          <circle cx="380" cy="145" r="64" fill="#1E4E79" fillOpacity="0.03" />

          {/* Stethoscope vector */}
          <path
            d="M325 78V124C325 154 349 178 379 178C409 178 433 154 433 124V78"
            stroke="#1E4E79"
            strokeOpacity="0.16"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx="325" cy="74" r="7" fill="#1E4E79" fillOpacity="0.18" />
          <circle cx="433" cy="74" r="7" fill="#1E4E79" fillOpacity="0.18" />
          <path
            d="M379 178V218C379 252 407 278 441 278C465 278 483 260 483 236V214"
            stroke="#0D6E5D"
            strokeOpacity="0.16"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx="483" cy="198" r="18" fill="#FFFFFF" fillOpacity="0.55" stroke="#0D6E5D" strokeOpacity="0.22" strokeWidth="5" />
          <circle cx="483" cy="198" r="6" fill="#0D6E5D" fillOpacity="0.22" />

          {/* Clinical Shield + Cross */}
          <path
            d="M224 72L264 88V122C264 149 246 171 224 179C202 171 184 149 184 122V88L224 72Z"
            fill="#1E4E79"
            fillOpacity="0.05"
            stroke="#1E4E79"
            strokeOpacity="0.14"
            strokeWidth="2"
          />
          <path d="M219 107H229V120H242V130H229V143H219V130H206V120H219V107Z" fill="#1E4E79" fillOpacity="0.16" />

          {/* Crisp ECG Heartbeat Waveform */}
          <path
            d="M40 315H170L188 286L206 346L224 252L242 332L258 302L276 315H490"
            stroke="#1E4E79"
            strokeOpacity="0.15"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Bottom-Left Medical Cadence & Rx Motifs */}
        <svg
          className="backdrop-svg backdrop-bottom-left"
          viewBox="0 0 460 320"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0 245C90 215 165 275 260 240C335 212 395 235 450 268"
            stroke="#1E4E79"
            strokeOpacity="0.10"
            strokeWidth="2"
          />
          <path
            d="M0 272C105 245 190 298 285 262C350 238 405 256 455 288"
            stroke="#0D6E5D"
            strokeOpacity="0.09"
            strokeWidth="1.5"
            strokeDasharray="4 6"
          />
          {/* Subtle Medical Cross + Document Card Silhouette */}
          <rect x="34" y="128" width="94" height="114" rx="14" fill="#FFFFFF" fillOpacity="0.45" stroke="#1E4E79" strokeOpacity="0.12" strokeWidth="1.8" />
          <path d="M75 154H87V167H100V179H87V192H75V179H62V167H75V154Z" fill="#1E4E79" fillOpacity="0.12" />
          <line x1="52" y1="208" x2="110" y2="208" stroke="#1E4E79" strokeOpacity="0.14" strokeWidth="3" strokeLinecap="round" />
          <line x1="52" y1="221" x2="94" y2="221" stroke="#1E4E79" strokeOpacity="0.11" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>
    )
  }

  return (
    <div className="portal-backdrop portal-backdrop-patient" aria-hidden="true">
      <div className="backdrop-glow glow-patient-a" />
      <div className="backdrop-glow glow-patient-b" />
      <div className="backdrop-grid patient-grid" />

      {/* Top-Right Caring Heart + Multilingual Voice Waves */}
      <svg
        className="backdrop-svg backdrop-top-right"
        viewBox="0 0 520 420"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Soft Acoustic Wave Rings */}
        <circle cx="375" cy="148" r="150" stroke="#0D6E5D" strokeOpacity="0.08" strokeWidth="1.5" strokeDasharray="5 8" />
        <circle cx="375" cy="148" r="112" stroke="#138A74" strokeOpacity="0.10" strokeWidth="1.5" />
        <circle cx="375" cy="148" r="76" fill="#0D6E5D" fillOpacity="0.035" stroke="#0D6E5D" strokeOpacity="0.12" strokeWidth="1.5" />

        {/* Caring Heart + Pulse Inside Wave */}
        <path
          d="M375 192C375 192 330 163 330 132C330 116 342 104 358 104C367 104 373 109 375 114C377 109 383 104 392 104C408 104 420 116 420 132C420 163 375 192 375 192Z"
          fill="#0D6E5D"
          fillOpacity="0.08"
          stroke="#0D6E5D"
          strokeOpacity="0.20"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M342 145H359L366 132L374 156L382 138L389 145H408"
          stroke="#0D6E5D"
          strokeOpacity="0.28"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Gentle Voice Waveform Arcs */}
        <path d="M235 112C223 128 223 168 235 184" stroke="#0D6E5D" strokeOpacity="0.15" strokeWidth="3" strokeLinecap="round" />
        <path d="M215 96C198 122 198 174 215 200" stroke="#138A74" strokeOpacity="0.11" strokeWidth="3" strokeLinecap="round" />

        {/* Flowing Bridge Curve + Multilingual Speech Bubbles */}
        <path
          d="M40 296C125 262 205 322 295 288C375 258 430 278 495 305"
          stroke="#0D6E5D"
          strokeOpacity="0.14"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <rect x="145" y="192" width="66" height="44" rx="14" fill="#FFFFFF" fillOpacity="0.55" stroke="#0D6E5D" strokeOpacity="0.15" strokeWidth="1.8" />
        <circle cx="164" cy="214" r="3" fill="#0D6E5D" fillOpacity="0.22" />
        <circle cx="178" cy="214" r="3" fill="#0D6E5D" fillOpacity="0.22" />
        <circle cx="192" cy="214" r="3" fill="#0D6E5D" fillOpacity="0.22" />
      </svg>

      {/* Bottom-Left Voice Bars + Primary Care Cross */}
      <svg
        className="backdrop-svg backdrop-bottom-left"
        viewBox="0 0 460 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Voice Frequency Bars */}
        <rect x="42" y="180" width="8" height="42" rx="4" fill="#0D6E5D" fillOpacity="0.12" />
        <rect x="58" y="162" width="8" height="78" rx="4" fill="#0D6E5D" fillOpacity="0.16" />
        <rect x="74" y="144" width="8" height="114" rx="4" fill="#138A74" fillOpacity="0.18" />
        <rect x="90" y="168" width="8" height="66" rx="4" fill="#0D6E5D" fillOpacity="0.14" />
        <rect x="106" y="186" width="8" height="30" rx="4" fill="#0D6E5D" fillOpacity="0.11" />

        {/* Soft Organic Curves */}
        <path
          d="M0 264C95 232 175 288 265 256C345 228 405 246 455 276"
          stroke="#0D6E5D"
          strokeOpacity="0.11"
          strokeWidth="2"
        />
        <circle cx="158" cy="212" r="24" fill="#FFFFFF" fillOpacity="0.45" stroke="#0D6E5D" strokeOpacity="0.12" strokeWidth="1.5" />
        <path d="M154 198H162V208H172V216H162V226H154V216H144V208H154V198Z" fill="#0D6E5D" fillOpacity="0.16" />
      </svg>
    </div>
  )
}
