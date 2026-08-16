const cron = require('node-cron')
const Store = require('electron-store')
const driveService = require('./google-drive')

const store = new Store({ encryptionKey: 'teli-plugin-enc-key-2024' })

let currentJob = null

/**
 * Schedule a daily backup at the given time (HH:MM, 24h).
 * @param {string} time  e.g. "10:00" or "22:30"
 * @param {Function} onComplete  callback({ success, backup?, error? })
 */
function scheduleBackup(time, onComplete) {
  // Stop any existing job first
  stopSchedule()

  if (!time) return

  const [hours, minutes] = time.split(':').map(Number)

  if (isNaN(hours) || isNaN(minutes)) {
    console.error('[Scheduler] Invalid time format:', time)
    return
  }

  const cronExpr = `${minutes} ${hours} * * *`
  console.log(`[Scheduler] Scheduling daily backup at ${time} (cron: ${cronExpr})`)

  currentJob = cron.schedule(cronExpr, async () => {
    const filePath = store.get('sourceFilePath', '')
    if (!filePath) {
      console.warn('[Scheduler] No source file configured — skipping scheduled backup.')
      return
    }

    console.log('[Scheduler] Running scheduled backup for:', filePath)

    try {
      const result = await driveService.uploadFile(filePath)
      const record = {
        time: new Date().toISOString(),
        size: result.size || 0,
        status: 'success',
        name: result.name,
        fileId: result.id,
      }
      store.set('lastBackup', record)
      if (onComplete) onComplete({ success: true, backup: record })
    } catch (err) {
      console.error('[Scheduler] Backup failed:', err.message)
      const record = {
        time: new Date().toISOString(),
        status: 'failed',
        error: err.message,
      }
      store.set('lastBackup', record)
      if (onComplete) onComplete({ success: false, error: err.message, backup: record })
    }
  })
}

function stopSchedule() {
  if (currentJob) {
    currentJob.stop()
    currentJob = null
    console.log('[Scheduler] Schedule stopped.')
  }
}

function isScheduled() {
  return currentJob !== null
}

module.exports = { scheduleBackup, stopSchedule, isScheduled }
