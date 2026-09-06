import { useState, useEffect } from 'react'
import AutoBackupTab    from './components/AutoBackupTab/AutoBackupTab'
import ManualBackupTab  from './components/ManualBackupTab/ManualBackupTab'
import AdminSettingsTab from './components/AdminSettingsTab/AdminSettingsTab'
import RenewalTab       from './components/RenewalTab/RenewalTab'
import LoginPage        from './components/LoginPage/LoginPage'
import RenewalPage      from './components/RenewalPage/RenewalPage'
import styles           from './App.module.css'

const TABS = [
  { id: 'automatic', label: 'Automatic Backup' },
  { id: 'manual',    label: 'Manual Backup'    },
  { id: 'settings',  label: '⚙ Settings'      },
  { id: 'renewal',   label: '🔄 Renewal'       },
]

export default function App() {
  const [subscription, setSubscription] = useState(null)
  const [loadingSub,   setLoadingSub]   = useState(true)
  const [isLoggedIn,   setIsLoggedIn]   = useState(false)
  const [userRole,     setUserRole]     = useState('admin') // 'admin' | 'superadmin'
  const [activeTab,    setActiveTab]    = useState('automatic')

  const fetchSubscription = async () => {
    try {
      const sub = await window.electronAPI.getSubscription()
      setSubscription(sub)
    } catch (err) {
      console.error('Failed to get subscription:', err)
    } finally {
      setLoadingSub(false)
    }
  }

  useEffect(() => {
    fetchSubscription()
  }, [])

  if (loadingSub) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8FAFC' }}>
        <span className="spinner spinner-dark" />
      </div>
    )
  }

  // If subscription is expired AND user is not logged in:
  if (subscription && !subscription.isActive && !isLoggedIn) {
    return (
      <RenewalPage
        subscription={subscription}
        onRenewed={(newSub) => {
          setSubscription(newSub)
        }}
      />
    )
  }

  // Not logged in:
  if (!isLoggedIn) {
    return (
      <LoginPage
        onLogin={(role) => {
          setIsLoggedIn(true)
          setUserRole(role || 'admin')
        }}
      />
    )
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
          {subscription && (
            <button
              onClick={() => setActiveTab('renewal')}
              style={{
                fontSize: 12,
                fontWeight: 600,
                padding: '3px 10px',
                borderRadius: 12,
                background: subscription.daysLeft <= 5 ? '#FEF2F2' : '#EFF6FF',
                color: subscription.daysLeft <= 5 ? '#DC2626' : '#2563EB',
                border: `1px solid ${subscription.daysLeft <= 5 ? '#FECACA' : '#BFDBFE'}`,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
              title="Click to view license & renewal"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {subscription.isTrial ? 'Trial: ' : 'License: '}
              {subscription.daysLeft} {subscription.daysLeft === 1 ? 'day' : 'days'} left
            </button>
          )}

          {userRole === 'superadmin' && (
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                padding: '3px 7px',
                borderRadius: 4,
                background: '#4F46E5',
                color: 'white',
              }}
            >
              Super Admin
            </span>
          )}

          <span className={styles.version}>v1.0.0</span>
          <button
            className={styles.logoutBtn}
            onClick={() => {
              setIsLoggedIn(false)
              setUserRole('admin')
            }}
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
        {activeTab === 'settings'  && (
          <AdminSettingsTab
            userRole={userRole}
            subscription={subscription}
            onSubscriptionUpdated={(updated) => setSubscription(updated)}
          />
        )}
        {activeTab === 'renewal'   && (
          <RenewalTab
            subscription={subscription}
            userRole={userRole}
            onSubscriptionUpdated={(updated) => setSubscription(updated)}
          />
        )}
      </main>
    </div>
  )
}
