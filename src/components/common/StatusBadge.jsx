import styles from './StatusBadge.module.css'

const CONFIG = {
  success:   { label: 'SUCCESS',  cls: 'success'  },
  failed:    { label: 'FAILED',   cls: 'failed'   },
  'not run': { label: 'NOT RUN',  cls: 'notRun'   },
  notrun:    { label: 'NOT RUN',  cls: 'notRun'   },
  uploading: { label: 'UPLOADING',cls: 'uploading' },
  connected: { label: 'CONNECTED',cls: 'success'  },
  disconnected: { label: 'DISCONNECTED', cls: 'failed' },
}

/**
 * @param {'success'|'failed'|'not run'|'uploading'|'connected'|'disconnected'} status
 */
export default function StatusBadge({ status = 'not run' }) {
  const key = status.toLowerCase().replace(/\s+/g, '')
  const config = CONFIG[key] || { label: status.toUpperCase(), cls: 'notRun' }
  return (
    <span className={`${styles.badge} ${styles[config.cls]}`}>
      {config.cls === 'uploading' && <span className={styles.dot} />}
      {config.label}
    </span>
  )
}
