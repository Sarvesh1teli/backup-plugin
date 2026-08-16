import { useCallback } from 'react'
import toast from 'react-hot-toast'
import { useSettings } from '../../hooks/useSettings'
import { useBackup } from '../../hooks/useBackup'
import { useDrive } from '../../hooks/useDrive'
import { useAuth } from '../../hooks/useAuth'
import BackupTable from '../BackupTable/BackupTable'
import styles from './ManualBackupTab.module.css'

export default function ManualBackupTab() {
  const { settings, loading, setSettings, save } = useSettings()
  const auth = useAuth()
  const drive = useDrive()

  const handleBackupComplete = useCallback((data) => {
    if (data.success) {
      toast.success('Manual backup completed!')
      drive.fetchBackups()
    } else {
      toast.error(data.error || 'Backup failed')
    }
  }, [drive])

  const { isRunning, runNow } = useBackup(handleBackupComplete)

  const handlePickFolder = async () => {
    const folderPath = await window.electronAPI.openFolderDialog()
    if (folderPath) {
      setSettings((prev) => ({ ...prev, sourceFilePath: folderPath }))
      await save({ sourceFilePath: folderPath })
      toast.success('Source folder updated')
    }
  }

  const handleRunNow = async () => {
    if (!settings?.sourceFilePath) {
      toast.error('Please select a source file first.')
      return
    }
    if (!auth.authStatus.connected) {
      toast.error('Please connect Google Drive in the Automatic Backup tab first.')
      return
    }
    await runNow()
  }

  if (loading) {
    return (
      <div className={styles.center}>
        <span className="spinner spinner-dark" />
        <span>Loading…</span>
      </div>
    )
  }

  return (
    <div className={styles.root}>
      <div className={`${styles.card} card`}>
        <h2 className={styles.cardTitle}>Manual Backup</h2>
        <p className={styles.desc}>
          Instantly upload your selected file to Google Drive without waiting for the schedule.
        </p>

        {/* Folder Picker */}
        <div className={styles.field}>
          <label className={styles.label}>Source Folder</label>
          <div className={styles.fileRow}>
            <input
              type="text"
              readOnly
              value={settings?.sourceFilePath || ''}
              placeholder="No folder selected"
              className={styles.fileInput}
              id="manual-source-folder"
            />
            <button className="btn-secondary" onClick={handlePickFolder} id="manual-browse-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Browse Folder
            </button>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '4px' }}>
            📁 Auto-picks the file inside this folder on each backup run.
          </p>
        </div>

        {/* Drive connection notice */}
        {!auth.authStatus.connected && (
          <div className={styles.notice}>
            ⚠️ Google Drive is not connected. Go to <strong>Automatic Backup</strong> tab → OAuth Settings to connect first.
          </div>
        )}

        {/* Run Button */}
        <button
          className={`btn-primary ${styles.runBtn}`}
          onClick={handleRunNow}
          disabled={isRunning || !settings?.sourceFilePath}
          id="manual-run-now-btn"
        >
          {isRunning ? <span className="spinner" /> : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <polyline points="16 16 12 12 8 16" stroke="white" strokeWidth="2" strokeLinecap="round" />
              <line x1="12" y1="12" x2="12" y2="21" stroke="white" strokeWidth="2" strokeLinecap="round" />
              <path d="M20.39 18.39A5 5 0 0018 9h-1.26A8 8 0 103 16.3"
                stroke="white" strokeWidth="2" strokeLinecap="round" />
            </svg>
          )}
          {isRunning ? 'Uploading to Google Drive…' : 'Run Backup Now'}
        </button>
      </div>

      {/* Backup History */}
      {auth.authStatus.connected && (
        <div className={`${styles.card} card`}>
          <div className={styles.tableHeader}>
            <h3 className={styles.cardTitle} style={{ marginBottom: 0 }}>Backup History</h3>
            <button className={styles.refreshBtn} onClick={drive.fetchBackups} disabled={drive.loadingList}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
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
      )}
    </div>
  )
}
