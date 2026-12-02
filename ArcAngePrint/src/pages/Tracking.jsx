import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { useStore } from '../lib/store-context.js'
import { formatBytes, formatDate, formatFcfa, formatTime, relativeTime } from '../lib/format.js'
import { BINDING_OPTIONS, BRAND, MISSING_FILE_MESSAGE, ORDER_STAGES, PAPER_OPTIONS } from '../lib/constants.js'

const QUICK_REPLIES = ['Où ça en est ?', 'Je veux changer une option', 'Parler à quelqu’un']

function stageTime(order, index) {
  return new Date(order.createdAt + index * 22 * 60 * 1000)
}

function ClientFileRow({ file, onDownload }) {
  const stage = file.orderStatus != null ? ORDER_STAGES[file.orderStatus]?.label : file.stage
  return (
    <div className="storage-file">
      <span className="storage-file-icon">
        <Icon name="description" />
      </span>
      <div className="storage-file-body">
        <strong title={file.originalName}>{file.originalName}</strong>
        <small>
          {formatBytes(file.size)} · déposé le {formatDate(file.uploadedAt)}
        </small>
        <small>
          {file.orderId ? `${file.orderId} · ${stage || 'Commande reçue'}` : 'Pas encore relié à une commande'}
        </small>
      </div>
      {file.price != null && <span className="badge">{formatFcfa(file.price)}</span>}
      <button
        type="button"
        className="icon-btn"
        onClick={() => onDownload(file)}
        aria-label={`Télécharger ${file.originalName}`}
      >
        <Icon name="download" />
      </button>
    </div>
  )
}

