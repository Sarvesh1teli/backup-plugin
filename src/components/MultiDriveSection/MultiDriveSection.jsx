import { useState, useEffect, useCallback } from 'react'
import toast from 'react-hot-toast'
import Toggle from '../common/Toggle'
import StatusBadge from '../common/StatusBadge'
import styles from './MultiDriveSection.module.css'

export default function MultiDriveSection() {
  const [accounts,    setAccounts]    = useState([])
  const [loading,     setLoading]     = useState(true)
  const [connecting,  setConnecting]  = useState(null) // accountId being connected

  const fetchAccounts = useCallback(async () => {
    setLoading(true)
    try {
      const list = await window.electronAPI.getAccounts()
      setAccounts(list || [])
    } catch (err) {
      console.error('Failed to fetch accounts:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchAccounts() }, [fetchAccounts])

  const handleToggleAccount = async (accId, currentEnabled) => {
    const res = await window.electronAPI.toggleAccount({ accountId: accId, enabled: !currentEnabled })
    if (res.success) {
      setAccounts(res.accounts)
      toast.success(!currentEnabled ? 'Account enabled for backups' : 'Account paused')
    }
  }

  const handleRemoveAccount = async (accId) => {
    if (accounts.length <= 1) {
      toast.error('At least one Drive account is required.')
      return
    }
    const res = await window.electronAPI.removeAccount(accId)
    if (res.success) { setAccounts(res.accounts); toast.success('Account removed') }
  }

  const handleConnectAccount = async (accId) => {
    setConnecting(accId)
    toast.loading('Opening Google Sign-in…', { id: `connect-${accId}` })
    try {
      const result = await window.electronAPI.connectAccount(accId)
      toast.dismiss(`connect-${accId}`)
      if (result.success) {
        toast.success(`Connected as ${result.email}`)
        await fetchAccounts()
      } else {
        toast.error(result.error || 'Connection failed')
      }
    } catch (err) {
      toast.dismiss(`connect-${accId}`)
      toast.error(err.message || 'Connection failed')
    } finally {
      setConnecting(null)
    }
  }

  const handleAddAccount = async () => {
    // Create a new blank account slot then immediately trigger connect flow
    const newId = `acc_${Date.now()}`
    await window.electronAPI.saveAccountCredentials({ accountId: newId, label: `Drive Account ${accounts.length + 1}` })
    await fetchAccounts()
    await handleConnectAccount(newId)
  }

  return (
    <div className={`${styles.section} card`}>
      <div className={styles.headerRow}>
        <div className={styles.headerLeft}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <h3 className={styles.title}>Google Drive Destinations (Multi-Drive)</h3>
        </div>
        <button className="btn-outline-primary" onClick={handleAddAccount} id="add-drive-account-btn">
          + Add Google Drive Account
        </button>
      </div>

      <p className={styles.subtitle}>
        Connect multiple Google Drive accounts. Backups will be automatically uploaded to all enabled connected accounts.
      </p>

      {loading ? (
        <div className={styles.loading}>
          <span className="spinner spinner-dark" />
          Loading connected accounts…
        </div>
      ) : accounts.length === 0 ? (
        <div className={styles.empty}>
          No Google Drive account connected. Click <strong>+ Add Google Drive Account</strong> above.
        </div>
      ) : (
        <div className={styles.accountsGrid}>
          {accounts.map((acc) => {
            const isConnected  = !!(acc.tokens && acc.userEmail)
            const isConnecting = connecting === acc.id
            return (
              <div key={acc.id} className={`${styles.accountCard} ${!acc.enabled ? styles.cardDisabled : ''}`}>
                <div className={styles.cardHeader}>
                  <div className={styles.accountInfo}>
                    <span className={styles.accountLabel}>{acc.label}</span>
                    <span className={styles.accountEmail}>
                      {acc.userEmail || 'Not connected'}
                    </span>
                  </div>
                  <StatusBadge status={isConnected ? 'connected' : 'disconnected'} />
                </div>

                <div className={styles.cardBody}>
                  <div className={styles.toggleRow}>
                    <span className={styles.toggleText}>Backup Target Enabled</span>
                    <Toggle
                      checked={acc.enabled}
                      onChange={() => handleToggleAccount(acc.id, acc.enabled)}
                    />
                  </div>

                  <div className={styles.cardActions}>
                    <button
                      className="btn-secondary"
                      onClick={() => handleConnectAccount(acc.id)}
                      disabled={isConnecting}
                    >
                      {isConnecting ? <span className="spinner spinner-dark" /> : null}
                      {isConnecting ? 'Connecting…' : isConnected ? 'Reconnect' : 'Connect'}
                    </button>
                    {accounts.length > 1 && (
                      <button
                        className="btn-danger"
                        onClick={() => handleRemoveAccount(acc.id)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
