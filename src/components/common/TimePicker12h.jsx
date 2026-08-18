import { useState, useEffect } from 'react'
import styles from './TimePicker12h.module.css'

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))

/**
 * Converts 24h "HH:MM" to { hour, minute, period }
 */
function from24h(time24) {
  if (!time24) return { hour: '10', minute: '00', period: 'AM' }
  const [h, m] = time24.split(':').map(Number)
  const period = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return {
    hour: String(hour12).padStart(2, '0'),
    minute: String(m).padStart(2, '0'),
    period,
  }
}

/**
 * Converts { hour, minute, period } to 24h "HH:MM"
 */
function to24h(hour, minute, period) {
  let h = parseInt(hour, 10)
  if (period === 'AM' && h === 12) h = 0
  if (period === 'PM' && h !== 12) h += 12
  return `${String(h).padStart(2, '0')}:${minute}`
}

/**
 * @param {string}   value     24h format "HH:MM"
 * @param {function} onChange  called with 24h "HH:MM"
 * @param {boolean}  disabled
 */
export default function TimePicker12h({ value, onChange, disabled = false }) {
  const parsed = from24h(value)
  const [hour, setHour]     = useState(parsed.hour)
  const [minute, setMinute] = useState(parsed.minute)
  const [period, setPeriod] = useState(parsed.period)

  // Sync when parent value changes externally
  useEffect(() => {
    const p = from24h(value)
    setHour(p.hour)
    setMinute(p.minute)
    setPeriod(p.period)
  }, [value])

  const handleChange = (newHour, newMinute, newPeriod) => {
    onChange(to24h(newHour, newMinute, newPeriod))
  }

  return (
    <div className={`${styles.picker} ${disabled ? styles.disabled : ''}`}>
      {/* Hour */}
      <select
        id="backup-time-hour"
        className={styles.select}
        value={hour}
        disabled={disabled}
        onChange={(e) => { setHour(e.target.value); handleChange(e.target.value, minute, period) }}
      >
        {HOURS.map((h) => (
          <option key={h} value={h}>{h}</option>
        ))}
      </select>

      <span className={styles.colon}>:</span>

      {/* Minute */}
      <select
        id="backup-time-minute"
        className={styles.select}
        value={minute}
        disabled={disabled}
        onChange={(e) => { setMinute(e.target.value); handleChange(hour, e.target.value, period) }}
      >
        {MINUTES.map((m) => (
          <option key={m} value={m}>{m}</option>
        ))}
      </select>

      {/* AM / PM Toggle */}
      <div className={`${styles.ampm} ${disabled ? '' : ''}`}>
        <button
          type="button"
          className={`${styles.ampmBtn} ${period === 'AM' ? styles.active : ''}`}
          disabled={disabled}
          onClick={() => { setPeriod('AM'); handleChange(hour, minute, 'AM') }}
          id="backup-time-am"
        >
          AM
        </button>
        <button
          type="button"
          className={`${styles.ampmBtn} ${period === 'PM' ? styles.active : ''}`}
          disabled={disabled}
          onClick={() => { setPeriod('PM'); handleChange(hour, minute, 'PM') }}
          id="backup-time-pm"
        >
          PM
        </button>
      </div>
    </div>
  )
}
