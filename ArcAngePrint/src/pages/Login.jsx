import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PhoneInput from '../components/PhoneInput.jsx'
import StatusPill from '../components/StatusPill.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import { useStore } from '../lib/store-context.js'

export default function Login() {
  const { state, loginClient, loginAdmin, logoutAdmin } = useStore()
  const navigate = useNavigate()
  const [tab, setTab] = useState('client')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const [name, setName] = useState(state.client?.name ?? '')
  const [phone, setPhone] = useState(state.client?.phone ?? '')
  const [password, setPassword] = useState('')

  const switchTab = (next) => {
    setTab(next)
    setError('')
  }

  const submitClient = async (event) => {
    event.preventDefault()
    if (phone.replace(/\D/g, '').length < 8) {
      setError('Ce numéro ne semble pas complet. Ajoutez au moins 8 chiffres.')
      return
    }
    setBusy(true)
    const result = await loginClient({ name: name || 'Client atelier', phone })
    setBusy(false)
    if (result?.ok === false) {
      setError(result.error || 'Connexion impossible. Réessayez.')
      return
    }
    setError('')
    navigate('/suivi')
  }

  const submitAdmin = async (event) => {
    event.preventDefault()
    if (!password.trim()) {
      setError('Saisissez le mot de passe de l’atelier.')
      return
    }
    setBusy(true)
    const ok = await loginAdmin(password)
    setBusy(false)
    if (!ok) {
      setError('Mot de passe atelier incorrect.')
      return
    }
    setPassword('')
    navigate('/admin')
  }

  return (
    <div className="login-page">
      <div className="auth-card">
        <aside className="auth-aside">
          <span className="eyebrow eyebrow-light">Côté client, côté atelier</span>
          <h1>Le comptoir vous attend, ici ou à Diata.</h1>
          <p>
            Côté client, retrouvez vos tirages et écrivez-nous. Côté équipe, la file, le courant et les messages
            sont au même endroit.
          </p>

          <ul className="auth-features">
            <li>
              <Icon name="forum" />
              Écrire directement au comptoir
            </li>
            <li>
              <Icon name="radar" />
              Voir où en est le tirage, sans appeler
            </li>
            <li>
              <Icon name="bolt" />
              On continue même quand le courant coupe
            </li>
            <li>
              <Icon name="lock" />
              Accès atelier protégé par mot de passe
            </li>
          </ul>

          <div className="auth-aside-foot">
            <StatusPill compact />
            <span className="small">Atelier de Brazzaville · Diata</span>
          </div>
        </aside>

        <div className="auth-panel">
          <div className="auth-panel-head">
            <div>
              <span className="eyebrow">Votre compte</span>
              <h2 className="section-title">On vous ouvre.</h2>
            </div>
            <div className="row auth-panel-tools">
              <ThemeToggle />
              <Link to="/" className="icon-btn auth-close" aria-label="Retour à l’accueil">
                <Icon name="close" />
              </Link>
            </div>
          </div>

          <div className="segment auth-tabs" role="tablist" aria-label="Type de compte">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'client'}
              className={`segment-btn ${tab === 'client' ? 'is-active' : ''}`}
              onClick={() => switchTab('client')}
            >
              Client
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'admin'}
              className={`segment-btn ${tab === 'admin' ? 'is-active' : ''}`}
              onClick={() => switchTab('admin')}
            >
              Atelier
            </button>
          </div>

          {error && <p className="error-text">{error}</p>}

          {tab === 'client' ? (
            <form className="stack" onSubmit={submitClient}>
              <div className="field">
                <label className="label" htmlFor="client-name">
                  Votre nom
                </label>
                <input
                  id="client-name"
                  className="input"
                  placeholder="Ex. Awa Diop"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="client-phone">
                  Numéro WhatsApp
                </label>
                <PhoneInput
                  id="client-phone"
                  placeholder="06 000 00 00"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
                <Icon name="login" />
                {busy ? 'Connexion…' : 'Entrer dans mon suivi'}
              </button>
              <p className="hint">
                Pas de mot de passe pour les clients. Votre historique de messages reste sur cet appareil, comme sur
                WhatsApp.
              </p>
            </form>
          ) : state.admin ? (
            <div className="stack">
              <div className="inline-notice">Session atelier ouverte sur cet appareil.</div>
              <button type="button" className="btn btn-primary btn-block btn-lg" onClick={() => navigate('/admin')}>
                <Icon name="dashboard" />
                Ouvrir le tableau de bord
              </button>
              <button type="button" className="btn btn-ghost btn-block" onClick={logoutAdmin}>
                <Icon name="logout" />
                Fermer la session
              </button>
            </div>
          ) : (
            <form className="stack" onSubmit={submitAdmin}>
              <div className="field">
                <label className="label" htmlFor="login-secret">
                  Mot de passe atelier
                </label>
                <div className="password-input">
                  <input
                    id="login-secret"
                    className="input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••••"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  >
                    <Icon name={showPassword ? 'visibility_off' : 'visibility'} />
                  </button>
                </div>
              </div>
              <button type="submit" className="btn btn-dark btn-block btn-lg" disabled={busy}>
                <Icon name="shield_person" />
                {busy ? 'Vérification…' : 'Ouvrir le tableau de bord'}
              </button>
              <p className="hint">
                Le mot de passe est vérifié par le serveur et n’est jamais stocké dans l’interface.
              </p>
            </form>
          )}

          <p className="auth-legal">
            <Icon name="info" />
            Aucun paiement n’est demandé à la connexion. Les messages restent locaux, les fichiers et commandes sont
            traités par l’atelier.
          </p>
        </div>
      </div>
    </div>
  )
}
