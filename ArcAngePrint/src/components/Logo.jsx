export default function Logo({ tone = 'dark', compact = false }) {
  return (
    <span className={`logo logo-${tone} ${compact ? 'logo-compact' : ''}`}>
      <span className="logo-mark" aria-hidden="true">
        <img src="/logo-mark.jpeg" alt="" />
      </span>
      <span className="logo-type">
        <span className="logo-name">
          ArcAnge<span className="logo-accent">Print</span>
        </span>
        {!compact && <span className="logo-tag">Atelier numérique de Brazzaville</span>}
      </span>
    </span>
  )
}
