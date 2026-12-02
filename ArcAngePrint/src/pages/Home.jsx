import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { useStore } from '../lib/store-context.js'
import { computeQuote } from '../lib/pricing.js'
import { etaLabel, formatFcfa } from '../lib/format.js'
import { BRAND, REVIEWS, SERVICES } from '../lib/constants.js'

const STEPS = [
  { icon: 'upload_file', title: 'Déposez', text: 'PDF, DOCX ou image. On regarde les marges et les polices avant de lancer.' },
  { icon: 'tune', title: 'Choisissez', text: 'Papier, couleur, reliure, retrait ou livraison. Le prix bouge avec vous.' },
  { icon: 'bolt', title: 'On imprime', text: 'La presse démarre après votre validation. Le groupe prend le relais si le courant coupe.' },
  { icon: 'local_shipping', title: 'Récupérez', text: 'Au comptoir de Diata, ou livré à Brazzaville. On vous prévient quand c’est prêt.' },
]

const ENERGY_COPY = {
  normal: {
    icon: 'bolt',
    tone: 'green',
    title: 'Le courant est là, on imprime normalement',
    text: 'Réseau E²C disponible. Le tarif électricité s’applique sur votre devis.',
    tag: 'Courant OK',
  },
  backup: {
    icon: 'emergency_home',
    tone: 'amber',
    title: 'Le groupe prend le relais',
    text: 'Pas d’arrêt de production. Le tarif groupe (l’ancien prix) s’applique et reste affiché avant validation.',
    tag: 'Groupe en marche',
  },
  suspended: {
    icon: 'engineering',
    tone: 'red',
    title: 'On fait une courte maintenance',
    text: 'Reprise sous 30 minutes. Vous pouvez préparer votre devis, on le lancera au retour du courant.',
    tag: 'Retour sous 30 min',
  },
}

function EnergyBanner() {
  const { state } = useStore()
  const cfg = ENERGY_COPY[state.energyMode] ?? ENERGY_COPY.normal
  return (
    <div className={`energy-banner tone-${cfg.tone}`}>
      <span className="energy-banner-icon">
        <Icon name={cfg.icon} />
      </span>
      <div className="energy-banner-copy">
        <div className="row wrap">
          <strong>{cfg.title}</strong>
          <span className={`badge badge-${cfg.tone === 'green' ? 'green' : cfg.tone === 'amber' ? 'amber' : 'red'}`}>
            {cfg.tag}
          </span>
        </div>
        <p>{cfg.text}</p>
      </div>
      <Link to="/admin" className="btn btn-light btn-sm energy-banner-cta">
        État atelier
        <Icon name="arrow_forward" />
      </Link>
    </div>
  )
}

