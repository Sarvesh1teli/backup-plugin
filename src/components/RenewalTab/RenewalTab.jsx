import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import styles from './RenewalTab.module.css'

export default function RenewalTab({ subscription, onSubscriptionUpdated, userRole = 'admin' }) {
  const [isSuperAdmin, setIsSuperAdmin] = useState(userRole === 'superadmin')
  const [adminUser, setAdminUser] = useState('master')
  const [adminPassword, setAdminPassword] = useState(userRole === 'superadmin' ? 'Srusha@05' : '')
  const [authError, setAuthError] = useState('')
  const [verifying, setVerifying] = useState(false)

  // Subscription editor state
  const [newEndDate, setNewEndDate] = useState(() => {
    if (subscription?.endDate) {
      return new Date(subscription.endDate).toISOString().split('T')[0]
    }
    const d = new Date()
    d.setDate(d.getDate() + 30)
    return d.toISOString().split('T')[0]
  })
  const [updating, setUpdating] = useState(false)

  useEffect(() => {
    if (userRole === 'superadmin') {
      setIsSuperAdmin(true)
      setAdminPassword('Srusha@05')
    }
  }, [userRole])

  useEffect(() => {
    if (subscription?.endDate) {
      setNewEndDate(new Date(subscription.endDate).toISOString().split('T')[0])
    }
  }, [subscription])

  const handleVerifySuperAdmin = async (e) => {
    e.preventDefault()
    setAuthError('')
    setVerifying(true)

    try {
      const res = await window.electronAPI.verifySuperAdmin(adminUser.trim(), adminPassword)
      if (res.success) {
        setIsSuperAdmin(true)
        toast.success('Super Admin authenticated successfully!')
      } else {
        setAuthError(res.error || 'Invalid Super Admin credentials.')
      }
    } catch (err) {
      setAuthError(err.message)
    } finally {
      setVerifying(false)
    }
  }

  const handleQuickAddDays = (days) => {
    // If subscription is still active, extend from current end date; otherwise extend from today
    let base = new Date()
    if (subscription?.endDate && new Date(subscription.endDate) > base) {
      base = new Date(subscription.endDate)
    }
    base.setDate(base.getDate() + days)
    setNewEndDate(base.toISOString().split('T')[0])
    toast.success(`Set expiry to ${base.toLocaleDateString()}`)
  }

  const handleSaveSubscription = async (e) => {
    e.preventDefault()
    setUpdating(true)

    try {
      const targetIso = new Date(newEndDate + 'T23:59:59').toISOString()
      const res = await window.electronAPI.updateSubscription({
        newEndDate: targetIso,
        password: adminPassword,
      })

      if (res.success) {
        toast.success('Subscription updated & renewed successfully!')
        if (onSubscriptionUpdated) {
          onSubscriptionUpdated(res.subscription)
        }
      } else {
        toast.error(res.error || 'Failed to update subscription.')
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setUpdating(false)
    }
  }

  const formattedStart = subscription?.startDate
    ? new Date(subscription.startDate).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'N/A'

  const formattedEnd = subscription?.endDate
    ? new Date(subscription.endDate).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'N/A'

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.pageHeader}>
        <div className={styles.pageTitle}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Subscription &amp; License Renewal</span>
        </div>
        <p className={styles.pageSubtitle}>
          View your current license status or renew and extend your subscription license.
        </p>
      </div>

      {/* Stats Card */}
      <div className="card">
        <div className={styles.cardHeader}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="4" width="18" height="18" rx="2" stroke="#4F46E5" strokeWidth="2" />
            <line x1="16" y1="2" x2="16" y2="6" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
            <line x1="8" y1="2" x2="8" y2="6" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
            <line x1="3" y1="10" x2="21" y2="10" stroke="#4F46E5" strokeWidth="2" />
          </svg>
          Current License Overview
        </div>

        <div className={styles.statsGrid}>
          <div className={styles.statItem}>
            <span className={styles.statLabel}>License Status</span>
            <span className={`${styles.statValue} ${subscription?.isActive ? styles.statValueActive : styles.statValueExpired}`}>
              {subscription?.isActive ? 'Active ✓' : 'Expired ✗'}
            </span>
          </div>

          <div className={styles.statItem}>
            <span className={styles.statLabel}>License Plan</span>
            <span className={styles.statValue}>
              {subscription?.isTrial ? '30-Day Trial' : 'Commercial License'}
            </span>
          </div>

          <div className={styles.statItem}>
            <span className={styles.statLabel}>Days Remaining</span>
            <span className={styles.statValue}>
              {subscription?.daysLeft} {subscription?.daysLeft === 1 ? 'day' : 'days'}
            </span>
          </div>

          <div className={styles.statItem}>
            <span className={styles.statLabel}>Activation Date</span>
            <span className={styles.statValue}>
              {formattedStart}
            </span>
          </div>

          <div className={styles.statItem}>
            <span className={styles.statLabel}>Expiration Date</span>
            <span className={styles.statValue}>
              {formattedEnd}
            </span>
          </div>
        </div>
      </div>

      {/* Super Admin Management Card */}
      <div className="card">
        <div className={styles.cardHeader}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
          </svg>
          Super Admin License Management
        </div>

        {!isSuperAdmin ? (
          <div className={styles.authBox}>
            <div className={styles.authIcon}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="11" width="18" height="11" rx="2" stroke="currentColor" strokeWidth="2" />
                <path d="M7 11V7a5 5 0 0110 0v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <h3 className={styles.authTitle}>Super Admin Authorization Required</h3>
            <p className={styles.authDesc}>
              Enter the super admin credentials to modify, renew, or extend the subscription license.
            </p>

            {authError && <div className={styles.errorBox}>{authError}</div>}

            <form onSubmit={handleVerifySuperAdmin} className={styles.authForm}>
              <div className={styles.field}>
                <label className={styles.label}>Super Admin Username</label>
                <input
                  type="text"
                  className={styles.input}
                  value={adminUser}
                  onChange={(e) => setAdminUser(e.target.value)}
                  placeholder="Enter super admin username"
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Super Admin Password</label>
                <input
                  type="password"
                  className={styles.input}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter super admin password"
                  required
                />
              </div>

              <button type="submit" className="btn-primary" disabled={verifying} style={{ width: '100%', marginTop: 6 }}>
                {verifying ? <span className="spinner" /> : null}
                {verifying ? 'Verifying…' : 'Authenticate Super Admin'}
              </button>
            </form>
          </div>
        ) : (
          <div>
            <div className={styles.unlockedBadge}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <polyline points="20 6 9 17 4 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Super Admin Access Verified &amp; Unlocked
            </div>

            <form onSubmit={handleSaveSubscription}>
              <div className={styles.quickGroup}>
                <span className={styles.quickLabel}>Quick Add Duration:</span>
                <div className={styles.quickBtns}>
                  <button type="button" className={styles.quickBtn} onClick={() => handleQuickAddDays(30)}>
                    +30 Days (1 Month)
                  </button>
                  <button type="button" className={styles.quickBtn} onClick={() => handleQuickAddDays(90)}>
                    +90 Days (3 Months)
                  </button>
                  <button type="button" className={styles.quickBtn} onClick={() => handleQuickAddDays(180)}>
                    +180 Days (6 Months)
                  </button>
                  <button type="button" className={styles.quickBtn} onClick={() => handleQuickAddDays(365)}>
                    +365 Days (1 Year)
                  </button>
                  <button type="button" className={styles.quickBtn} onClick={() => handleQuickAddDays(730)}>
                    +2 Years
                  </button>
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label className={styles.label}>New License Expiration Date</label>
                  <input
                    type="date"
                    className={styles.input}
                    value={newEndDate}
                    onChange={(e) => setNewEndDate(e.target.value)}
                    required
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label}>Super Admin Password (Required to Apply)</label>
                  <input
                    type="password"
                    className={styles.input}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter password"
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <button type="submit" className="btn-primary" disabled={updating}>
                  {updating ? <span className="spinner" /> : null}
                  {updating ? 'Saving & Applying Renewal…' : 'Save & Apply Subscription Renewal'}
                </button>

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    if (userRole !== 'superadmin') {
                      setIsSuperAdmin(false)
                      setAdminPassword('')
                    }
                  }}
                >
                  Lock Management
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Support Info Card */}
      <div className={styles.infoCard}>
        <h4 className={styles.infoTitle}>Need to Renew or Buy License?</h4>
        <p className={styles.infoText}>
          Contact Teli Software support team to renew your license key or upgrade to an annual enterprise plan.
        </p>
      </div>
    </div>
  )
}
