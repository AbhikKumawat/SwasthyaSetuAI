import React from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react'

const ICONS = {
  error: AlertCircle,
  warn: AlertTriangle,
  info: Info,
  success: CheckCircle2,
}

export default function Alert({ type = 'info', children }) {
  const Icon = ICONS[type] || Info
  return (
    <div className={`alert alert-${type}`} role="alert">
      <span className="alert-icon">
        <Icon size={18} />
      </span>
      <div>{children}</div>
    </div>
  )
}
