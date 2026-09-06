const Store = require('electron-store')

const store = new Store({ encryptionKey: 'teli-plugin-enc-key-2024' })

const SUBSCRIPTION_KEY = 'subscription'
const SUPER_ADMIN_USER = 'master'
const SUPER_ADMIN_PASS = 'Srusha@05'

function initSubscription() {
  const existing = store.get(SUBSCRIPTION_KEY, null)
  if (!existing) {
    // Default 30-day trial on initial installation
    const now = new Date()
    const expiry = new Date(now)
    expiry.setDate(expiry.getDate() + 30)

    const initialData = {
      startDate: now.toISOString(),
      endDate: expiry.toISOString(),
      isTrial: true,
      lastUpdated: now.toISOString(),
    }
    store.set(SUBSCRIPTION_KEY, initialData)
    return initialData
  }
  return existing
}

function getSubscription() {
  const sub = initSubscription()
  const now = new Date()
  const end = new Date(sub.endDate)

  // Calculate days remaining
  const diffTime = end.getTime() - now.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

  const isActive = diffTime > 0

  return {
    startDate: sub.startDate,
    endDate: sub.endDate,
    isTrial: !!sub.isTrial,
    daysLeft: Math.max(0, diffDays),
    isActive,
    expiredDaysAgo: diffTime <= 0 ? Math.abs(Math.floor(diffTime / (1000 * 60 * 60 * 24))) : 0,
  }
}

function updateSubscription(newEndDateStr, superAdminPass) {
  if (superAdminPass !== SUPER_ADMIN_PASS) {
    throw new Error('Unauthorized: Invalid Super Admin password.')
  }

  const targetDate = new Date(newEndDateStr)
  if (isNaN(targetDate.getTime())) {
    throw new Error('Invalid date format.')
  }

  const current = initSubscription()
  const updated = {
    ...current,
    endDate: targetDate.toISOString(),
    isTrial: false,
    lastUpdated: new Date().toISOString(),
  }
  store.set(SUBSCRIPTION_KEY, updated)
  return getSubscription()
}

function verifySuperAdmin(username, password) {
  if (username === SUPER_ADMIN_USER && password === SUPER_ADMIN_PASS) {
    return { success: true, role: 'superadmin' }
  }
  return { success: false, error: 'Invalid Super Admin credentials' }
}

module.exports = {
  initSubscription,
  getSubscription,
  updateSubscription,
  verifySuperAdmin,
  SUPER_ADMIN_USER,
  SUPER_ADMIN_PASS,
}