export default function Tracking() {
  const { state, addMessage } = useStore()
  const location = useLocation()
  const [mobileTab, setMobileTab] = useState('suivi')
  const [selectedId, setSelectedId] = useState(location.state?.orderId ?? state.orders[0]?.id)
  const [draft, setDraft] = useState('')
  const [notice, setNotice] = useState('')
  const messageEndRef = useRef(null)
  const timersRef = useRef([])

  const order = useMemo(
    () => state.orders.find((item) => item.id === selectedId) ?? state.orders[0],
    [state.orders, selectedId],
  )

  useEffect(
    () => () => {
      timersRef.current.forEach((timer) => clearTimeout(timer))
    },
    [],
  )

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [state.messages.length, mobileTab])

  const showNotice = (text) => {
    setNotice(text)
    const timer = setTimeout(() => setNotice(''), 2600)
    timersRef.current.push(timer)
  }

  const downloadFile = async (file) => {
    if (!state.clientToken) {
      showNotice('Reconnectez-vous pour télécharger ce fichier.')
      return
    }
    try {
      const response = await fetch(`/api/client/files/${encodeURIComponent(file.id)}/download`, {
        headers: { Authorization: `Bearer ${state.clientToken}` },
      })
      if (!response.ok) {
        showNotice('Téléchargement impossible pour le moment.')
        return
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = file.originalName
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch {
      showNotice('Téléchargement impossible pour le moment.')
    }
  }

  const sendMessage = (text, kind = 'text') => {
    const clean = text.trim()
    if (!clean) return
    addMessage({ sender: 'client', name: state.client?.name ?? 'Client atelier', text: clean, kind })
    setDraft('')
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    sendMessage(draft)
  }

  if (!order) {
    if (state.client) {
      return (
        <div className="tracking-page">
          <header className="page-head">
            <div>
              <span className="eyebrow">Espace client</span>
              <h1 className="section-title">Bonjour {state.client.name}</h1>
              <p className="section-lead">
                Votre espace est ouvert. Déposez un fichier pour lancer votre premier tirage.
              </p>
            </div>
            <span className="badge badge-green page-head-badge">
              <span className="live-dot" />
              Compte connecté
            </span>
          </header>

          <section className="card empty-state">
            <Icon name="upload_file" />
            <h2>Aucun fichier pour le moment</h2>
            <p>{MISSING_FILE_MESSAGE}</p>
            <Link to="/commande" className="btn btn-primary">
              <Icon name="upload_file" />
              Déposer mon fichier
            </Link>
            <small className="muted">
              Dès que votre fichier est déposé et la commande validée, son suivi s’affiche ici.
            </small>
          </section>
        </div>
      )
    }
    return (
      <div className="tracking-page">
        <div className="card empty-state">
          <Icon name="inbox" />
          <h2>Aucune commande pour le moment</h2>
          <p>Lancez un premier tirage : son avancement s’affichera ici, étape par étape.</p>
        </div>
      </div>
    )
  }

  const paper = PAPER_OPTIONS.find((p) => p.id === order.paper)
  const binding = BINDING_OPTIONS.find((b) => b.id === order.binding)
  const progress = (order.status / (ORDER_STAGES.length - 1)) * 100
  const remaining = Math.max(6, (ORDER_STAGES.length - 1 - order.status) * 14)

  return (
    <div className="tracking-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Suivi</span>
          <h1 className="section-title">Où en est votre tirage ?</h1>
          <p className="section-lead">
            Chaque étape est cochée au fur et à mesure. Une question ? Le comptoir est juste à côté, même pendant
            une coupure.
          </p>
        </div>
        <span className="badge badge-green page-head-badge">
          <span className="live-dot" />
          Le comptoir est ouvert
        </span>
      </header>

      {notice && <div className="toast">{notice}</div>}

      <div className="track-tabs" role="tablist" aria-label="Suivi ou messagerie">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'suivi'}
          className={`segment-btn ${mobileTab === 'suivi' ? 'is-active' : ''}`}
          onClick={() => setMobileTab('suivi')}
        >
          Suivi
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'chat'}
          className={`segment-btn ${mobileTab === 'chat' ? 'is-active' : ''}`}
          onClick={() => setMobileTab('chat')}
        >
          Le comptoir
        </button>
      </div>

      <div className="track-grid">
        <div className={`track-col ${mobileTab === 'suivi' ? 'is-mobile-active' : ''}`}>
          <section className="card track-order">
            <div className="row between wrap">
              <div className="row">
                <span className="track-order-icon">
                  <Icon name="print" />
                </span>
                <div>
                  <span className="small muted">En cours</span>
                  <h2 className="card-title">{order.id}</h2>
                </div>
              </div>
              {state.orders.length > 1 ? (
                <select
                  className="select select-compact"
                  value={order.id}
                  onChange={(event) => setSelectedId(event.target.value)}
                  aria-label="Choisir une commande"
                >
                  {state.orders.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.id} · {item.file}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="badge">
                  <Icon name="schedule" />
                  encore ~{remaining} min
                </span>
              )}
            </div>

            <div className="track-progress">
              <div className="row between">
                <strong>{ORDER_STAGES[order.status]?.label}</strong>
                <span className="small muted">{Math.round(progress)} %</span>
              </div>
              <div className="progress">
                <span style={{ width: `${progress}%` }} />
              </div>
            </div>

            <div className="track-details">
              <div>
                <span className="small muted">Fichier</span>
                <strong>{order.file}</strong>
              </div>
              <div>
                <span className="small muted">Quantité</span>
                <strong>
                  {order.pages} p. × {order.copies}
                </strong>
              </div>
              <div>
                <span className="small muted">Finition</span>
                <strong>
                  {paper?.label ?? 'A4'} · {binding?.label ?? 'Sans reliure'}
                </strong>
              </div>
              <div>
                <span className="small muted">Total</span>
                <strong>{formatFcfa(order.total)}</strong>
              </div>
            </div>

            <div className="track-order-foot">
              <span className="row small muted">
                <Icon name="event" />
                Lancée le {formatDate(order.createdAt)}
              </span>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => showNotice('Le reçu vous sera remis au retrait ou à la livraison.')}>
                <Icon name="receipt_long" />
                Reçu
              </button>
            </div>
          </section>

          {state.client && state.clientFiles.length > 0 && (
            <section className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Vos fichiers</h2>
                  <p className="card-sub">Nom, taille, date de dépôt et avancement de chaque fichier.</p>
                </div>
                <span className="badge">
                  <Icon name="folder" />
                  {state.clientFiles.length}
                </span>
              </div>
              <div className="storage-files">
                {state.clientFiles.map((file) => (
                  <ClientFileRow key={file.id} file={file} onDownload={downloadFile} />
                ))}
              </div>
            </section>
          )}

          <section className="card track-timeline-card">
            <div className="card-head">
              <div>
                <h2 className="card-title">Le chemin du fichier</h2>
                <p className="card-sub">On coche chaque étape au fur et à mesure.</p>
              </div>
              <span className="badge">
                <Icon name="sync" />
                à jour
              </span>
            </div>

            <ol className="timeline">
              {ORDER_STAGES.map((stage, index) => {
                const done = index < order.status
                const current = index === order.status
                return (
                  <li key={stage.id} className={`timeline-item ${done ? 'is-done' : ''} ${current ? 'is-current' : ''}`}>
                    <span className="timeline-marker">
                      <Icon name={done ? 'check' : stage.icon} />
                    </span>
                    <div className="timeline-body">
                      <div className="row between wrap">
                        <strong>{stage.label}</strong>
                        <span className="small muted">
                          {done ? formatTime(stageTime(order, index)) : current ? 'En cours' : '—'}
                        </span>
                      </div>
                      <p>{stage.detail}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>

          <section className="card track-map-card">
            <div className="card-head">
              <div>
                <h2 className="card-title">{order.delivery === 'express' ? 'Livraison express' : 'Retrait atelier'}</h2>
                <p className="card-sub">
                  {order.delivery === 'express' ? 'Brazzaville intra-muros · suivi du coursier' : BRAND.address}
                </p>
              </div>
              <span className="badge badge-amber">
                <Icon name="storefront" />
                À Diata
              </span>
            </div>

            <div className="track-map">
              <svg viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient id="mapBg" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#e9eefb" />
                    <stop offset="1" stopColor="#f3f8ff" />
                  </linearGradient>
                </defs>
                <rect width="400" height="180" fill="url(#mapBg)" />
                <g stroke="#d5deef" strokeWidth="2">
                  <path d="M0 44h400M0 96h400M0 148h400" />
                  <path d="M70 0v180M160 0v180M250 0v180M340 0v180" />
                </g>
                <path d="M64 142C130 70 210 156 336 52" fill="none" stroke="#0051d5" strokeWidth="3" strokeDasharray="7 7" strokeLinecap="round" />
                <circle cx="64" cy="142" r="7" fill="#003d27" />
                <circle cx="336" cy="52" r="7" fill="#0051d5" />
              </svg>
              <span className="map-pin map-pin-origin">
                <Icon name="storefront" />
                Atelier
              </span>
              <span className="map-pin map-pin-dest">
                <Icon name="home" />
                Vous
              </span>
            </div>

            {order.delivery === 'express' ? (
              <div className="courier-card">
                <span className="avatar avatar-green">MS</span>
                <div className="grow">
                  <strong>Coursier de l’atelier</strong>
                  <small className="muted">
                    Scooter · Brazzaville · à {remaining} min
                  </small>
                </div>
                <a href={`tel:${BRAND.phone.replace(/\s/g, '')}`} className="icon-btn" aria-label="Appeler le coursier">
                  <Icon name="call" />
                </a>
                <button type="button" className="icon-btn" aria-label="Message au coursier" onClick={() => setMobileTab('chat')}>
                  <Icon name="chat" />
                </button>
              </div>
            ) : (
              <div className="courier-card">
                <span className="avatar avatar-amber">
                  <Icon name="storefront" />
                </span>
                <div className="grow">
                  <strong>Retrait au comptoir</strong>
                  <small className="muted">{BRAND.address}</small>
                </div>
                <span className="badge badge-green">{BRAND.hours}</span>
              </div>
            )}
          </section>

          <section className={`card resiliency-card ${state.energyMode}`}>
            <span className="resiliency-icon">
              <Icon name={state.energyMode === 'normal' ? 'bolt' : state.energyMode === 'backup' ? 'emergency_home' : 'engineering'} />
            </span>
            <div className="grow">
              <strong>
                {state.energyMode === 'normal'
                  ? 'Le courant est disponible'
                  : state.energyMode === 'backup'
                    ? 'Le groupe tourne'
                    : 'Courte pause à l’atelier'}
              </strong>
              <p>
                {state.energyMode === 'normal'
                  ? 'Votre commande avance normalement.'
                  : state.energyMode === 'backup'
                    ? 'Votre délai ne change pas : la production continue sur le groupe.'
                    : 'La file est en pause quelques minutes. Votre place est gardée.'}
              </p>
            </div>
            <span className={`badge ${state.energyMode === 'backup' ? 'badge-amber' : state.energyMode === 'suspended' ? 'badge-red' : 'badge-green'}`}>
              {state.energyMode === 'normal' ? 'OK' : state.energyMode === 'backup' ? 'Groupe' : 'Pause'}
            </span>
          </section>
        </div>

        <aside className={`track-chat card ${mobileTab === 'chat' ? 'is-mobile-active' : ''}`}>
          <div className="chat-head">
            <span className="chat-avatar">
              <span className="avatar avatar-green">AA</span>
              <span className="chat-online" />
            </span>
            <div className="grow">
              <strong>Le comptoir</strong>
              <small className="muted">À Diata · répond vite</small>
            </div>
            <span className="badge chat-head-badge">
              <Icon name="forum" />
              Ici
            </span>
          </div>

          <div className="chat-context">
            <Icon name="print" />
            <span>
              À propos de <strong>{order.id}</strong> · {order.file}
            </span>
          </div>

          <div className="chat-messages">
            {state.messages.map((message) => {
              if (message.sender === 'system') {
                return (
                  <div key={message.id} className="chat-system">
                    <Icon name="bolt" />
                    <span>{message.text}</span>
                  </div>
                )
              }
              const mine = message.sender === 'client'
              return (
                <div key={message.id} className={`chat-row ${mine ? 'is-mine' : ''}`}>
                  {!mine && <span className="avatar avatar-sm avatar-green">AA</span>}
                  <div className={`chat-bubble ${mine ? 'is-mine' : ''}`}>
                    <div className="chat-bubble-meta">
                      <strong>{mine ? message.name : 'Le comptoir'}</strong>
                      <span>{formatTime(message.at)}</span>
                    </div>
                    <p>{message.text}</p>
                  </div>
                </div>
              )
            })}

            <div ref={messageEndRef} />
          </div>

          <div className="chat-quick">
            {QUICK_REPLIES.map((reply) => (
              <button key={reply} type="button" className="chip" onClick={() => sendMessage(reply)}>
                {reply}
              </button>
            ))}
          </div>

          <div className="chat-recent-time">
            <span className="small muted">Dernier message {relativeTime(state.messages.at(-1)?.at)}</span>
          </div>

          <form className="chat-composer" onSubmit={handleSubmit}>
            <input
              className="composer-input"
              placeholder="Écrire au comptoir…"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              aria-label="Message à l’atelier"
            />
            <button type="submit" className="composer-send" aria-label="Envoyer" disabled={!draft.trim()}>
              <Icon name="send" />
            </button>
          </form>
          <p className="chat-disclaimer">
            <Icon name="info" />
            L’historique reste sur cet appareil. Quelqu’un du comptoir peut prendre le relais.
          </p>
        </aside>
      </div>
    </div>
  )
}
