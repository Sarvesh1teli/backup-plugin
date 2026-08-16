import { useState, useEffect, useCallback } from 'react'
import toast from 'react-hot-toast'
import StatusBadge from '../common/StatusBadge'
import BackupTable from '../BackupTable/BackupTable'
import OAuthModal from '../OAuthModal/OAuthModal'
import { useAuth } from '../../hooks/useAuth'
import { useDrive } from '../../hooks/useDrive'
import styles from './GoogleDriveSection.module.css'

export default function GoogleDriveSection() {
  const auth = useAuth()
  const drive = useDrive()
  const [oauthOpen, setOauthOpen] = useState(false)
  const [isRunning, setIsRunning] = useState(false)

  // Load backups when connected
  useEffect(() => {
    if (auth.authStatus.connected) {
      drive.fetchBackups()
    }
  }, [auth.authStatus.connected])

  const handleRunDriveBackup = async () => {
    setIsRunning(true)
    toast.loading('Uploading to Google Drive…', { id: 'drive-backup' })
    try {
      const result = await window.electronAPI.runBackupNow()
      toast.dismiss('drive-backup')
      if (result.success) {
        toast.success('Google Drive backup uploaded!')
        drive.fetchBackups() // Refresh table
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

  const handleDisconnect = async () => {
    await auth.disconnect()
    drive.setBackups([])
    toast.success('Disconnected from Google Drive')
  }

  const handleChangeAccount = () => {
    setOauthOpen(true)
  }

  const handleOAuthConnected = () => {
    setOauthOpen(false)
    auth.refresh()
    drive.fetchBackups()
  }

  const handleDownload = (fileId, fileName) => {
    return window.electronAPI.downloadBackup(fileId, fileName)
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
        Uses Google approval once. Teli stores an encrypted refresh token, never your Gmail password.
      </p>

      {/* Action Buttons */}
      <div className={styles.actionRow}>
        <button
          className="btn-outline-primary"
          onClick={() => setOauthOpen(true)}
          id="oauth-settings-btn"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          OAuth Settings
        </button>

        <button
          className="btn-primary"
          onClick={handleRunDriveBackup}
          disabled={!auth.authStatus.connected || isRunning}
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

        {auth.authStatus.connected && (
          <>
            <button
              className="btn-secondary"
              onClick={handleChangeAccount}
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
          </>
        )}
      </div>

      {/* Connection Status */}
      <div className={styles.statusRow}>
        <div className={styles.statusItem}>
          <span className={styles.statusLabel}>Connection:</span>
          <StatusBadge status={auth.authStatus.connected ? 'connected' : 'not run'} />
        </div>
        {auth.authStatus.connected && (
          <>
            <div className={styles.statusItem}>
              <span className={styles.statusLabel}>Gmail:</span>
              <span className={styles.statusValue}>{auth.authStatus.email}</span>
            </div>
            <div className={styles.statusItem}>
              <span className={styles.statusLabel}>Drive folder:</span>
              <span className={styles.statusValue}>{auth.authStatus.driveFolder}</span>
            </div>
          </>
        )}
      </div>

      {!auth.authStatus.connected && (
        <div className={styles.notConnectedHint}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="var(--gray-400)" strokeWidth="2" />
            <path d="M12 8v4M12 16h.01" stroke="var(--gray-400)" strokeWidth="2" strokeLinecap="round" />
          </svg>
          Click <strong>OAuth Settings</strong> to enter your Google credentials and connect.
        </div>
      )}

      {/* Backup History Table */}
      {auth.authStatus.connected && (
        <div className={styles.tableSection}>
          <div className={styles.tableHeader}>
            <h3 className={styles.tableTitle}>Google Drive Backup History</h3>
            <button
              className={styles.refreshBtn}
              onClick={drive.fetchBackups}
              disabled={drive.loadingList}
              title="Refresh"
            >
              <svg
                width="14" height="14" viewBox="0 0 24 24" fill="none"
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
            onDownload={handleDownload}
          />
        </div>
      )}

      {/* OAuth Modal */}
      <OAuthModal
        open={oauthOpen}
        onClose={() => setOauthOpen(false)}
        onConnected={handleOAuthConnected}
        auth={auth}
        hasExisting={auth.authStatus.hasCredentials}
      />
    </div>
  )
}
