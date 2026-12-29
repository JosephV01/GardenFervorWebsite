import { useEffect, useMemo, useState } from 'react'
import { api, type SessionUser, type WorldSave } from './api'
import './App.css'

type Page = 'home' | 'login' | 'register' | 'dashboard' | 'worlds' | 'settings' | 'admin'
type Notice = { kind: 'success' | 'error' | 'info'; text: string } | null

const navItems: { id: Page; label: string }[] = [
  { id: 'home', label: 'Découvrir' }, { id: 'worlds', label: 'Mes mondes' },
]

function Icon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    leaf: 'M20 4C11 4 5 8 5 15c0 3 2 5 5 5 7 0 11-7 10-16ZM4 21c4-6 8-9 14-13',
    compass: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm4-14-2 6-6 2 2-6 6-2Z',
    user: 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z',
    arrow: 'M5 12h14m-7-7 7 7-7 7',
    lock: 'M5 11h14v10H5zM8 11V7a4 4 0 1 1 8 0v4',
    sprout: 'M12 22V12m0 4c-5 0-8-3-8-8 5 0 8 3 8 8Zm0-3c0-5 3-8 8-8 0 5-3 8-8 8Z',
    cloud: 'M7 18a5 5 0 0 1-.5-10A6 6 0 0 1 18 9a4.5 4.5 0 1 1 0 9H7Z',
    settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v3m0 14v3m10-10h-3M5 12H2m17.1-7.1-2.1 2.1M7 17l-2.1 2.1m14.2 0L17 17M7 7 4.9 4.9',
    logout: 'M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7',
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name] ?? paths.leaf} /></svg>
}

function App() {
  const [page, setPage] = useState<Page>('home')
  const [user, setUser] = useState<SessionUser | null>(null)
  const [saves, setSaves] = useState<WorldSave[]>([])
  const [notice, setNotice] = useState<Notice>(null)
  const [apiState, setApiState] = useState<'checking' | 'online' | 'offline'>('checking')
  const [busy, setBusy] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    api.health().then(() => setApiState('online')).catch(() => setApiState('offline'))
    api.me().then((result) => setUser(result)).catch(() => undefined)
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 5500)
    return () => window.clearTimeout(timer)
  }, [notice])

  const navigate = (next: Page) => {
    setPage(next)
    setMobileOpen(false)
    setNotice(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    if (next === 'worlds' && user) loadSaves()
  }

  const loadSaves = async () => {
    try { setSaves(await api.saves()) }
    catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Impossible de charger les mondes.' }) }
  }

  const handleLogin = async (email: string, password: string) => {
    setBusy(true)
    try {
      const result = await api.login({ email, password })
      setUser(result.user)
      setNotice({ kind: 'success', text: 'Bienvenue dans GardenFervor.' })
      setPage('dashboard')
    } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Connexion impossible.' }) }
    finally { setBusy(false) }
  }

  const handleRegister = async (displayName: string, email: string, password: string) => {
    setBusy(true)
    try {
      const result = await api.register({ displayName, email, password })
      setUser(result.user)
      setNotice({ kind: 'success', text: 'Ton compte GardenFervor est créé.' })
      setPage('dashboard')
    } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Inscription impossible.' }) }
    finally { setBusy(false) }
  }

  const handleLogout = async () => {
    try { await api.logout() } catch { /* La session locale est tout de même réinitialisée. */ }
    setUser(null); setSaves([]); navigate('home')
    setNotice({ kind: 'info', text: 'Tu es déconnecté.' })
  }

  const content = useMemo(() => {
    if (page === 'login') return <AuthPage mode="login" busy={busy} onLoginSubmit={handleLogin} onRegisterSwitch={() => navigate('register')} />
    if (page === 'register') return <AuthPage mode="register" busy={busy} onRegisterSubmit={handleRegister} onLoginSwitch={() => navigate('login')} />
    if (page === 'dashboard') return user ? <Dashboard user={user} saves={saves} onWorlds={() => navigate('worlds')} onSettings={() => navigate('settings')} onAdmin={() => navigate('admin')} onRefresh={loadSaves} /> : <AuthRequired onLogin={() => navigate('login')} onRegister={() => navigate('register')} />
    if (page === 'worlds') return user ? <WorldsPage saves={saves} onRefresh={loadSaves} /> : <AuthRequired onLogin={() => navigate('login')} onRegister={() => navigate('register')} />
    if (page === 'settings') return user ? <SettingsPage user={user} /> : <AuthRequired onLogin={() => navigate('login')} onRegister={() => navigate('register')} />
    if (page === 'admin') return user?.role === 'admin' ? <AdminPage /> : <AuthRequired onLogin={() => navigate('login')} onRegister={() => navigate('register')} />
    return <HomePage onRegister={() => navigate('register')} onLogin={() => navigate(user ? 'dashboard' : 'login')} />
  }, [page, user, saves, busy])

  return <div className="site-shell">
    <header className="topbar">
      <button className="brand" onClick={() => navigate('home')} aria-label="GardenFervor, accueil">
        <span className="brand-mark"><Icon name="leaf" /></span><span className="brand-copy"><strong>GardenFervor</strong><small>UN MONDE À FAIRE GRANDIR</small></span>
      </button>
      <button className="mobile-toggle" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Ouvrir le menu">{mobileOpen ? '×' : '☰'}</button>
      <nav className={mobileOpen ? 'main-nav open' : 'main-nav'}>
        {navItems.map(item => <button key={item.id} className={page === item.id ? 'nav-link active' : 'nav-link'} onClick={() => navigate(item.id)}>{item.label}</button>)}
        {user && <button className={page === 'dashboard' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('dashboard')}>Mon espace</button>}
      </nav>
      <div className="top-actions">
        {user ? <><button className="avatar-button" onClick={() => navigate('settings')}><span className="avatar">{user.displayName.slice(0, 1).toUpperCase()}</span><span>{user.displayName}</span></button><button className="icon-button" onClick={handleLogout} title="Déconnexion"><Icon name="logout" /></button></> : <><button className="login-link" onClick={() => navigate('login')}>Connexion</button><button className="button button-small" onClick={() => navigate('register')}>Rejoindre <Icon name="arrow" /></button></>}
      </div>
    </header>
    <main>{content}</main>
    <footer className="footer"><div className="footer-brand"><span className="brand-mark small"><Icon name="leaf" /></span><div><strong>GardenFervor</strong><small>La nature suit son propre rythme.</small></div></div><div className="footer-meta"><span>Un univers vivant, façonné par vous.</span><span className="powered">Propulsé par <b>GamePlatform</b></span><span className="api-status"><i className={`status-dot ${apiState}`} />{apiState === 'online' ? 'Services en ligne' : apiState === 'offline' ? 'Serveur indisponible' : 'Connexion…'}</span></div></footer>
    {notice && <div className={`notice ${notice.kind}`} role="status">{notice.text}<button onClick={() => setNotice(null)} aria-label="Fermer">×</button></div>}
  </div>
}

