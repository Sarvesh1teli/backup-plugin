import { useState, useCallback } from 'react'
import toast from 'react-hot-toast'
import Toggle from '../common/Toggle'
import StatusBadge from '../common/StatusBadge'
import TimePicker12h from '../common/TimePicker12h'
import BackupModeSelector from '../BackupModeSelector/BackupModeSelector'
import MultiDriveSection from '../MultiDriveSection/MultiDriveSection'
import { useSettings } from '../../hooks/useSettings'
import { useBackup } from '../../hooks/useBackup'
import styles from './AutoBackupTab.module.css'

function formatDate(isoString) {
  if (!isoString) return 'Never'
  return new Date(isoString).toLocaleString('en-GB', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).replace(',', '')
}

function formatSize(bytes) {
  if (!bytes || bytes === 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function AutoBackupTab() {
  const { settings, loading, save, setSettings } = useSettings()
  const [saving, setSaving] = useState(false)

  const handleBackupComplete = useCallback((data) => {
    if (data.success) {
      toast.success('Backup completed successfully!')
      setSettings((prev) => ({ ...prev, lastBackup: data.backup }))
    } else {
      toast.error(data.error || 'Backup failed')
    }
  }, [setSettings])

  const { isRunning, runNow } = useBackup(handleBackupComplete)

  if (loading || !settings) {
    return (
      <div className={styles.loadingCenter}>
        <span className="spinner spinner-dark" />
        <span>Loading settings…</span>
      </div>
    )
  }

  const handleSaveSchedule = async () => {
    setSaving(true)
    const result = await save({
      autoBackupEnabled: settings.autoBackupEnabled,
      googleDriveEnabled: settings.googleDriveEnabled,
      backupTime: settings.backupTime,
      keepBackups: settings.keepBackups,
      backupMode: settings.backupMode,
      sourceFilePath: settings.sourceFilePath,
    })
    setSaving(false)
    if (result.success) {
      toast.success('Schedule saved!')
    } else {
      toast.error(result.error || 'Failed to save schedule')
    }
  }

  const handleRunNow = async () => {
    if (!settings.sourceFilePath) {
      toast.error('Please select a source folder first.')
      return
    }
    const result = await runNow()
    if (!result.success && result.error && !result.backup) {
      toast.error(result.error)
    }
  }

  const handlePickFolder = async () => {
    const folderPath = await window.electronAPI.openFolderDialog()
    if (folderPath) {
      setSettings((prev) => ({ ...prev, sourceFilePath: folderPath }))
      await save({ sourceFilePath: folderPath })
      toast.success('Source folder updated')
    }
  }

  const lastBackup = settings.lastBackup

  return (
    <div className={styles.root}>
      {/* ── Schedule Card ─────────────────────────── */}
      <div className={`${styles.card} card`}>
        <h2 className={styles.cardTitle}>Automatic Local Backup</h2>

        {/* Controls Row */}
        <div className={styles.controlsRow}>
          <div className={styles.controlItem}>
            <span className={styles.controlLabel}>Automatic Backup</span>
            <Toggle
              checked={settings.autoBackupEnabled}
              onChange={(v) => setSettings((s) => ({ ...s, autoBackupEnabled: v }))}
            />
          </div>

          <div className={styles.controlItem}>
            <span className={styles.controlLabel}>Backup Time</span>
            <TimePicker12h
              value={settings.backupTime}
              onChange={(v) => setSettings((s) => ({ ...s, backupTime: v }))}
              disabled={!settings.autoBackupEnabled}
            />
          </div>

          <div className={styles.controlItem}>
            <span className={styles.controlLabel}>Keep Backups</span>
            <select
              id="keep-backups"
              value={settings.keepBackups}
              onChange={(e) => setSettings((s) => ({ ...s, keepBackups: Number(e.target.value) }))}
              className={styles.select}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                <option key={num} value={num}>
                  {num} backup{num > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.controlItem}>
            <span className={styles.controlLabel}>Google Drive Backup</span>
            <Toggle
              checked={settings.googleDriveEnabled}
              onChange={(v) => setSettings((s) => ({ ...s, googleDriveEnabled: v }))}
            />
          </div>
        </div>

        {/* Backup Mode Selector */}
        <BackupModeSelector
          value={settings.backupMode || 'single'}
          onChange={(mode) => setSettings((s) => ({ ...s, backupMode: mode }))}
        />

        {/* Action Buttons */}
        <div className={styles.actionRow}>
          <button
            className="btn-primary"
            onClick={handleSaveSchedule}
            disabled={saving}
            id="save-schedule-btn"
          >
            {saving ? <span className="spinner" /> : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"
                  stroke="white" strokeWidth="2" strokeLinecap="round" />
                <path d="M17 21v-8H7v8M7 3v5h8" stroke="white" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
            {saving ? 'Saving…' : 'Save Schedule'}
          </button>

          <button
            className="btn-secondary"
            onClick={handleRunNow}
            disabled={isRunning}
            id="run-backup-now-btn"
          >
            {isRunning ? <span className="spinner spinner-dark" /> : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="2" />
                <rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="2" />
                <rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="2" />
                <path d="M14 14h7M17.5 14v7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
            {isRunning ? 'Backing up…' : 'Run Backup Now'}
          </button>
        </div>

        {/* Source Folder Picker */}
        <div className={styles.filePicker}>
          <span className={styles.controlLabel}>Source Folder</span>
          <div className={styles.fileRow}>
            <input
              type="text"
              readOnly
              value={settings.sourceFilePath || ''}
              placeholder="No folder selected — click Browse to pick a folder"
              className={styles.fileInput}
              id="source-folder-path"
            />
            <button
              className="btn-secondary"
              onClick={handlePickFolder}
              id="browse-folder-btn"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Browse Folder
            </button>
          </div>
        </div>

        {/* Last Backup Status */}
        {lastBackup && (
          <div className={styles.lastBackupRow}>
            <span className={styles.lastBackupInfo}>
              <strong>Last backup:</strong>{' '}
              {formatDate(lastBackup.time)}
              {lastBackup.size ? ` · Size: ${formatSize(lastBackup.size)}` : ''}
              {lastBackup.accountsCount ? ` · Drives: ${lastBackup.accountsCount}` : ''}
            </span>
            <StatusBadge status={lastBackup.status === 'success' ? 'success' : 'failed'} />
            <span className={styles.lastBackupMsg}>
              {lastBackup.status === 'success' ? 'Google Drive backup uploaded' : lastBackup.error}
            </span>
          </div>
        )}
      </div>

      {/* ── Multi-Drive Section ─────────────────── */}
      <MultiDriveSection />
    </div>
  )
}
