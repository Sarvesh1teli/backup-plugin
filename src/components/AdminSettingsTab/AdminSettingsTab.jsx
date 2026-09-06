import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import styles from './AdminSettingsTab.module.css'

export default function AdminSettingsTab({ userRole = 'admin', subscription, onSubscriptionUpdated }) {
  const [config,        setConfig]        = useState(null)
  const [loading,       setLoading]       = useState(true)
  const [saving,        setSaving]        = useState(false)
  const [testing,       setTesting]       = useState(false)
  const [testResult,    setTestResult]    = useState(null)

  // Form fields
  const [clientId,      setClientId]      = useState('')
  const [clientSecret,  setClientSecret]  = useState('')
  const [redirectUri,   setRedirectUri]   = useState('http://localhost:58080/callback')
  const [showSecret,    setShowSecret]    = useState(false)

  // Subscription management state
  const [newSubDate,    setNewSubDate]    = useState(() => {
    if (subscription?.endDate) {
      return new Date(subscription.endDate).toISOString().split('T')[0]
    }
    const d = new Date()
    d.setDate(d.getDate() + 30)
    return d.toISOString().split('T')[0]
  })
  const [superAdminPass, setSuperAdminPass] = useState(userRole === 'superadmin' ? 'Srusha@05' : '')
  const [updatingSub,   setUpdatingSub]   = useState(false)

  useEffect(() => { fetchConfig() }, [])

  async function fetchConfig() {
    setLoading(true)
    try {
      const cfg = await window.electronAPI.adminGetOAuth()
      setConfig(cfg)
      setClientId(cfg.clientId || '')
      setRedirectUri(cfg.redirectUri || 'http://localhost:58080/callback')
      // Never pre-fill client secret — admin must re-enter if they want to change it
    } finally {
      setLoading(false)
    }
  }

  async function handleSave(e) {
    e.preventDefault()
    if (!clientId.trim()) {
      toast.error('Client ID is required')
      return
    }
    setSaving(true)
    setTestResult(null)
    try {
      const res = await window.electronAPI.adminSaveOAuth({
        clientId:     clientId.trim(),
        clientSecret: clientSecret.trim() || undefined,
        redirectUri:  redirectUri.trim(),
      })
      if (res.success) {
        toast.success('Google Drive configuration saved!')
        setConfig(res.config)
        setClientSecret('') // Clear secret field after save
      } else {
        toast.error(res.error || 'Save failed')
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleTest() {
    setTesting(true)
    setTestResult(null)
    try {
      const res = await window.electronAPI.adminTestOAuth()
      setTestResult(res)
      if (res.success) toast.success('Configuration is valid ✓')
      else             toast.error(res.error || 'Test failed')
    } catch (err) {
      setTestResult({ success: false, error: err.message })
      toast.error(err.message)
    } finally {
      setTesting(false)
    }
  }

  async function handleClear() {
    if (!window.confirm('Reset to Teli default credentials? Admin-saved credentials will be removed.')) return
    const res = await window.electronAPI.adminClearOAuth()
    if (res.success !== false) {
      toast.success('Reset to Teli defaults')
      await fetchConfig()
      setClientId(''); setClientSecret('')
      setTestResult(null)
    }
  }

  const handleQuickAddDays = (days) => {
    const base = new Date()
    base.setDate(base.getDate() + days)
    setNewSubDate(base.toISOString().split('T')[0])
  }

  const handleUpdateSubscription = async (e) => {
    e.preventDefault()
    setUpdatingSub(true)
    try {
      const res = await window.electronAPI.updateSubscription({
        newEndDate: new Date(newSubDate + 'T23:59:59').toISOString(),
        password: superAdminPass,
      })

      if (res.success) {
        toast.success('Subscription updated successfully!')
        if (onSubscriptionUpdated) onSubscriptionUpdated(res.subscription)
      } else {
        toast.error(res.error || 'Failed to update subscription')
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setUpdatingSub(false)
    }
  }

  if (loading) {
    return (
      <div className={styles.loadingBox}>
        <span className="spinner spinner-dark" /> Loading configuration…
      </div>
    )
  }

  return (
    <div className={styles.page}>

      {/* ── Page Header ─────────────────────────────────────────────────── */}
      <div className={styles.pageHeader}>
        <div className={styles.pageTitle}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="3" stroke="#4F46E5" strokeWidth="2" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"
              stroke="#4F46E5" strokeWidth="2" />
          </svg>
          <span>Platform Settings — Google Drive &amp; License</span>
        </div>
        <p className={styles.pageSubtitle}>
          Manage platform-level OAuth integration and system subscription licenses.
        </p>
      </div>

      {/* ── Subscription Card ────────────────────────────────────────────── */}
      <div className="card">
        <div className={styles.cardHeader}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="4" width="18" height="18" rx="2" stroke="#4F46E5" strokeWidth="2" />
            <line x1="16" y1="2" x2="16" y2="6" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
            <line x1="8" y1="2" x2="8" y2="6" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
            <line x1="3" y1="10" x2="21" y2="10" stroke="#4F46E5" strokeWidth="2" />
          </svg>
          License &amp; Subscription Details
        </div>

        <div className={styles.subDetailsGrid}>
          <div className={styles.subDetailItem}>
            <span className={styles.subDetailLabel}>Status</span>
            <span
              className={styles.subDetailValue}
              style={{ color: subscription?.isActive ? '#16A34A' : '#DC2626' }}
            >
              {subscription?.isActive ? 'Active ✓' : 'Expired ✗'}
            </span>
          </div>

          <div className={styles.subDetailItem}>
            <span className={styles.subDetailLabel}>Type</span>
            <span className={styles.subDetailValue}>
              {subscription?.isTrial ? '30-Day Trial' : 'Commercial License'}
            </span>
          </div>

          <div className={styles.subDetailItem}>
            <span className={styles.subDetailLabel}>Days Remaining</span>
            <span className={styles.subDetailValue}>
              {subscription?.daysLeft} days
            </span>
          </div>

          <div className={styles.subDetailItem}>
            <span className={styles.subDetailLabel}>Expires On</span>
            <span className={styles.subDetailValue}>
              {subscription?.endDate ? new Date(subscription.endDate).toLocaleDateString() : 'N/A'}
            </span>
          </div>
        </div>

        {/* Super Admin Extension Form */}
        {userRole === 'superadmin' ? (
          <form onSubmit={handleUpdateSubscription} style={{ borderTop: '1px solid var(--gray-200)', paddingTop: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Super Admin License Renewal
            </div>

            <div className={styles.subQuickBtns}>
              <button type="button" className={styles.subQuickBtn} onClick={() => handleQuickAddDays(30)}>+30 Days</button>
              <button type="button" className={styles.subQuickBtn} onClick={() => handleQuickAddDays(90)}>+90 Days</button>
              <button type="button" className={styles.subQuickBtn} onClick={() => handleQuickAddDays(180)}>+180 Days</button>
              <button type="button" className={styles.subQuickBtn} onClick={() => handleQuickAddDays(365)}>+1 Year</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
              <div className={styles.field}>
                <label className={styles.label}>New License Expiry Date</label>
                <input
                  type="date"
                  className={styles.input}
                  value={newSubDate}
                  onChange={(e) => setNewSubDate(e.target.value)}
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Super Admin Password</label>
                <input
                  type="password"
                  className={styles.input}
                  value={superAdminPass}
                  onChange={(e) => setSuperAdminPass(e.target.value)}
                  placeholder="Enter super admin password"
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn-primary" disabled={updatingSub}>
              {updatingSub ? <span className="spinner" /> : null}
              {updatingSub ? 'Updating...' : 'Update License Expiration'}
            </button>
          </form>
        ) : (
          <p style={{ margin: 0, fontSize: 12, color: 'var(--gray-400)', fontStyle: 'italic' }}>
            Logged in as standard administrator. Only Super Admin (master) can modify license expiration dates.
          </p>
        )}
      </div>

      {/* ── Status Banner ────────────────────────────────────────────────── */}
      <div className={`${styles.statusBanner} ${config?.usingDefaults ? styles.bannerDefault : styles.bannerCustom}`}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
          <path d="M12 8v4M12 16h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        {config?.usingDefaults
          ? 'Using Teli default credentials. You can override them below with your own Google Cloud project.'
          : `Using custom credentials — Client ID: ${config?.clientId?.slice(0, 30)}…`
        }
      </div>

      {/* ── Configuration Form ───────────────────────────────────────────── */}
      <form className="card" onSubmit={handleSave}>
        <div className={styles.cardHeader}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M12.545 10.239v3.821h5.445c-.712 2.315-2.647 3.972-5.445 3.972a6.033 6.033 0 110-12.064c1.498 0 2.866.549 3.921 1.453l2.814-2.814A9.969 9.969 0 0012.545 2C7.021 2 2.543 6.477 2.543 12s4.478 10 10.002 10c8.396 0 10.249-7.85 9.426-11.748l-9.426-.013z"
              fill="#4F46E5" />
          </svg>
          Google OAuth Credentials
        </div>

        <div className={styles.fieldGroup}>
          {/* Client ID */}
          <div className={styles.field}>
            <label className={styles.label}>
              Google OAuth Client ID
              <span className={styles.required}>*</span>
            </label>
            <input
              className={styles.input}
              type="text"
              placeholder="e.g. 1234567890-abcdef.apps.googleusercontent.com"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
            />
            <p className={styles.hint}>From Google Cloud Console → APIs &amp; Services → Credentials</p>
          </div>

          {/* Client Secret */}
          <div className={styles.field}>
            <label className={styles.label}>
              Google OAuth Client Secret
              {config?.clientSecretSet && <span className={styles.setTag}>● already set</span>}
            </label>
            <div className={styles.secretRow}>
              <input
                className={styles.input}
                type={showSecret ? 'text' : 'password'}
                placeholder={config?.clientSecretSet ? 'Leave blank to keep current secret' : 'Enter Client Secret'}
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
              />
              <button
                type="button"
                className={styles.eyeBtn}
                onClick={() => setShowSecret((v) => !v)}
                title={showSecret ? 'Hide' : 'Show'}
              >
                {showSecret ? '🙈' : '👁️'}
              </button>
            </div>
            <p className={styles.hint}>Stored encrypted. Never returned to the UI after saving.</p>
          </div>

          {/* Redirect URI */}
          <div className={styles.field}>
            <label className={styles.label}>Authorized Redirect URI</label>
            <input
              className={styles.input}
              type="text"
              value={redirectUri}
              onChange={(e) => setRedirectUri(e.target.value)}
            />
            <p className={styles.hint}>
              Add this exact URI to your Google Cloud Console → OAuth 2.0 Client → Authorized Redirect URIs.
            </p>
          </div>
        </div>

        {/* Test result */}
        {testResult && (
          <div className={`${styles.testResult} ${testResult.success ? styles.testOk : styles.testFail}`}>
            {testResult.success
              ? `✓ ${testResult.message}`
              : `✗ ${testResult.error}`
            }
          </div>
        )}

        {/* Action buttons */}
        <div className={styles.formActions}>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? <span className="spinner" /> : null}
            {saving ? 'Saving…' : 'Save Configuration'}
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={handleTest}
            disabled={testing}
          >
            {testing ? <span className="spinner spinner-dark" /> : null}
            {testing ? 'Testing…' : 'Test Configuration'}
          </button>

          {config?.configured && (
            <button type="button" className="btn-danger" onClick={handleClear}>
              Reset to Defaults
            </button>
          )}
        </div>
      </form>

      {/* ── Setup Guide ──────────────────────────────────────────────────── */}
      <div className={`card ${styles.guideCard}`}>
        <div className={styles.cardHeader}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="#4F46E5" strokeWidth="2" />
            <path d="M12 16v-4M12 8h.01" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
          </svg>
          Google Cloud Console Setup Guide
        </div>
        <ol className={styles.guideList}>
          <li>Go to <strong>console.cloud.google.com</strong> → create or select your project</li>
          <li>Enable the <strong>Google Drive API</strong></li>
          <li>Go to <strong>APIs &amp; Services → Credentials → Create OAuth 2.0 Client ID</strong></li>
          <li>Application type: <strong>Web application</strong></li>
          <li>Add Authorized Redirect URI: <code className={styles.code}>{redirectUri}</code></li>
          <li>Copy the <strong>Client ID</strong> and <strong>Client Secret</strong> and paste above</li>
          <li>Publish your OAuth app (OAuth consent screen → Publishing status → Publish)</li>
        </ol>
      </div>

    </div>
  )
}