function HomePage({ onRegister, onLogin }: { onRegister: () => void; onLogin: () => void }) {
  return <>
    <section className="hero">
      <div className="hero-image" />
      <div className="hero-shade" />
      <div className="hero-content"><div className="eyebrow"><span /> SIMULATION NATURELLE & MONDE VIVANT</div><h1>La nature ne se<br /><em>commande pas.</em><br />Elle se cultive.</h1><p>Imagine un lieu, donne-lui le temps de vivre. Observe les saisons, accueille la faune et façonne un écosystème qui évolue avec tes choix.</p><div className="hero-buttons"><button className="button" onClick={onRegister}>Créer mon espace <Icon name="arrow" /></button><button className="button button-ghost" onClick={onLogin}>J'ai déjà un compte</button></div><div className="hero-note"><span className="note-line" /> Un monde persistant. Une histoire qui t'appartient.</div></div>
      <div className="hero-index"><span>01</span><i /> <span>03</span></div>
    </section>
    <section className="intro section-wrap"><div className="section-kicker">L'ESPRIT GARDENFERVOR</div><div className="intro-grid"><h2>Un monde vivant,<br /><em>pas un décor.</em></h2><div className="intro-copy"><p>GardenFervor est une expérience de simulation où chaque détail participe à un équilibre. Les paysages se transforment, les espèces trouvent leur place et tes décisions dessinent l'avenir de ton environnement.</p><button className="text-link" onClick={onRegister}>Entrer dans l'univers <Icon name="arrow" /></button></div></div></section>
    <section className="feature-section"><div className="section-wrap"><div className="section-heading"><div><div className="section-kicker">PRENDRE LE TEMPS</div><h2>Un écosystème à<br /><em>faire grandir.</em></h2></div><p>Chaque monde est une toile vivante. À toi de trouver le juste équilibre entre observation, aménagement et préservation.</p></div><div className="feature-grid"><Feature number="01" title="Observer" text="Découvre les comportements de la faune et les liens subtils entre les espèces." icon="compass" /><Feature number="02" title="Façonner" text="Aménage ton environnement sans perdre de vue les équilibres naturels." icon="sprout" /><Feature number="03" title="Préserver" text="Retrouve tes mondes et poursuis leur évolution au fil de tes sessions." icon="cloud" /></div></div></section>
    <section className="cta-band"><div className="cta-orb" /><div className="section-kicker">TON HISTOIRE COMMENCE ICI</div><h2>Prends racine dans<br /><em>ton propre monde.</em></h2><p>Crée ton espace joueur et prépare-toi à faire grandir quelque chose d'unique.</p><button className="button" onClick={onRegister}>Rejoindre GardenFervor <Icon name="arrow" /></button></section>
  </>
}

