import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import StatusPill from '../components/StatusPill.jsx'
import { useStore } from '../lib/store-context.js'
import { formatBytes, formatFcfa, formatNumber, formatTime, relativeTime } from '../lib/format.js'
import { DEFAULT_RATES, ORDER_STAGES } from '../lib/constants.js'

const MODES = [
  {
    id: 'normal',
    icon: 'bolt',
    title: 'Courant normal',
    text: 'La E²C est là. Prix de base, presse à plein régime.',
  },
  {
    id: 'backup',
    icon: 'emergency_home',
    title: 'Groupe en marche',
    text: 'On continue. L’ancien tarif s’applique sur les prochains devis.',
  },
  {
    id: 'suspended',
    icon: 'engineering',
    title: 'Courte pause',
    text: 'La file attend. Les devis restent possibles, on relance à la reprise.',
  },
]

const RATE_FIELDS = [
  { key: 'bw', label: 'Noir & blanc / page (électricité)' },
  { key: 'color', label: 'Couleur / page (électricité)' },
  { key: 'bwBackup', label: 'Noir & blanc / page (groupe)' },
  { key: 'colorBackup', label: 'Couleur / page (groupe)' },
  { key: 'deliveryExpress', label: 'Livraison express' },
]

const QUICK_REPLIES = [
  'Votre fichier est validé, on lance.',
  'Le tirage est en route, prêt dans 20 min.',
  'On vous appelle dans 5 min.',
]

function AdminGate({ loginAdmin }) {
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event) => {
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
    setError('')
  }

  return (
    <div className="admin-gate">
      <div className="admin-gate-card animate-in">
        <aside className="gate-aside">
          <span className="gate-aside-icon">
            <Icon name="shield_person" />
          </span>
          <span className="eyebrow eyebrow-light">Côté atelier</span>
          <h1>Le tableau de bord du comptoir</h1>
          <p>La file, le courant, les prix et les messages. Ce que l’équipe regarde dans la journée.</p>
          <ul className="gate-list">
            <li>
              <Icon name="bolt" />
              Courant et groupe, au même endroit
            </li>
            <li>
              <Icon name="forum" />
              Les messages des clients, sans quitter l’écran
            </li>
            <li>
              <Icon name="tune" />
              Prix et suppléments modifiables
            </li>
            <li>
              <Icon name="folder" />
              Fichiers reçus, horodatés et protégés
            </li>
          </ul>
          <span className="gate-aside-foot">
            <Icon name="lock" />
            Accès équipe protégé par mot de passe. Session limitée à 8 heures.
          </span>
        </aside>

        <div className="gate-form">
          <span className="eyebrow">Accès atelier</span>
          <h2 className="section-title">Entrez, c’est par ici.</h2>
          <p className="section-lead">Réservé à l’équipe de Diata.</p>

          <form className="stack" onSubmit={submit}>
            <div className="field">
              <label className="label" htmlFor="admin-secret">
                Mot de passe atelier
              </label>
              <div className="password-input">
                <input
                  id="admin-secret"
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••••"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoFocus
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

            {error && <p className="error-text">{error}</p>}

            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
              <Icon name="passkey" />
              {busy ? 'Vérification…' : 'Ouvrir le tableau de bord'}
            </button>
          </form>

          <div className="gate-demo">
            <span className="small strong">Sécurité</span>
            <span>Le mot de passe est vérifié côté serveur et n’est jamais écrit dans le navigateur.</span>
          </div>
          <Link to="/" className="gate-back">
            <Icon name="arrow_back" />
            Retour à l’accueil
          </Link>
        </div>
      </div>
    </div>
  )
}

