import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Logo from './Logo.jsx'
import Icon from './Icon.jsx'
import StatusPill from './StatusPill.jsx'
import ThemeToggle from './ThemeToggle.jsx'
import { useStore } from '../lib/store-context.js'

const NAV = [
  { to: '/', end: true, label: 'Accueil', icon: 'home', short: 'Accueil' },
  { to: '/commande', label: 'Devis', icon: 'print', short: 'Devis' },
  { to: '/suivi', label: 'Suivi', icon: 'forum', short: 'Suivi' },
  { to: '/admin', label: 'Atelier', icon: 'admin_panel_settings', short: 'Atelier' },
]

const YEAR = new Date().getFullYear()

const TITLES = {
  '/': 'L’atelier',
  '/commande': 'Devis',
  '/suivi': 'Suivi',
  '/admin': 'Atelier',
  '/connexion': 'Votre compte',
}

export default function AppShell() {
  const { state } = useStore()
  const { pathname } = useLocation()
  const title = TITLES[pathname] ?? 'Atelier'
  const account = state.admin
    ? { label: 'Gérant atelier', detail: 'Accès atelier', icon: 'shield_person' }
    : state.client
      ? {
          label: state.client.name,
          detail: state.client.phone
            ? state.client.phone.startsWith('+')
              ? state.client.phone
              : `+242 ${state.client.phone}`
            : '',
          icon: 'person',
        }
      : { label: 'Votre compte', detail: 'Client ou atelier', icon: 'passkey' }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-head">
          <Link to="/" className="sidebar-logo" aria-label="ArcAngePrint, accueil">
            <Logo tone="light" />
          </Link>
        </div>

        <nav className="side-nav" aria-label="Navigation principale">
          <p className="side-label">Navigation</p>
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `side-link ${isActive ? 'is-active' : ''}`}
            >
              <Icon name={item.icon} className="side-icon" />
              <span>{item.label}</span>
              {item.to === '/admin' && state.energyMode === 'backup' && <span className="side-badge">!</span>}
            </NavLink>
          ))}
        </nav>

        <div className="side-status">
          <div className="side-status-top">
            <span className="side-status-eyebrow">En ce moment</span>
            <StatusPill compact />
          </div>
          <p className="side-status-copy">
            {state.energyMode === 'normal'
              ? 'On imprime normalement.'
              : state.energyMode === 'backup'
                ? 'Le groupe tourne, la presse aussi.'
                : 'Courte pause, on reprend dans 30 min.'}
          </p>
          <Link to="/commande" className="btn btn-light btn-block">
            <Icon name="add" />
            Nouvelle commande
          </Link>
        </div>

        <Link to="/connexion" className="side-account">
          <span className="side-account-icon">
            <Icon name={account.icon} />
          </span>
          <span className="side-account-text">
            <strong>{account.label}</strong>
            <small>{account.detail}</small>
          </span>
          <Icon name="chevron_right" className="side-account-chevron" />
        </Link>
      </aside>

      <div className="main">
        <header className="topbar">
          <Link to="/" className="topbar-brand" aria-label="ArcAngePrint, accueil">
            <Logo compact />
          </Link>
          <div className="topbar-title">
            <span className="eyebrow">ArcAngePrint</span>
            <strong>{title}</strong>
          </div>
          <div className="topbar-actions">
            <StatusPill className="topbar-status" />
            <ThemeToggle className="theme-toggle-topbar" />
            <Link to="/connexion" className="icon-btn topbar-account" aria-label="Connexion">
              <Icon name={account.icon} />
            </Link>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>

        <footer className="app-footer">
          <div className="footer-brand">
            <Logo compact />
            <span>© {YEAR} ArcAngePrint — Tirage numérique à la demande.</span>
          </div>
          <div className="footer-links">
            <Link to="/commande">Demander un devis</Link>
            <Link to="/suivi">Suivre un tirage</Link>
            <Link to="/admin">Accès atelier</Link>
          </div>
        </footer>

        <nav className="bottom-nav" aria-label="Navigation mobile">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `bottom-link ${isActive ? 'is-active' : ''}`}
            >
              <span className="bottom-icon-wrap">
                <Icon name={item.icon} />
                {item.to === '/admin' && state.energyMode === 'backup' && <span className="bottom-dot" />}
              </span>
              <span>{item.short}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}
