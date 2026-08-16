import toast from 'react-hot-toast'
import StatusBadge from '../common/StatusBadge'
import styles from './BackupTable.module.css'

function formatSize(bytes) {
  if (!bytes || bytes === 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(isoString) {
  if (!isoString) return '—'
  return new Date(isoString).toLocaleString('en-GB', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).replace(',', '')
}

/**
 * @param {{ id, name, size, createdTime, status }[]} backups
 * @param {boolean} loading
 * @param {string|null} downloadingId
 * @param {function} onDownload  (fileId, fileName) => Promise
 */
export default function BackupTable({ backups = [], loading, downloadingId, onDownload }) {
  const handleDownload = async (file) => {
    const toastId = toast.loading(`Downloading ${file.name}…`)
    try {
      const result = await onDownload(file.id, file.name)
      toast.dismiss(toastId)
      if (result.canceled) return
      if (result.success) {
        toast.success('File downloaded successfully!')
      } else {
        toast.error(result.error || 'Download failed')
      }
    } catch (err) {
      toast.dismiss(toastId)
      toast.error(err.message || 'Download failed')
    }
  }

  if (loading) {
    return (
      <div className={styles.empty}>
        <span className="spinner spinner-dark" />
        <span>Loading backups…</span>
      </div>
    )
  }

  if (backups.length === 0) {
    return (
      <div className={styles.empty}>
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
          <path d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            stroke="var(--gray-400)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span>No backups yet. Run a backup to get started.</span>
      </div>
    )
  }

  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>File Name</th>
            <th>Date</th>
            <th>Size</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {backups.map((file) => (
            <tr key={file.id}>
              <td className={styles.fileName} title={file.name}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className={styles.fileIcon}>
                  <path d="M13 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V9l-7-7z"
                    stroke="var(--gray-400)" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M13 2v7h7" stroke="var(--gray-400)" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                {file.name}
              </td>
              <td>{formatDate(file.createdTime)}</td>
              <td>{formatSize(file.size)}</td>
              <td><StatusBadge status={file.status || 'success'} /></td>
              <td>
                <button
                  className={`${styles.downloadBtn} btn-secondary`}
                  onClick={() => handleDownload(file)}
                  disabled={downloadingId === file.id}
                  id={`download-${file.id}`}
                >
                  {downloadingId === file.id ? (
                    <span className="spinner spinner-dark" />
                  ) : (
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"
                        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                  Download
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