function Feature({ number, title, text, icon }: { number: string; title: string; text: string; icon: string }) {
  return <article className="feature-card"><div className="feature-top"><span>{number}</span><div className="feature-icon"><Icon name={icon} /></div></div><h3>{title}</h3><p>{text}</p><div className="feature-rule" /></article>
}

function AuthPage({ mode, busy, onLoginSubmit, onRegisterSubmit, onRegisterSwitch, onLoginSwitch }: { mode: 'login' | 'register'; busy: boolean; onLoginSubmit?: (email: string, password: string) => void; onRegisterSubmit?: (name: string, email: string, password: string) => void; onRegisterSwitch?: () => void; onLoginSwitch?: () => void }) {
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [localError, setLocalError] = useState('')
  const submit = (event: React.FormEvent) => {
    event.preventDefault(); setLocalError('')
    if (mode === 'register') {
      if (name.trim().length < 2) return setLocalError('Le nom affiché doit contenir au moins 2 caractères.')
      if (password.length < 10) return setLocalError('Choisis un mot de passe de 10 caractères minimum.')
      if (password !== confirm) return setLocalError('Les deux mots de passe ne correspondent pas.')
      onRegisterSubmit?.(name.trim(), email.trim(), password)
    } else onLoginSubmit?.(email.trim(), password)
  }
  return <section className="auth-layout"><div className="auth-art"><div className="auth-art-image"/><div className="auth-art-overlay"/><div className="auth-art-copy"><span className="section-kicker">GARDENFERVOR</span><h2>Le vivant trouve<br />toujours son chemin.</h2><p>Un monde à observer. Un équilibre à découvrir.</p></div></div><div className="auth-panel"><div className="auth-inner"><div className="section-kicker">{mode === 'login' ? 'HEUREUX DE TE RETROUVER' : 'BIENVENUE DANS L’AVENTURE'}</div><h1>{mode === 'login' ? 'Reprendre le fil.' : 'Créer ton espace.'}</h1><p className="auth-lead">{mode === 'login' ? 'Connecte-toi pour retrouver tes mondes.' : 'Quelques instants suffisent pour commencer.'}</p><form onSubmit={submit} className="auth-form">{mode === 'register' && <label>Nom affiché<input autoComplete="nickname" value={name} onChange={e => setName(e.target.value)} placeholder="Comment t'appelles-tu ?" required minLength={2}/></label>}<label>Adresse e-mail<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="toi@exemple.fr" required /></label><label>Mot de passe<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'register' ? '10 caractères minimum' : 'Ton mot de passe'} required minLength={mode === 'register' ? 10 : 1}/></label>{mode === 'register' && <label>Confirmer le mot de passe<input type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Répète ton mot de passe" required /></label>}{localError && <p className="form-error">{localError}</p>}<button className="button button-full" disabled={busy}>{busy ? 'Un instant…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'} <Icon name="arrow" /></button></form><div className="auth-switch">{mode === 'login' ? <>Pas encore de compte ? <button onClick={onRegisterSwitch}>Créer un espace</button></> : <>Déjà parmi nous ? <button onClick={onLoginSwitch}>Se connecter</button></>}</div><div className="auth-security"><Icon name="lock"/> Tes échanges avec le portail sont transmis de façon sécurisée lorsque le site est servi en HTTPS.</div></div></div></section>
}

