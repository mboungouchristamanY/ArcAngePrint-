function CongoFlag() {
  return (
    <svg className="phone-flag" viewBox="0 0 30 20" role="img" aria-label="Drapeau du Congo-Brazzaville">
      <rect width="30" height="20" fill="#009543" />
      <path d="M30 0v20H0Z" fill="#dc241f" />
      <path d="M0 20 30 0" stroke="#fbde4a" strokeWidth="4" />
    </svg>
  )
}

export default function PhoneInput({ id, value = '', onChange, placeholder = '06 722 13 12', ...rest }) {
  const national = String(value).replace(/^\+?242[\s.-]*/, '')

  return (
    <div className="phone-input">
      <span className="phone-input-affix" aria-hidden="true">
        <CongoFlag />
        <span className="phone-prefix">+242</span>
      </span>
      <input
        id={id}
        className="phone-input-control"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder={placeholder}
        value={national}
        onChange={onChange}
        {...rest}
      />
    </div>
  )
}
