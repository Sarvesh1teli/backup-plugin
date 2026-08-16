import { useState } from 'react'
import toast from 'react-hot-toast'
import styles from './OAuthModal.module.css'

/**
 * @param {boolean} open
 * @param {function} onClose
 * @param {function} onConnected  called after successful connection
 * @param {{ saveCredentials, connect }} auth  from useAuth
 * @param {boolean} hasExisting  true if credentials already saved
 */
export default function OAuthModal({ open, onClose, onConnected, auth, hasExisting }) {
  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [step, setStep] = useState('form') // 'form' | 'connecting' | 'done'
  const [showSecret, setShowSecret] = useState(false)

  if (!open) return null

  const handleConnect = async () => {
    if (!clientId.trim() || !clientSecret.trim()) {
      toast.error('Both Client ID and Client Secret are required.')
      return
    }

    setStep('connecting')

    try {
      // Save credentials first
      await auth.saveCredentials(clientId.trim(), clientSecret.trim())

      // Start OAuth flow (opens browser)
      toast('Opening Google sign-in in your browser…', { icon: '🌐' })
      const result = await auth.connect()

      if (result.success) {
        setStep('done')
        toast.success(`Connected as ${result.email}`)
        onConnected?.()
      } else {
        setStep('form')
        toast.error(result.error || 'Connection failed. Please try again.')
      }
    } catch (err) {
      setStep('form')
      toast.error(err.message || 'Connection failed')
    }
  }

  const handleClose = () => {
    setClientId('')
    setClientSecret('')
    setStep('form')
    setShowSecret(false)
    onClose()
  }

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && handleClose()}>
      <div className={styles.modal} role="dialog" aria-modal="true">
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.iconWrap}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
                  stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <h2 className={styles.title}>OAuth Settings</h2>
              <p className={styles.subtitle}>Enter your Google Cloud credentials once</p>
            </div>
          </div>
          <button className={styles.closeBtn} onClick={handleClose} aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Info Banner */}
        <div className={styles.infoBanner}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="#4F46E5" strokeWidth="2" />
            <path d="M12 8v4M12 16h.01" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
          </svg>
          Uses Google approval once. Credentials stored encrypted on this device only — never sent to any server.
        </div>

        {step === 'done' ? (
          <div className={styles.successState}>
            <div className={styles.successIcon}>✅</div>
            <h3>Connected Successfully!</h3>
            <p>Google Drive is now linked. You can close this window.</p>
            <button className="btn-primary" onClick={handleClose}>Done</button>
          </div>
        ) : (
          <div className={styles.body}>
            {/* Client ID */}
            <div className={styles.field}>
              <label htmlFor="oauth-client-id" className={styles.label}>
                Client ID
                <span className={styles.required}>*</span>
              </label>
              <input
                id="oauth-client-id"
                type="text"
                placeholder="xxxxxxxxxx-xxxxxxxxxxxxxxxx.apps.googleusercontent.com"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                disabled={step === 'connecting'}
                autoComplete="off"
                spellCheck={false}
              />
            </div>

            {/* Client Secret */}
            <div className={styles.field}>
              <label htmlFor="oauth-client-secret" className={styles.label}>
                Client Secret
                <span className={styles.required}>*</span>
              </label>
              <div className={styles.passwordWrap}>
                <input
                  id="oauth-client-secret"
                  type={showSecret ? 'text' : 'password'}
                  placeholder="GOCSPX-xxxxxxxxxxxxxxxxxxxxxxxxxx"
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  disabled={step === 'connecting'}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  className={styles.eyeBtn}
                  type="button"
                  onClick={() => setShowSecret((v) => !v)}
                  tabIndex={-1}
                  title={showSecret ? 'Hide' : 'Show'}
                >
                  {showSecret ? '🙈' : '👁'}
                </button>
              </div>
            </div>

            <p className={styles.hint}>
              Get these from{' '}
              <span className={styles.link}>Google Cloud Console → APIs & Services → Credentials</span>.
              Set redirect URI to: <code>http://localhost:58080/callback</code>
            </p>

            {/* Actions */}
            <div className={styles.actions}>
              <button className="btn-secondary" onClick={handleClose} disabled={step === 'connecting'}>
                Cancel
              </button>
              <button
                className="btn-primary"
                onClick={handleConnect}
                disabled={step === 'connecting' || !clientId || !clientSecret}
                id="oauth-connect-btn"
              >
                {step === 'connecting' ? (
                  <><span className="spinner" /> Connecting…</>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <path d="M9 12l2 2 4-4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M21 12c0 4.97-4.03 9-9 9S3 16.97 3 12 7.03 3 12 3s9 4.03 9 9z"
                        stroke="white" strokeWidth="2" />
                    </svg>
                    Connect Google Drive
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
