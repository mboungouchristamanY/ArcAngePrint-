import { useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PhoneInput from '../components/PhoneInput.jsx'
import { useStore } from '../lib/store-context.js'
import { computeQuote, estimatePagesFromFile } from '../lib/pricing.js'
import { formatBytes, formatFcfa } from '../lib/format.js'
import { BINDING_OPTIONS, DELIVERY_OPTIONS, MISSING_FILE_MESSAGE, PAPER_OPTIONS, SERVICES } from '../lib/constants.js'

const SIDES = [
  { id: 'simple', label: 'Recto', detail: 'Une face imprimée' },
  { id: 'duplex', label: 'Recto-verso', detail: 'Deux faces, papier économisé' },
]

const MAX_FILE_BYTES = 50 * 1024 * 1024
const ALLOWED_EXTENSIONS = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png', 'webp']

const ENERGY_NOTE = {
  normal: 'Tarif normal, le courant est disponible.',
  backup: 'Le groupe tourne : l’ancien tarif s’applique, déjà compris dans le prix.',
  suspended: 'Courte pause : préparez la commande, on lance au retour.',
}

function fileIcon(name = '') {
  const ext = name.split('.').pop()?.toLowerCase()
  if (ext === 'pdf') return 'picture_as_pdf'
  if (['doc', 'docx'].includes(ext)) return 'description'
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) return 'image'
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'table_chart'
  return 'draft'
}

