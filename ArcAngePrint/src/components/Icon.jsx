export default function Icon({ name, className = '', size, fill = false }) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      style={{ fontSize: size, fontVariationSettings: fill ? "'FILL' 1" : undefined }}
      aria-hidden="true"
    >
      {name}
    </span>
  )
}
