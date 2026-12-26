import { NavLink, Outlet, Link } from 'react-router-dom'
import styles from './layout.module.css'

const links = [
  ['/', '⌂', 'ホーム'],
  ['/companies', '▤', '企業一覧'],
  ['/rooms', '♡', 'おへや'],
  ['/calendar', '▦', 'カレンダー'],
  ['/tasks', '✓', 'ToDo'],
]

export function Layout() {
  return (
    <div className={styles.shell}>
      <header className={styles.top}>
        <Link to="/" className={styles.brand}>▣ DevPath</Link>
        <Link to="/settings" aria-label="設定" className={styles.gear}>⚙</Link>
      </header>
      <main className={styles.main}><Outlet /></main>
      <nav className={styles.nav} aria-label="メインナビゲーション">
        {links.map(([to, icon, label]) => (
          <NavLink key={to} to={to} end={to === '/'}
            className={({ isActive }) => isActive ? styles.active : undefined}>
            <span aria-hidden="true">{icon}</span>{label}
          </NavLink>
        ))}
        <NavLink to="/settings" className={({ isActive }) => styles.desktopSettings + (isActive ? ' ' + styles.active : '')}>
          <span aria-hidden="true">⚙</span>設定
        </NavLink>
      </nav>
    </div>
  )
}
