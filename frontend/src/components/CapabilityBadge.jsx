import React from 'react'
import { Check, X } from 'lucide-react'

export default function CapabilityBadge({ label, supported }) {
  return (
    <span className={`cap-pill ${supported ? 'cap-yes' : 'cap-no'}`}>
      {supported ? <Check size={12} strokeWidth={2.5} /> : <X size={12} strokeWidth={2.5} />}
      {label}
    </span>
  )
}