export default function Admin() {
  const {
    state,
    loginAdmin,
    logoutAdmin,
    setEnergyMode,
    updateRates,
    resetRates,
    advanceOrder,
    addMessage,
    resetDemo,
    refreshAdmin,
  } = useStore()
  const navigate = useNavigate()
  const [rateDraft, setRateDraft] = useState(state.rates)
  const [reply, setReply] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setRateDraft(state.rates)
  }, [state.rates])

  const showNotice = (text) => {
    setNotice(text)
    window.setTimeout(() => setNotice(''), 2800)
  }

  const kpis = useMemo(() => {
    const open = state.orders.filter((order) => order.status < ORDER_STAGES.length - 1)
    const pages = state.orders.reduce((sum, order) => sum + order.pages * order.copies, 0)
    const revenue = state.orders.reduce((sum, order) => sum + order.total, 0)
    return [
      { icon: 'pending_actions', label: 'En file', value: formatNumber(open.length), tone: 'blue' },
      { icon: 'description', label: 'Pages', value: formatNumber(pages), tone: 'violet' },
      { icon: 'payments', label: 'À encaisser', value: formatFcfa(revenue), tone: 'green' },
      { icon: 'bolt', label: 'Courant', value: state.energyMode === 'backup' ? 'Groupe' : state.energyMode === 'suspended' ? 'Pause' : 'OK', tone: 'amber' },
    ]
  }, [state.orders, state.energyMode])

  if (!state.admin) return <AdminGate loginAdmin={loginAdmin} />

  const autonomy = state.energyMode === 'backup' ? 68 : state.energyMode === 'suspended' ? 20 : 100

  const submitReply = (event) => {
    event.preventDefault()
    if (!reply.trim()) return
    addMessage({ sender: 'admin', text: reply.trim() })
    setReply('')
    showNotice('Message envoyé au comptoir.')
  }

  const handleReset = async () => {
    if (!window.confirm('Effacer toutes les commandes, clients et fichiers reçus ? Les tarifs et le mode courant sont conservés.')) {
      return
    }
    const ok = await resetDemo()
    showNotice(ok ? 'Données atelier effacées.' : 'Action refusée. Reconnectez-vous.')
  }

  const downloadFile = async (file) => {
    try {
      const response = await fetch(`/api/admin/files/${encodeURIComponent(file.id)}/download`, {
        headers: { Authorization: `Bearer ${state.adminToken}` },
      })
      if (!response.ok) throw new Error('download')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = file.originalName
      anchor.click()
      URL.revokeObjectURL(url)
    } catch {
      showNotice('Téléchargement impossible. Vérifiez la session.')
    }
  }

  const storage = state.stats || { orders: 0, clients: 0, files: 0, bytes: 0 }

  return (
    <div className="admin-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Atelier</span>
          <h1 className="section-title">Le tableau de bord</h1>
          <p className="section-lead">Ce qui se passe au comptoir aujourd’hui : la file, le courant, les prix et les messages.</p>
        </div>
        <div className="row wrap page-head-actions">
          <StatusPill />
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleReset}>
            <Icon name="delete_sweep" />
            Effacer les données
          </button>
          <button type="button" className="btn btn-danger btn-sm" onClick={logoutAdmin}>
            <Icon name="logout" />
            Quitter
          </button>
        </div>
      </header>

      {notice && <div className="toast">{notice}</div>}

      <section className="admin-kpis">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="kpi-card">
            <span className={`kpi-icon tone-${kpi.tone}`}>
              <Icon name={kpi.icon} />
            </span>
            <div>
              <strong>{kpi.value}</strong>
              <span>{kpi.label}</span>
            </div>
          </div>
        ))}
      </section>

      <div className="admin-grid">
        <section className="card energy-control">
          <div className="card-head">
            <div>
              <h2 className="card-title">Courant & groupe</h2>
              <p className="card-sub">Le choix s’applique tout de suite au devis et au suivi.</p>
            </div>
            <StatusPill compact />
          </div>

          <div className="mode-grid">
            {MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className={`mode-card ${state.energyMode === mode.id ? 'is-active' : ''} mode-${mode.id}`}
                onClick={async () => {
                  const ok = await setEnergyMode(mode.id)
                  showNotice(ok ? `Mode « ${mode.title} » appliqué à tout l’atelier.` : 'Session expirée. Reconnectez-vous.')
                }}
              >
                <span className="mode-icon">
                  <Icon name={mode.icon} />
                </span>
                <strong>{mode.title}</strong>
                <small>{mode.text}</small>
                <span className="mode-check">
                  <Icon name={state.energyMode === mode.id ? 'radio_button_checked' : 'radio_button_unchecked'} />
                </span>
              </button>
            ))}
          </div>

          <div className="autonomy">
            <div className="row between">
              <span className="small strong">Réserve du groupe</span>
              <span className="small muted">{autonomy} %</span>
            </div>
            <div className="progress">
              <span style={{ width: `${autonomy}%` }} />
            </div>
            <div className="autonomy-meta">
              <span>
                <Icon name="local_gas_station" />
                {state.energyMode === 'backup' ? 'Réservoir 34 L · ~3 h 20' : 'Réservoir plein · prêt'}
              </span>
              <span>
                <Icon name="speed" />
                Charge de l’atelier 42 %
              </span>
              <span>
                <Icon name="schedule" />
                Bascule auto 1,2 s
              </span>
            </div>
          </div>
        </section>

        <section className="card rate-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Les prix</h2>
              <p className="card-sub">Ce que vous changez ici s’applique aux prochains devis.</p>
            </div>
            <span className="badge">
              <Icon name="tune" />
              FCFA
            </span>
          </div>

          <div className="rate-grid">
            {RATE_FIELDS.map((field) => (
              <label key={field.key} className="field">
                <span className="label">{field.label}</span>
                <input
                  className="input"
                  type="number"
                  min="0"
                  value={rateDraft[field.key] ?? 0}
                  onChange={(event) =>
                    setRateDraft((prev) => ({ ...prev, [field.key]: Number(event.target.value) || 0 }))
                  }
                />
              </label>
            ))}
          </div>

          <div className="rate-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                const ok = await updateRates(rateDraft)
                showNotice(ok ? 'Tarifs publiés pour tous les nouveaux devis.' : 'Publication refusée. Reconnectez-vous.')
              }}
            >
              <Icon name="publish" />
              Publier
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                const ok = await resetRates()
                if (ok) {
                  setRateDraft(DEFAULT_RATES)
                  showNotice('Tarifs réinitialisés.')
                } else {
                  showNotice('Réinitialisation refusée. Reconnectez-vous.')
                }
              }}
            >
              <Icon name="restart_alt" />
              Défaut
            </button>
          </div>
        </section>

        <section className="card queue-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">File du jour</h2>
              <p className="card-sub">Une commande avance d’une étape à la fois.</p>
            </div>
            <span className="badge badge-amber">
              <Icon name="print" />
              {state.orders.length} commandes
            </span>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Commande</th>
                  <th>Client</th>
                  <th>Tirage</th>
                  <th>Statut</th>
                  <th>Total</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {state.orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.id}</strong>
                      <small className="muted">{order.file}</small>
                    </td>
                    <td>{order.client}</td>
                    <td>
                      {order.pages} p. × {order.copies}
                    </td>
                    <td>
                      <span className={`stage-pill stage-${order.status}`}>{ORDER_STAGES[order.status]?.label}</span>
                    </td>
                    <td className="nowrap">{formatFcfa(order.total)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        disabled={order.status >= ORDER_STAGES.length - 1}
                        onClick={async () => {
                          const ok = await advanceOrder(order.id)
                          showNotice(
                            ok
                              ? `${order.id} : ${ORDER_STAGES[Math.min(order.status + 1, ORDER_STAGES.length - 1)].label}.`
                              : 'Mise à jour refusée. Reconnectez-vous.',
                          )
                        }}
                      >
                        <Icon name="skip_next" />
                        Avancer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card admin-chat">
          <div className="card-head">
            <div>
              <h2 className="card-title">Messages du comptoir</h2>
              <p className="card-sub">Vous répondez dans le fil de suivi du client.</p>
            </div>
            <span className="badge badge-green">
              <span className="live-dot" />
              Ouvert
            </span>
          </div>

          <div className="admin-chat-messages">
            {state.messages.slice(-6).map((message) => {
              if (message.sender === 'system') {
                return (
                  <div key={message.id} className="admin-msg-system">
                    <Icon name="bolt" />
                    <span>{message.text}</span>
                  </div>
                )
              }
              const fromAdmin = message.sender === 'admin'
              return (
                <div key={message.id} className={`admin-msg ${fromAdmin ? 'is-admin' : ''}`}>
                  <span className={`avatar avatar-sm ${fromAdmin ? 'avatar-green' : ''}`}>
                    {fromAdmin ? 'AA' : message.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="admin-msg-body">
                    <div className="row between">
                      <strong>{fromAdmin ? 'Atelier' : message.name}</strong>
                      <span className="small muted">{formatTime(message.at)}</span>
                    </div>
                    <p>{message.text}</p>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="row wrap admin-quick">
            {QUICK_REPLIES.map((text) => (
              <button key={text} type="button" className="chip" onClick={() => setReply(text)}>
                {text}
              </button>
            ))}
          </div>

          <form className="admin-reply" onSubmit={submitReply}>
            <input
              className="input"
              placeholder="Répondre…"
              value={reply}
              onChange={(event) => setReply(event.target.value)}
              aria-label="Réponse au client"
            />
            <button type="submit" className="btn btn-primary" disabled={!reply.trim()}>
              <Icon name="send" />
              Envoyer
            </button>
          </form>
          <p className="small muted admin-chat-foot">
            Dernière activité {relativeTime(state.messages.at(-1)?.at)} · historique local
          </p>

          <div className="admin-side-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                navigate('/suivi')
              }}
            >
              <Icon name="forum" />
              Voir le suivi client
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                refreshAdmin()
                  .then(() => showNotice('File actualisée.'))
                  .catch(() => showNotice('Session expirée. Reconnectez-vous.'))
              }}
            >
              <Icon name="refresh" />
              Actualiser la file
            </button>
          </div>
        </section>

        <section className="card storage-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Fichiers reçus</h2>
              <p className="card-sub">Client, numéro, date/heure et prix estimé. Les fichiers restent sur le serveur de l’atelier.</p>
            </div>
            <span className="badge">
              <Icon name="folder" />
              serveur
            </span>
          </div>

          <div className="storage-meter">
            <div className="row between">
              <strong>{formatBytes(storage.bytes)} utilisés</strong>
              <span className="small muted">{formatNumber(storage.files)} fichiers</span>
            </div>
            <div className="progress">
              <span style={{ width: `${Math.min(100, (storage.bytes / (2 * 1024 * 1024 * 1024)) * 100)}%` }} />
            </div>
          </div>

          <div className="storage-stats">
            <div>
              <strong>{formatNumber(storage.orders)}</strong>
              <span>commandes</span>
            </div>
            <div>
              <strong>{formatNumber(storage.clients)}</strong>
              <span>clients</span>
            </div>
            <div>
              <strong>{formatNumber(storage.files)}</strong>
              <span>fichiers</span>
            </div>
          </div>

          <div className="storage-files">
            {state.files.length ? (
              state.files.slice(0, 6).map((file) => (
                <div key={file.id} className="storage-file">
                  <span className="storage-file-icon">
                    <Icon name="description" />
                  </span>
                  <div className="storage-file-body">
                    <strong title={file.originalName}>{file.originalName}</strong>
                    <small>
                      {file.clientName || 'Client'} · {file.clientPhone || '—'} · {formatTime(file.uploadedAt)}
                    </small>
                    <small>
                      {formatBytes(file.size)}
                      {file.price != null ? ` · ${formatFcfa(file.price)}` : ''}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => downloadFile(file)}
                    aria-label={`Télécharger ${file.originalName}`}
                  >
                    <Icon name="download" />
                  </button>
                </div>
              ))
            ) : (
              <p className="small muted">Aucun fichier reçu pour le moment.</p>
            )}
          </div>

          <div className="admin-side-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                refreshAdmin()
                  .then(() => showNotice('Fichiers actualisés.'))
                  .catch(() => showNotice('Session expirée. Reconnectez-vous.'))
              }}
            >
              <Icon name="refresh" />
              Rafraîchir
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
