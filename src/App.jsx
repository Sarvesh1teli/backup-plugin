import { useState } from 'react'
import AutoBackupTab from './components/AutoBackupTab/AutoBackupTab'
import ManualBackupTab from './components/ManualBackupTab/ManualBackupTab'
import LoginPage from './components/LoginPage/LoginPage'
import styles from './App.module.css'

const TABS = [
  { id: 'automatic', label: 'Automatic Backup' },
  { id: 'manual',    label: 'Manual Backup' },
]

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [activeTab, setActiveTab] = useState('automatic')

  // ── Show login gate first ──────────────────────────────────────────────────
  if (!isLoggedIn) {
    return <LoginPage onLogin={() => setIsLoggedIn(true)} />
  }

  return (
    <div className={styles.root}>
      {/* ── App Header ── */}
      <header className={styles.header}>
        <div className={styles.brand}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className={styles.logo}>
            <rect width="24" height="24" rx="6" fill="#4F46E5" />
            <path d="M12 6v6l4 2" stroke="white" strokeWidth="2" strokeLinecap="round" />
            <path d="M7 17c0-2.76 2.24-5 5-5s5 2.24 5 5" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
          </svg>
          <span className={styles.brandName}>Teli Software Plugin</span>
        </div>
        <div className={styles.headerRight}>
          <span className={styles.version}>v1.0.0</span>
          <button
            className={styles.logoutBtn}
            onClick={() => setIsLoggedIn(false)}
            title="Sign out"
            id="logout-btn"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <polyline points="16 17 21 12 16 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <line x1="21" y1="12" x2="9" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            Sign Out
          </button>
        </div>
      </header>

      {/* ── Tab Navigation ── */}
      <nav className={styles.tabNav}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            className={`${styles.tab} ${activeTab === tab.id ? styles.tabActive : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* ── Tab Content ── */}
      <main className={styles.content}>
        {activeTab === 'automatic' && <AutoBackupTab />}
        {activeTab === 'manual'    && <ManualBackupTab />}
      </main>
    </div>
  )
}