export default function Order() {
  const { state, createOrder } = useStore()
  const location = useLocation()
  const navigate = useNavigate()
  const preset = location.state || {}
  const fileInputRef = useRef(null)

  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [pages, setPages] = useState(preset.pages ?? 24)
  const [copies, setCopies] = useState(preset.copies ?? 1)
  const [colorMode, setColorMode] = useState(preset.colorMode ?? 'bw')
  const [sides, setSides] = useState('simple')
  const [paper, setPaper] = useState('standard')
  const [binding, setBinding] = useState('staple')
  const [delivery, setDelivery] = useState('express')
  const [contactName, setContactName] = useState(state.client?.name ?? '')
  const [contactPhone, setContactPhone] = useState(state.client?.phone ?? '')
  const [instructions, setInstructions] = useState('')
  const [payment, setPayment] = useState('MTN Mobile Money')
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(null)

  const service = SERVICES.find((s) => s.id === preset.service)

  const quote = useMemo(
    () =>
      computeQuote({
        pages,
        copies,
        colorMode,
        sides,
        paper,
        binding,
        delivery,
        rates: state.rates,
        energyMode: state.energyMode,
      }),
    [pages, copies, colorMode, sides, paper, binding, delivery, state.rates, state.energyMode],
  )

  const adjust = (setter, delta, min = 1, max = 2000) =>
    setter((value) => Math.min(max, Math.max(min, Number(value) + delta)))

  const applyFile = async (incoming) => {
    if (!incoming) return
    const extension = incoming.name.split('.').pop()?.toLowerCase()
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      setError('Ce format n’est pas accepté. Envoyez un PDF, un fichier Office ou une image.')
      return
    }
    if (incoming.size > MAX_FILE_BYTES) {
      setError('Ce fichier dépasse 50 Mo. Compressez-le ou passez au comptoir avec une clé.')
      return
    }
    setPages(estimatePagesFromFile(incoming))
    setError('')
    setUploading(true)
    try {
      const body = new FormData()
      body.append('file', incoming)
      const response = await fetch('/api/upload', { method: 'POST', body })
      const data = await response.json().catch(() => null)
      if (!response.ok || !data?.ok || !data.file) {
        setError(data?.error || 'L’envoi au serveur a échoué. Réessayez dans un instant.')
        return
      }
      setFile({
        id: data.file.id,
        name: incoming.name,
        size: incoming.size,
        storedAs: data.file.storedAs,
        sha256: data.file.sha256,
        remote: true,
      })
    } catch {
      setError('Le serveur de l’atelier est injoignable. Vérifiez la connexion et réessayez.')
    } finally {
      setUploading(false)
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    const incoming = event.dataTransfer.files?.[0]
    applyFile(incoming)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!file?.id) {
      setError(MISSING_FILE_MESSAGE)
      fileInputRef.current?.focus()
      return
    }
    if (contactPhone.replace(/\D/g, '').length < 8) {
      setError('Ajoutez un numéro WhatsApp complet pour que le comptoir puisse vous joindre.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const order = await createOrder({
        fileId: file.id,
        pages,
        copies,
        colorMode,
        sides,
        paper,
        binding,
        delivery,
        instructions,
        client: contactName.trim() || undefined,
        phone: contactPhone.trim() || undefined,
        payment,
      })
      setSubmitted(order)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (submitError) {
      setError(submitError.message || 'La commande n’a pas pu être enregistrée.')
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div className="order-page">
        <div className="order-success card-lg animate-in">
          <span className="order-success-icon">
            <Icon name="task_alt" />
          </span>
          <span className="eyebrow">Commande confirmée</span>
          <h1 className="section-title">C’est parti, votre tirage est lancé !</h1>
          <p className="section-lead">
            La commande <strong>{submitted.id}</strong> est dans la file. On vous écrit ici dès que le fichier
            passe en vérification, et à chaque étape ensuite.
          </p>

          <div className="order-success-grid">
            <div>
              <span className="small muted">Fichier</span>
              <strong>{submitted.file}</strong>
            </div>
            <div>
              <span className="small muted">Tirage</span>
              <strong>
                {submitted.pages} pages × {submitted.copies}
              </strong>
            </div>
            <div>
              <span className="small muted">Total</span>
              <strong>{formatFcfa(submitted.total)}</strong>
            </div>
            <div>
              <span className="small muted">Retrait</span>
              <strong>{submitted.delivery === 'express' ? 'Livraison express' : 'Retrait atelier'}</strong>
            </div>
          </div>

          <div className="order-success-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate('/suivi')}>
              <Icon name="radar" />
              Suivre ma commande
            </button>
            <Link to="/commande" className="btn btn-ghost btn-lg" onClick={() => setSubmitted(null)}>
              <Icon name="add" />
              Nouveau tirage
            </Link>
          </div>
          <p className="hint">Vous pouvez fermer cette page : la commande reste dans Suivi, avec son numéro.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="order-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Devis</span>
          <h1 className="section-title">Qu’est-ce qu’on imprime aujourd’hui ?</h1>
          <p className="section-lead">
            Déposez le fichier, choisissez le papier et les finitions. Le prix se met à jour au fur et à mesure.
          </p>
          {service && (
            <span className="badge page-head-badge">
              <Icon name={service.icon} />
              {service.title}
            </span>
          )}
        </div>
        <div className="order-steps" aria-label="Étapes de commande">
          {['Fichier', 'Finitions', 'Envoi'].map((step, index) => (
            <span key={step} className={`order-step ${index === 0 ? 'is-current' : ''}`}>
              <span>{index + 1}</span>
              {step}
            </span>
          ))}
        </div>
      </header>

      <form className="order-layout" onSubmit={handleSubmit}>
        <div className="order-main">
          <section className="card section-card">
            <div className="section-card-head">
              <span className="section-num">01</span>
              <div>
                <h2 className="card-title">Votre fichier</h2>
                <p className="card-sub">PDF, Word, PowerPoint, Excel ou image. 50 Mo max. On vérifie le fichier avant de lancer.</p>
              </div>
            </div>

            <div
              className={`dropzone ${dragging ? 'is-dragging' : ''} ${file ? 'has-file' : ''}`}
              onDragOver={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => !file && fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click()
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="sr-only"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.webp"
                onChange={(event) => applyFile(event.target.files?.[0])}
              />

              {file ? (
                <div className="file-chip">
                  <span className="file-chip-icon">
                    <Icon name={fileIcon(file.name)} />
                  </span>
                  <div className="file-chip-info">
                    <strong>{file.name}</strong>
                    <span>
                      {formatBytes(file.size)} · {pages} pages estimées
                    </span>
                  </div>
                  <span className={`badge ${uploading ? '' : 'badge-green'}`}>
                    <Icon name={uploading ? 'upload' : file.remote ? 'cloud_done' : 'check_circle'} />
                    {uploading ? 'Envoi…' : file.remote ? 'Au serveur' : 'Sur cet appareil'}
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Retirer le fichier"
                    onClick={(event) => {
                      event.stopPropagation()
                      setFile(null)
                    }}
                  >
                    <Icon name="close" />
                  </button>
                </div>
              ) : (
                <>
                  <span className="dropzone-icon">
                    <Icon name="cloud_upload" />
                  </span>
                  <strong>Glissez votre fichier ici</strong>
                  <span className="small muted">ou cliquez pour parcourir vos fichiers</span>
                  <span className="dropzone-formats">PDF · DOCX · PPTX · XLSX · JPG · PNG</span>
                </>
              )}
            </div>

            <div className="dropzone-foot">
              <span className="row small muted">
                <Icon name="upload_file" />
                Envoi à l’atelier · 50 Mo max · vérifié avant impression
              </span>
            </div>

            {error && <p className="error-text">{error}</p>}

            <div className="order-inline-fields">
              <div className="field">
                <label className="label" htmlFor="pages">
                  Nombre de pages
                </label>
                <div className="input-stepper">
                  <button type="button" onClick={() => adjust(setPages, -1)} aria-label="Moins de pages">
                    <Icon name="remove" />
                  </button>
                  <input
                    id="pages"
                    type="number"
                    min="1"
                    max="2000"
                    value={pages}
                    onChange={(event) => setPages(Math.max(1, Math.min(2000, Number(event.target.value) || 1)))}
                  />
                  <button type="button" onClick={() => adjust(setPages, 1)} aria-label="Plus de pages">
                    <Icon name="add" />
                  </button>
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="copies">
                  Exemplaires
                </label>
                <div className="input-stepper">
                  <button type="button" onClick={() => adjust(setCopies, -1, 1, 500)} aria-label="Moins d’exemplaires">
                    <Icon name="remove" />
                  </button>
                  <input
                    id="copies"
                    type="number"
                    min="1"
                    max="500"
                    value={copies}
                    onChange={(event) => setCopies(Math.max(1, Math.min(500, Number(event.target.value) || 1)))}
                  />
                  <button type="button" onClick={() => adjust(setCopies, 1, 1, 500)} aria-label="Plus d’exemplaires">
                    <Icon name="add" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="card section-card">
            <div className="section-card-head">
              <span className="section-num">02</span>
              <div>
                <h2 className="card-title">Réglages d’impression</h2>
                <p className="card-sub">Changez ce que vous voulez, le prix suit tout seul.</p>
              </div>
            </div>

            <div className="field">
              <span className="label">Couleur</span>
              <div className="segment" role="group" aria-label="Couleur d’impression">
                <button
                  type="button"
                  className={`segment-btn ${colorMode === 'bw' ? 'is-active' : ''}`}
                  onClick={() => setColorMode('bw')}
                >
                  Noir & blanc
                </button>
                <button
                  type="button"
                  className={`segment-btn ${colorMode === 'color' ? 'is-active' : ''}`}
                  onClick={() => setColorMode('color')}
                >
                  Couleur
                </button>
              </div>
            </div>

            <div className="field">
              <span className="label">Impression</span>
              <div className="options-grid options-grid-2">
                {SIDES.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={`option-card ${sides === option.id ? 'is-selected' : ''}`}
                    onClick={() => setSides(option.id)}
                  >
                    <span className="option-radio" />
                    <span className="option-body">
                      <strong>{option.label}</strong>
                      <small>{option.detail}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span className="label">Papier</span>
              <div className="options-grid">
                {PAPER_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={`option-card ${paper === option.id ? 'is-selected' : ''}`}
                    onClick={() => setPaper(option.id)}
                  >
                    <span className="option-radio" />
                    <span className="option-body">
                      <strong>{option.label}</strong>
                      <small>{option.detail}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span className="label">Reliure</span>
              <div className="options-grid">
                {BINDING_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={`option-card ${binding === option.id ? 'is-selected' : ''}`}
                    onClick={() => setBinding(option.id)}
                  >
                    <span className="option-radio" />
                    <span className="option-body">
                      <strong>{option.label}</strong>
                      <small>{option.detail}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="card section-card">
            <div className="section-card-head">
              <span className="section-num">03</span>
              <div>
                <h2 className="card-title">Retrait & coordonnées</h2>
                <p className="card-sub">Pour vous prévenir quand c’est prêt. Vous pouvez aussi simplement passer au comptoir.</p>
              </div>
            </div>

            <div className="options-grid options-grid-2">
              {DELIVERY_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`option-card option-card-delivery ${delivery === option.id ? 'is-selected' : ''}`}
                  onClick={() => setDelivery(option.id)}
                >
                  <span className="option-radio" />
                  <span className="option-icon">
                    <Icon name={option.icon} />
                  </span>
                  <span className="option-body">
                    <strong>{option.label}</strong>
                    <small>{option.detail}</small>
                  </span>
                </button>
              ))}
            </div>

            <div className="order-inline-fields">
              <div className="field">
                <label className="label" htmlFor="contact-name">
                  Nom affiché
                </label>
                <input
                  id="contact-name"
                  className="input"
                  placeholder="Ex. Awa Diop"
                  value={contactName}
                  onChange={(event) => setContactName(event.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="contact-phone">
                  Téléphone / WhatsApp
                </label>
                <PhoneInput
                  id="contact-phone"
                  placeholder="06 000 00 00"
                  value={contactPhone}
                  onChange={(event) => setContactPhone(event.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="instructions">
                Instructions particulières
              </label>
              <textarea
                id="instructions"
                className="textarea"
                placeholder="Fond perdu, orientation, page de garde, code couleur…"
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
              />
            </div>

            <div className="field">
              <label className="label" htmlFor="payment">
                Paiement
              </label>
              <select id="payment" className="select" value={payment} onChange={(event) => setPayment(event.target.value)}>
                <option>MTN Mobile Money</option>
                <option>Airtel Money</option>
                <option>Espèces à l’atelier</option>
              </select>
            </div>
          </section>
        </div>

        <aside className="order-aside">
          <div className="quote-card card">
            <div className="row between">
              <span className="eyebrow">Votre devis</span>
              <span className="badge">
                <Icon name="sync" />
                à jour
              </span>
            </div>
            <h2 className="card-title quote-title">{formatFcfa(quote.total)}</h2>
            <p className="small muted">
              {quote.safePages} pages × {quote.safeCopies} · {colorMode === 'color' ? 'couleur' : 'noir & blanc'}
            </p>

            <div className={`quote-energy tone-${state.energyMode}`}>
              <Icon name={state.energyMode === 'backup' ? 'emergency_home' : state.energyMode === 'suspended' ? 'engineering' : 'bolt'} />
              <span>{ENERGY_NOTE[state.energyMode]}</span>
            </div>

            <div className="quote-lines">
              <div className="quote-line">
                <span>Impression {colorMode === 'color' ? 'couleur' : 'noir & blanc'}</span>
                <strong>{formatFcfa(quote.printTotal)}</strong>
              </div>
              <div className="quote-line">
                <span>Papier {quote.paperCfg.label} · reliure {quote.bindingCfg.label}</span>
                <strong>Inclus</strong>
              </div>
              <div className="quote-line">
                <span>{quote.deliveryCfg.label}</span>
                <strong>{quote.deliveryTotal ? formatFcfa(quote.deliveryTotal) : 'Gratuit'}</strong>
              </div>
            </div>

            <div className="quote-total">
              <span>À régler</span>
              <strong>{formatFcfa(quote.total)}</strong>
            </div>

            <div className="quote-meta">
              <span>
                <Icon name="schedule" />
                Prêt en ~{quote.minutes} min
              </span>
              <span>
                <Icon name="description" />
                {quote.sheets} feuilles
              </span>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block btn-lg"
              disabled={state.energyMode === 'suspended' || uploading || submitting}
            >
              <Icon
                name={state.energyMode === 'suspended' ? 'pause_circle' : uploading || submitting ? 'upload' : 'send'}
              />
              {state.energyMode === 'suspended'
                ? 'Courte pause'
                : uploading
                  ? 'Envoi du fichier…'
                  : submitting
                    ? 'Enregistrement…'
                    : 'Envoyer en production'}
            </button>
            {state.energyMode === 'suspended' && (
              <p className="hint">On reprend dans 30 min environ. Vous pouvez valider dès le retour du courant.</p>
            )}

            <div className="quote-trust">
              <span>
                <Icon name="payments" />
                MTN Mobile Money, Airtel Money ou espèces
              </span>
              <span>
                <Icon name="support_agent" />
                Le comptoir vous répond
              </span>
            </div>
          </div>
        </aside>
      </form>
    </div>
  )
}