function Dashboard({ user, saves, onWorlds, onSettings, onAdmin, onRefresh }: { user: SessionUser; saves: WorldSave[]; onWorlds: () => void; onSettings: () => void; onAdmin: () => void; onRefresh: () => void }) {
  useEffect(() => { onRefresh() }, [])
  return <section className="account-page section-wrap"><div className="account-welcome"><div><div className="section-kicker">TON ESPACE PERSONNEL</div><h1>Content de te revoir,<br /><em>{user.displayName}.</em></h1><p>Ton univers t'attend là où tu l'as laissé.</p></div><div className="account-avatar">{user.displayName.slice(0, 1).toUpperCase()}</div></div><div className="account-stats"><div><span>Mondes sauvegardés</span><strong>{saves.length}</strong></div><div><span>Statut du compte</span><strong className="stat-small">Actif</strong></div><div><span>Type de compte</span><strong className="stat-small">{user.role === 'admin' ? 'Administrateur' : 'Joueur'}</strong></div></div><div className="account-grid"><button className="account-tile" onClick={onWorlds}><span className="tile-icon"><Icon name="sprout"/></span><strong>Mes mondes</strong><span>Retrouver tes sauvegardes et ta progression.</span><b>Ouvrir <Icon name="arrow"/></b></button><button className="account-tile" onClick={onSettings}><span className="tile-icon"><Icon name="settings"/></span><strong>Mon compte</strong><span>Consulter les informations de ton profil.</span><b>Paramètres <Icon name="arrow"/></b></button>{user.role === 'admin' && <button className="account-tile" onClick={onAdmin}><span className="tile-icon"><Icon name="user"/></span><strong>Administration</strong><span>Accéder aux outils de gestion.</span><b>Ouvrir <Icon name="arrow"/></b></button>}</div><div className="account-note"><Icon name="cloud"/><div><strong>Ta progression est pensée pour te suivre.</strong><p>Les sauvegardes seront synchronisées avec le serveur GamePlatform lorsque l'API de sauvegarde sera activée.</p></div></div></section>
}

function WorldsPage({ saves, onRefresh }: { saves: WorldSave[]; onRefresh: () => void }) {
  useEffect(() => { onRefresh() }, [])
  return <section className="account-page section-wrap"><div className="section-kicker">BIBLIOTHÈQUE PERSONNELLE</div><div className="page-title-row"><div><h1>Mes <em>mondes.</em></h1><p>Retrouve les environnements que tu as commencé à façonner.</p></div><button className="button button-outline" onClick={onRefresh}>Actualiser</button></div>{saves.length ? <div className="world-grid">{saves.map(save => <article className="world-card" key={save.worldId}><div className="world-art"><Icon name="sprout"/><span>MONDE SAUVEGARDÉ</span></div><div className="world-info"><h3>{save.name || `Monde ${save.worldId.slice(0, 8)}`}</h3><p>Version de sauvegarde {save.saveVersion}</p><small>Dernière activité : {new Date(save.updatedAt).toLocaleString('fr-FR')}</small></div></article>)}</div> : <div className="empty-state"><span className="empty-icon"><Icon name="sprout"/></span><h2>Le premier monde reste à créer.</h2><p>Aucune sauvegarde n'est encore associée à ton compte. Lorsque le jeu sera connecté à GamePlatform, tes mondes apparaîtront ici.</p></div>}</section>
}

function SettingsPage({ user }: { user: SessionUser }) {
  return <section className="account-page section-wrap"><div className="section-kicker">INFORMATIONS PERSONNELLES</div><h1>Mon <em>compte.</em></h1><div className="settings-card"><div className="settings-row"><span>Nom affiché</span><strong>{user.displayName}</strong></div><div className="settings-row"><span>Adresse e-mail</span><strong>{user.email}</strong></div><div className="settings-row"><span>Identifiant</span><strong className="id-value">{user.id}</strong></div><div className="settings-row"><span>Rôle</span><strong>{user.role === 'admin' ? 'Administrateur' : 'Joueur'}</strong></div></div><p className="settings-hint">La modification du profil, le changement de mot de passe et la suppression du compte nécessitent des endpoints dédiés qui ne sont pas encore présents dans l'API actuelle.</p></section>
}

function AdminPage() {
  const [users, setUsers] = useState<SessionUser[]>([]); const [error, setError] = useState('')
  useEffect(() => { api.adminUsers().then(setUsers).catch(e => setError(e instanceof Error ? e.message : 'Accès indisponible.')) }, [])
  return <section className="account-page section-wrap"><div className="section-kicker">GAMEPLATFORM / ADMINISTRATION</div><h1>Gestion des <em>joueurs.</em></h1>{error ? <div className="empty-state"><h2>Service indisponible</h2><p>{error}</p></div> : <div className="settings-card"><div className="settings-row"><span>Comptes retournés par l'API</span><strong>{users.length}</strong></div>{users.map(u => <div className="settings-row" key={u.id}><span>{u.displayName}</span><strong>{u.email} · {u.role}</strong></div>)}</div>}</section>
}

function AuthRequired({ onLogin, onRegister }: { onLogin: () => void; onRegister: () => void }) {
  return <section className="empty-state auth-required"><span className="empty-icon"><Icon name="lock"/></span><h2>Cet espace est personnel.</h2><p>Connecte-toi pour retrouver tes mondes et les informations de ton compte.</p><div className="hero-buttons"><button className="button" onClick={onLogin}>Se connecter</button><button className="button button-ghost-dark" onClick={onRegister}>Créer un compte</button></div></section>
}

export default App

