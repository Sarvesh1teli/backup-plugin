import styles from './BackupModeSelector.module.css'

const MODES = [
  {
    id: 'single',
    title: 'Single File (Latest)',
    desc: 'Auto-picks the newest file in the source folder.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" stroke="currentColor" strokeWidth="2" />
        <path d="M14 2v6h6" stroke="currentColor" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'zip',
    title: 'Folder Archive (.zip)',
    desc: 'Zips all files in the folder into one timestamped .zip archive.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" stroke="currentColor" strokeWidth="2" />
        <polyline points="3.27 6.96 12 12.01 20.73 6.96" stroke="currentColor" strokeWidth="2" />
        <line x1="12" y1="22.08" x2="12" y2="12" stroke="currentColor" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'individual',
    title: 'All Files (Individual)',
    desc: 'Uploads each file into a clean timestamped Drive folder.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" stroke="currentColor" strokeWidth="2" />
      </svg>
    ),
  },
]

export default function BackupModeSelector({ value = 'single', onChange, disabled }) {
  return (
    <div className={styles.wrapper}>
      <span className={styles.label}>BACKUP MODE</span>
      <div className={styles.grid}>
        {MODES.map((m) => {
          const selected = value === m.id
          return (
            <div
              key={m.id}
              className={`${styles.card} ${selected ? styles.cardActive : ''} ${disabled ? styles.cardDisabled : ''}`}
              onClick={() => !disabled && onChange(m.id)}
            >
              <div className={styles.header}>
                <div className={styles.iconWrap}>{m.icon}</div>
                <input
                  type="radio"
                  name="backup-mode"
                  checked={selected}
                  onChange={() => onChange(m.id)}
                  disabled={disabled}
                  className={styles.radio}
                />
              </div>
              <h4 className={styles.title}>{m.title}</h4>
              <p className={styles.desc}>{m.desc}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
