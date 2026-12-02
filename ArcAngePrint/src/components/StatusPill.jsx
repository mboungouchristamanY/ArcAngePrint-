import Icon from './Icon.jsx'
import { useStore } from '../lib/store-context.js'

const CONFIG = {
  normal: { icon: 'bolt', label: 'Courant OK', detail: 'Réseau E²C disponible' },
  backup: { icon: 'emergency_home', label: 'Groupe en marche', detail: 'Production maintenue' },
  suspended: { icon: 'engineering', label: 'Courte pause', detail: 'Reprise sous 30 min' },
}

export default function StatusPill({ compact = false, className = '' }) {
  const { state } = useStore()
  const cfg = CONFIG[state.energyMode] ?? CONFIG.normal
  return (
    <span
      className={`status-pill status-${state.energyMode} ${compact ? 'status-compact' : ''} ${className}`}
      title={`${cfg.label} — ${cfg.detail}`}
    >
      <span className="status-dot" />
      <Icon name={cfg.icon} className="status-icon" />
      <span className="status-text">{cfg.label}</span>
    </span>
  )
}
