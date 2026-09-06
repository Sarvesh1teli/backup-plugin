import { useState } from 'react'
import toast from 'react-hot-toast'
import styles from './RenewalPage.module.css'

export default function RenewalPage({ subscription, onRenewed }) {
  const [showAdmin, setShowAdmin] = useState(false)
  const [adminUsername, setAdminUsername] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [isSuperAdmin, setIsSuperAdmin] = useState(false)

  // Extension controls
  const [newDate, setNewDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 30)
    return d.toISOString().split('T')[0]
  })
  const [extending, setExtending] = useState(false)
  const [authError, setAuthError] = useState('')

  const expiryFormatted = subscription?.endDate
    ? new Date(subscription.endDate).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'Unknown'

  const handleAdminAuth = async (e) => {
    e.preventDefault()
    setAuthError('')

    const res = await window.electronAPI.verifySuperAdmin(adminUsername.trim(), adminPassword)
    if (res.success) {
      setIsSuperAdmin(true)
      toast.success('Super Admin verified')
    } else {
      setAuthError(res.error || 'Invalid credentials')
    }
  }

  const handleExtendDays = (days) => {
    const d = new Date()
    d.setDate(d.getDate() + days)
    setNewDate(d.toISOString().split('T')[0])
  }

  const handleSaveExtension = async (e) => {
    e.preventDefault()
    setExtending(true)
    try {
      const res = await window.electronAPI.updateSubscription({
        newEndDate: new Date(newDate + 'T23:59:59').toISOString(),
        password: adminPassword,
      })

      if (res.success) {
        toast.success('Subscription extended successfully!')
        if (onRenewed) onRenewed(res.subscription)
      } else {
        toast.error(res.error || 'Failed to update subscription')
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setExtending(false)
    }
  }

  return (
    <div className={styles.root}>
      <div className={styles.blob1} />
      <div className={styles.blob2} />

      <div className={styles.card}>
        <div className={styles.iconWrap}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
            <line x1="12" y1="8" x2="12" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <line x1="12" y1="16" x2="12.01" y2="16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        <h1 className={styles.title}>Subscription Expired</h1>
        <p className={styles.subtitle}>
          Your license for Teli Software Plugin has expired. Please renew your subscription to continue backing up to Google Drive.
        </p>

        <div className={styles.expiryBadge}>
          <span className={styles.expiryLabel}>License Status</span>
          <span className={styles.expiryValue}>
            Expired on {expiryFormatted}
            {subscription?.expiredDaysAgo > 0 ? ` (${subscription.expiredDaysAgo} days ago)` : ''}
          </span>
        </div>

        <div className={styles.contactBox}>
          <h4 className={styles.contactTitle}>How to Renew</h4>
          <p className={styles.contactText}>
            Contact Teli Software support or your account representative with your software ID to obtain a license renewal.
          </p>
        </div>

        {!showAdmin ? (
          <button
            type="button"
            className={styles.adminToggleBtn}
            onClick={() => setShowAdmin(true)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            Super Admin Renewal Access
          </button>
        ) : (
          <div className={styles.adminForm}>
            <div className={styles.adminFormTitle}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="11" width="18" height="11" rx="2" stroke="#4F46E5" strokeWidth="2" />
                <path d="M7 11V7a5 5 0 0110 0v4" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Super Admin License Renewal
            </div>

            {!isSuperAdmin ? (
              <form onSubmit={handleAdminAuth}>
                {authError && <div className={styles.errorMsg}>{authError}</div>}
                <div className={styles.field}>
                  <label className={styles.label}>Super Admin Username</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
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
                <button type="submit" className={styles.submitBtn}>
                  Authenticate
                </button>
              </form>
            ) : (
              <form onSubmit={handleSaveExtension}>
                <div className={styles.field}>
                  <label className={styles.label}>Quick Add Period</label>
                  <div className={styles.quickDates}>
                    <button type="button" className={styles.quickBtn} onClick={() => handleExtendDays(30)}>+30 Days</button>
                    <button type="button" className={styles.quickBtn} onClick={() => handleExtendDays(90)}>+90 Days</button>
                    <button type="button" className={styles.quickBtn} onClick={() => handleExtendDays(365)}>+1 Year</button>
                  </div>
                </div>

                <div className={styles.field}>
                  <label className={styles.label}>New Expiration Date</label>
                  <input
                    type="date"
                    className={styles.input}
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    required
                  />
                </div>

                <button type="submit" className={styles.submitBtn} disabled={extending}>
                  {extending ? 'Updating License…' : 'Extend & Activate Subscription'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