export default function Home() {
  const { state } = useStore()
  const [colorMode, setColorMode] = useState('bw')
  const [pages, setPages] = useState(24)
  const [copies, setCopies] = useState(2)

  const quote = computeQuote({
    pages,
    copies,
    colorMode,
    rates: state.rates,
    energyMode: state.energyMode,
  })

  const adjustCopies = (delta) => setCopies((c) => Math.max(1, Math.min(500, c + delta)))

  return (
    <div className="home-page">
      <section className="hero">
        <div className="hero-copy animate-in">
          <span className="eyebrow">Atelier d’impression numérique · Diata, Brazzaville</span>
          <h1 className="hero-title">
            Vos documents imprimés, <span className="hero-highlight">même quand le courant part.</span>
          </h1>
          <p className="hero-lead">
            Devis clair, tirage le jour même et suivi avec le comptoir. Quand le courant coupe, le groupe
            démarre et votre commande avance quand même.
          </p>
          <div className="hero-actions">
            <Link to="/commande" className="btn btn-primary btn-lg">
              <Icon name="print" />
              Lancer un tirage
            </Link>
            <Link to="/suivi" className="btn btn-ghost btn-lg">
              <Icon name="radar" />
              Suivre ma commande
            </Link>
          </div>
          <div className="hero-trust">
            <div className="avatar-stack" aria-hidden="true">
              {['AD', 'MK', 'FS', 'SO'].map((initials, index) => (
                <span key={initials} className={`avatar avatar-sm avatar-tone-${index}`}>
                  {initials}
                </span>
              ))}
            </div>
            <div className="hero-rating">
              <span className="stars" aria-label="4,9 sur 5">
                {[0, 1, 2, 3, 4].map((n) => (
                  <Icon key={n} name="star" fill className="star" />
                ))}
              </span>
              <span className="small">
                <strong>4,9/5</strong> · 320 retours clients
              </span>
            </div>
            <span className="hero-trust-sep" />
            <span className="badge badge-green">
              <Icon name="payments" />
              MTN MoMo & Airtel Money
            </span>
          </div>
        </div>

        <div className="sim-card card-lg animate-in">
          <div className="sim-head">
            <div>
              <span className="eyebrow">Au comptoir</span>
              <h2 className="card-title">Le prix, sans détour</h2>
            </div>
            <span className="badge">
              <Icon name="calculate" />
              à la page près
            </span>
          </div>

          <div className="sim-body">
            <div className="field">
              <span className="label">Type d’impression</span>
              <div className="segment" role="group" aria-label="Type d’impression">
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

            <div className="sim-slider">
              <div className="row between">
                <span className="label">Nombre de pages</span>
                <span className="sim-value">{pages}</span>
              </div>
              <input
                type="range"
                min="1"
                max="200"
                value={pages}
                onChange={(event) => setPages(Number(event.target.value))}
                className="range"
                aria-label="Nombre de pages"
              />
              <div className="row between small muted">
                <span>1 page</span>
                <span>200 pages</span>
              </div>
            </div>

            <div className="row between sim-copies">
              <span className="label">Exemplaires</span>
              <div className="stepper">
                <button type="button" onClick={() => adjustCopies(-1)} aria-label="Retirer un exemplaire">
                  <Icon name="remove" />
                </button>
                <span>{copies}</span>
                <button type="button" onClick={() => adjustCopies(1)} aria-label="Ajouter un exemplaire">
                  <Icon name="add" />
                </button>
              </div>
            </div>

            <div className="sim-total">
              <div>
                <span className="small muted">À régler au comptoir</span>
                <strong>{formatFcfa(quote.total)}</strong>
              </div>
              <div className="sim-eta">
                <Icon name="schedule" />
                <span>
                  Prêt vers <strong>{etaLabel(quote.minutes)}</strong>
                </span>
              </div>
            </div>

            <Link
              to="/commande"
              state={{ pages, copies, colorMode }}
              className="btn btn-primary btn-block btn-lg"
            >
              Configurer ce tirage
              <Icon name="arrow_forward" />
            </Link>
          </div>

          <p className="sim-note">
            <Icon name="check_circle" />
            Prix ferme affiché avant validation. Le tarif électricité ou groupe est déjà appliqué.
          </p>
        </div>
      </section>

      <section className="telemetry">
        <div className="telemetry-card">
          <span className="telemetry-icon tone-green">
            <Icon name="timer" />
          </span>
          <div>
            <strong>18 min</strong>
            <span>D’attente en moyenne</span>
          </div>
        </div>
        <div className="telemetry-card">
          <span className="telemetry-icon tone-blue">
            <Icon name="print" />
          </span>
          <div>
            <strong>{state.orders.filter((o) => o.status < 4).length} en cours</strong>
            <span>Sur la file du jour</span>
          </div>
        </div>
        <div className="telemetry-card">
          <span className="telemetry-icon tone-amber">
            <Icon name="bolt" />
          </span>
          <div>
            <strong>100 %</strong>
            <span>Sans coupure de service</span>
          </div>
        </div>
        <div className="telemetry-card">
          <span className="telemetry-icon tone-violet">
            <Icon name="support_agent" />
          </span>
          <div>
            <strong>Le comptoir</strong>
            <span>Quelqu’un vous répond</span>
          </div>
        </div>
      </section>

      <EnergyBanner />

      <section className="home-block">
        <div className="block-head">
          <div>
            <span className="eyebrow">Ce qu’on imprime</span>
            <h2 className="section-title">Du mémoire au flyer, sans détour</h2>
            <p className="section-lead">
              Petite ou grande série. Dites-nous ce qu’il vous faut, on s’occupe du fichier, du papier et de la
              finition.
            </p>
          </div>
          <Link to="/commande" className="btn btn-ghost btn-sm block-head-cta">
            Voir tous les tarifs
            <Icon name="arrow_forward" />
          </Link>
        </div>

        <div className="services-grid">
          {SERVICES.map((service) => (
            <Link
              key={service.id}
              to="/commande"
              state={{ service: service.id }}
              className={`service-card svc-${service.accent}`}
            >
              <span className="service-icon">
                <Icon name={service.icon} />
              </span>
              <h3>{service.title}</h3>
              <p>{service.detail}</p>
              <span className="service-tag">
                {service.tag}
                <Icon name="arrow_forward" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="how-card card-lg">
        <div className="block-head">
          <div>
            <span className="eyebrow">Comment ça se passe</span>
            <h2 className="section-title">Déposez, on s’occupe du reste</h2>
          </div>
          <span className="badge">
            <Icon name="place" />
            Diata, Brazzaville
          </span>
        </div>
        <div className="how-grid">
          {STEPS.map((step, index) => (
            <div key={step.title} className="how-step">
              <span className="how-number">{String(index + 1).padStart(2, '0')}</span>
              <span className="how-icon">
                <Icon name={step.icon} />
              </span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="why-card">
        <div className="why-copy">
          <span className="eyebrow eyebrow-light">Pourquoi on tient</span>
          <h2 className="section-title why-title">On imprime à Brazzaville, avec le courant… et sans lui.</h2>
          <p>
            Le groupe, la file de production et le comptoir sont pensés pour le terrain : les coupures, les
            urgences de 16 h et les livraisons à Diata. Pas pour une salle blanche.
          </p>
          <div className="why-points">
            <span>
              <Icon name="check_circle" />
              Prix annoncé, prix payé
            </span>
            <span>
              <Icon name="check_circle" />
              Où en est votre tirage, à tout moment
            </span>
            <span>
              <Icon name="check_circle" />
              MTN MoMo et Airtel Money au comptoir
            </span>
            <span>
              <Icon name="check_circle" />
              Livraison dans Brazzaville en 2 h
            </span>
          </div>
          <Link to="/commande" className="btn btn-light btn-lg">
            Obtenir mon devis
            <Icon name="arrow_forward" />
          </Link>
        </div>
        <div className="why-metrics">
          <div className="why-metric">
            <strong>12 000+</strong>
            <span>documents sortis</span>
          </div>
          <div className="why-metric">
            <strong>98 %</strong>
            <span>prêts à l’heure</span>
          </div>
          <div className="why-metric">
            <strong>2 h</strong>
            <span>livraison express</span>
          </div>
          <div className="why-metric">
            <strong>0</strong>
            <span>arrêt pendant une coupure</span>
          </div>
        </div>
      </section>

      <section className="home-block">
        <div className="block-head">
          <div>
            <span className="eyebrow">Ce qu’ils nous disent</span>
            <h2 className="section-title">Des retours du comptoir</h2>
          </div>
          <span className="row small muted">
            <Icon name="forum" />
            Recueillis à l’atelier
          </span>
        </div>
        <div className="reviews-grid">
          {REVIEWS.map((review) => (
            <figure key={review.name} className="review-card">
              <div className="stars" aria-label={`${review.stars} sur 5`}>
                {Array.from({ length: review.stars }).map((_, n) => (
                  <Icon key={n} name="star" fill className="star" />
                ))}
              </div>
              <blockquote>{review.text}</blockquote>
              <figcaption>
                <span className="avatar avatar-sm">{review.name.slice(0, 2)}</span>
                <span>
                  <strong>{review.name}</strong>
                  <small>{review.role}</small>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <div className="cta-band-copy">
          <span className="eyebrow eyebrow-light">Un doute avant d’envoyer ?</span>
          <h2>Écrivez au comptoir, on regarde avec vous.</h2>
          <p>Un fichier qui coince, un format bizarre, une livraison pressée : appelez ou écrivez, du lundi au samedi, 8 h – 20 h.</p>
        </div>
        <div className="cta-band-actions">
          <a
            href={`https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent('Bonjour ArcAngePrint, je souhaite un devis impression.')}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-light btn-lg"
          >
            <Icon name="chat" />
            Écrire sur WhatsApp
          </a>
          <Link to="/suivi" className="btn btn-outline-light btn-lg">
            <Icon name="forum" />
            Ouvrir le suivi
          </Link>
        </div>
      </section>
    </div>
  )
}
