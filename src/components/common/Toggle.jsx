import styles from './Toggle.module.css'

/**
 * @param {boolean} checked
 * @param {function} onChange
 * @param {boolean} [disabled]
 */
export default function Toggle({ checked, onChange, disabled = false }) {
  return (
    <label className={`${styles.toggle} ${disabled ? styles.disabled : ''}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
      />
      <span className={`${styles.track} ${checked ? styles.on : ''}`}>
        <span className={styles.thumb} />
      </span>
      <span className={styles.label}>{checked ? 'On' : 'Off'}</span>
    </label>
  )
}
