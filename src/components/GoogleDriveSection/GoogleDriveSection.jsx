import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import StatusBadge from '../common/StatusBadge'
import BackupTable from '../BackupTable/BackupTable'
import { useAuth } from '../../hooks/useAuth'
import { useDrive } from '../../hooks/useDrive'
import styles from './GoogleDriveSection.module.css'

export default function GoogleDriveSection() {
  const auth  = useAuth()
  const drive = useDrive()
  const [isRunning,     setIsRunning]     = useState(false)
  const [isConnecting,  setIsConnecting]  = useState(false)

  // Load backup history when connected
  useEffect(() => {
    if (auth.authStatus.connected) {
      drive.fetchBackups()
    }
  }, [auth.authStatus.connected])

  // ── Connect Google Drive ───────────────────────────────────────────────────
  const handleConnect = async () => {
    setIsConnecting(true)
    toast.loading('Opening Google Sign-in…', { id: 'connect-drive' })
    try {
      // Use primary account slot or create one
      const accounts = await window.electronAPI.getAccounts()
      const accountId = accounts[0]?.id || 'acc_default'
      const result = await window.electronAPI.connectAccount(accountId)
      toast.dismiss('connect-drive')
      if (result.success) {
        toast.success(`Connected as ${result.email}`)
        auth.refresh()
        drive.fetchBackups()
      } else {
        toast.error(result.error || 'Connection failed')
      }
    } catch (err) {
      toast.dismiss('connect-drive')
      toast.error(err.message || 'Connection failed')
    } finally {
      setIsConnecting(false)
    }
  }

  // ── Disconnect ─────────────────────────────────────────────────────────────
  const handleDisconnect = async () => {
    await auth.disconnect()
    drive.setBackups([])
    toast.success('Disconnected from Google Drive')
  }

  // ── Change Account ─────────────────────────────────────────────────────────
  const handleChangeAccount = async () => {
    // Disconnect current tokens first, then re-trigger auth flow
    await auth.disconnect()
    await handleConnect()
  }

  // ── Run Backup Now ─────────────────────────────────────────────────────────
  const handleRunDriveBackup = async () => {
    setIsRunning(true)
    toast.loading('Uploading to Google Drive…', { id: 'drive-backup' })
    try {
      const result = await window.electronAPI.runBackupNow()
      toast.dismiss('drive-backup')
      if (result.success) {
        toast.success('Google Drive backup uploaded!')
        drive.fetchBackups()
      } else {
        toast.error(result.error || 'Upload failed')
      }
    } catch (err) {
      toast.dismiss('drive-backup')
      toast.error(err.message)
    } finally {
      setIsRunning(false)
    }
  }

  return (
    <div className={`${styles.section} card`}>

      {/* Section Header */}
      <div className={styles.sectionHeader}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 00-9.78 2.096A4.001 4.001 0 003 15z"
            stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>Google Drive Backup</span>
      </div>

      {/* Info Banner */}
      <p className={styles.infoBanner}>
        Sign in once with your Google account. Teli securely stores an encrypted refresh token — your Gmail password is never seen or saved.
      </p>

      {/* ── NOT CONNECTED ── */}
      {!auth.authStatus.connected && (
        <div className={styles.connectBox}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" className={styles.connectIcon}>
            <path d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 00-9.78 2.096A4.001 4.001 0 003 15z"
              stroke="#CBD5E1" strokeWidth="1.5" />
          </svg>
          <p className={styles.connectHint}>Connect your Google Drive account to enable cloud backup.</p>

          <button
            className={`btn-primary ${styles.connectBtn}`}
            onClick={handleConnect}
            disabled={isConnecting}
            id="connect-google-drive-btn"
          >
            {isConnecting ? <span className="spinner" /> : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M12.545 10.239v3.821h5.445c-.712 2.315-2.647 3.972-5.445 3.972a6.033 6.033 0 110-12.064c1.498 0 2.866.549 3.921 1.453l2.814-2.814A9.969 9.969 0 0012.545 2C7.021 2 2.543 6.477 2.543 12s4.478 10 10.002 10c8.396 0 10.249-7.85 9.426-11.748l-9.426-.013z"
                  fill="white" />
              </svg>
            )}
            {isConnecting ? 'Opening Google Sign-in…' : 'Connect Google Drive'}
          </button>
        </div>
      )}

      {/* ── CONNECTED ── */}
      {auth.authStatus.connected && (
        <>
          {/* Status Row */}
          <div className={styles.statusRow}>
            <div className={styles.statusItem}>
              <span className={styles.statusLabel}>Connection:</span>
              <StatusBadge status="connected" />
            </div>
            <div className={styles.statusItem}>
              <span className={styles.statusLabel}>Gmail:</span>
              <span className={styles.statusValue}>{auth.authStatus.email}</span>
            </div>
            <div className={styles.statusItem}>
              <span className={styles.statusLabel}>Drive folder:</span>
              <span className={styles.statusValue}>{auth.authStatus.driveFolder}</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className={styles.actionRow}>
            <button
              className="btn-primary"
              onClick={handleRunDriveBackup}
              disabled={isRunning}
              id="run-drive-backup-btn"
            >
              {isRunning ? <span className="spinner" /> : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <polyline points="16 16 12 12 8 16" stroke="white" strokeWidth="2" strokeLinecap="round" />
                  <line x1="12" y1="12" x2="12" y2="21" stroke="white" strokeWidth="2" strokeLinecap="round" />
                  <path d="M20.39 18.39A5 5 0 0018 9h-1.26A8 8 0 103 16.3"
                    stroke="white" strokeWidth="2" strokeLinecap="round" />
                </svg>
              )}
              {isRunning ? 'Uploading…' : 'Run Google Drive Backup Now'}
            </button>

            <button
              className="btn-secondary"
              onClick={handleChangeAccount}
              disabled={isConnecting}
              id="change-account-btn"
            >
              Change Account
            </button>

            <button
              className="btn-danger"
              onClick={handleDisconnect}
              id="disconnect-btn"
            >
              Disconnect
            </button>
          </div>

          {/* Backup History Table */}
          <div className={styles.tableSection}>
            <div className={styles.tableHeader}>
              <h3 className={styles.tableTitle}>Google Drive Backup History</h3>
              <button
                className={styles.refreshBtn}
                onClick={drive.fetchBackups}
                disabled={drive.loadingList}
                title="Refresh"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                  style={{ transform: drive.loadingList ? 'rotate(360deg)' : 'none', transition: 'transform 0.5s' }}
                >
                  <polyline points="23 4 23 10 17 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M20.49 15a9 9 0 11-2.12-9.36L23 10"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                Refresh
              </button>
            </div>
            <BackupTable
              backups={drive.backups}
              loading={drive.loadingList}
              downloadingId={drive.downloadingId}
              onDownload={(fileId, fileName) => window.electronAPI.downloadBackup(fileId, fileName)}
            />
          </div>
        </>
      )}
    </div>
  )
}
