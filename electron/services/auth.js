const { google } = require('googleapis')
const http = require('http')
const { URL } = require('url')
const { shell } = require('electron')
const Store = require('electron-store')
const crypto = require('crypto')

const store = new Store({ encryptionKey: 'teli-plugin-enc-key-2024' })

const REDIRECT_PORT = 58080
const REDIRECT_URI  = `http://localhost:${REDIRECT_PORT}/callback`
const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.email',
]

// ─── Admin OAuth credential storage (encrypted in electron-store) ─────────────
// Credentials are configured via: Settings tab → Google Drive Integration
// They are NEVER stored in source code.
const ADMIN_SETTINGS_KEY   = 'adminOAuthSettings'
const ADMIN_ENCRYPT_SECRET = 'teli-admin-oauth-enc-2024'

function encryptSecret(text) {
  const iv  = crypto.randomBytes(16)
  const key = crypto.scryptSync(ADMIN_ENCRYPT_SECRET, 'teli-salt', 32)
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv)
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return iv.toString('hex') + ':' + encrypted.toString('hex')
}

function decryptSecret(text) {
  try {
    const [ivHex, encHex] = text.split(':')
    const iv  = Buffer.from(ivHex, 'hex')
    const key = crypto.scryptSync(ADMIN_ENCRYPT_SECRET, 'teli-salt', 32)
    const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv)
    const decrypted = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()])
    return decrypted.toString('utf8')
  } catch {
    return ''
  }
}

// ─── Get the active OAuth credentials (only from admin-configured store) ───────
// Returns { clientId, clientSecret } or throws if not yet configured by admin.
function getOAuthCredentials() {
  const saved = store.get(ADMIN_SETTINGS_KEY, {})
  const clientId     = (saved.clientId || '').trim()
  const clientSecret = saved.clientSecretEncrypted
    ? decryptSecret(saved.clientSecretEncrypted).trim()
    : ''

  if (!clientId || !clientSecret) {
    throw new Error(
      'Google OAuth is not configured. Please go to Settings → Google Drive Integration and enter your Client ID and Client Secret.'
    )
  }

  return { clientId, clientSecret }
}

// ─── Admin API ────────────────────────────────────────────────────────────────
function getAdminOAuthConfig() {
  const saved = store.get(ADMIN_SETTINGS_KEY, {})
  return {
    clientId:             saved.clientId             || '',
    clientSecretSet:      !!(saved.clientSecretEncrypted), // Never return the secret
    redirectUri:          saved.redirectUri           || REDIRECT_URI,
    usingDefaults:        !saved.clientId && !saved.clientSecretEncrypted,
    configured:           !!(saved.clientId || saved.clientSecretEncrypted),
  }
}

function saveAdminOAuthConfig({ clientId, clientSecret, redirectUri }) {
  const existing = store.get(ADMIN_SETTINGS_KEY, {})
  const updated  = { ...existing }
  if (clientId     !== undefined && clientId.trim())     updated.clientId             = clientId.trim()
  if (clientSecret !== undefined && clientSecret.trim()) updated.clientSecretEncrypted = encryptSecret(clientSecret.trim())
  if (redirectUri  !== undefined && redirectUri.trim())  updated.redirectUri           = redirectUri.trim()
  store.set(ADMIN_SETTINGS_KEY, updated)
  return getAdminOAuthConfig()
}

function clearAdminOAuthConfig() {
  store.delete(ADMIN_SETTINGS_KEY)
  return getAdminOAuthConfig()
}

// ─── Account Storage ──────────────────────────────────────────────────────────
function getAccounts() {
  let accounts = store.get('accounts', null)
  if (!accounts) {
    const legacyTokens = store.get('tokens', null)
    const legacyEmail  = store.get('userEmail', '')
    if (legacyTokens) {
      accounts = [{
        id: 'acc_default',
        label: 'Primary Drive Account',
        tokens: legacyTokens,
        userEmail: legacyEmail,
        enabled: true,
      }]
      store.set('accounts', accounts)
    } else {
      accounts = []
    }
  }
  return accounts
}

function saveAccounts(accounts) {
  store.set('accounts', accounts)
}

function getAccount(accountId) {
  return getAccounts().find((a) => a.id === accountId) || null
}

function addAccount(label) {
  const accounts = getAccounts()
  const newAcc = {
    id: `acc_${Date.now()}`,
    label: label || `Drive Account ${accounts.length + 1}`,
    tokens: null,
    userEmail: '',
    enabled: true,
  }
  accounts.push(newAcc)
  saveAccounts(accounts)
  return newAcc
}

function toggleAccount(accountId, enabled) {
  const accounts = getAccounts()
  const acc = accounts.find((a) => a.id === accountId)
  if (acc) { acc.enabled = enabled; saveAccounts(accounts) }
  return accounts
}

function removeAccount(accountId) {
  const accounts = getAccounts().filter((a) => a.id !== accountId)
  saveAccounts(accounts)
  return accounts
}

// saveAccountCredentials — label only (no client creds needed per account)
function saveAccountCredentials(accountId, label) {
  const accounts = getAccounts()
  const idx = accounts.findIndex((a) => a.id === accountId)
  if (idx >= 0) {
    if (label) accounts[idx].label = label
  } else {
    accounts.push({ id: accountId || `acc_${Date.now()}`, label: label || `Drive Account ${accounts.length + 1}`, tokens: null, userEmail: '', enabled: true })
  }
  saveAccounts(accounts)
  return accounts
}

// ─── OAuth2 Client — always uses admin/default credentials ───────────────────
function createOAuth2ClientForAccount(accountId) {
  const acc = typeof accountId === 'object' ? accountId : getAccount(accountId)
  if (!acc) return null
  const { clientId, clientSecret } = getOAuthCredentials()
  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI)
  if (acc.tokens) {
    oauth2Client.setCredentials(acc.tokens)
    oauth2Client.on('tokens', (newTokens) => {
      const accounts = getAccounts()
      const current  = accounts.find((a) => a.id === acc.id)
      if (current) { current.tokens = { ...current.tokens, ...newTokens }; saveAccounts(accounts) }
    })
  }
  return oauth2Client
}

// ─── Connect OAuth Flow ───────────────────────────────────────────────────────
async function connectAccount(accountId) {
  let accounts = getAccounts()
  let acc = accounts.find((a) => a.id === accountId)
  if (!acc) {
    acc = { id: accountId || `acc_${Date.now()}`, label: `Drive Account ${accounts.length + 1}`, tokens: null, userEmail: '', enabled: true }
    accounts.push(acc)
    saveAccounts(accounts)
  }

  const { clientId, clientSecret } = getOAuthCredentials()
  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI)
  const authUrl = oauth2Client.generateAuthUrl({ access_type: 'offline', scope: SCOPES, prompt: 'consent' })

  return new Promise((resolve, reject) => {
    let server = null
    const cleanup = () => { try { server?.close() } catch (_) {} }
    const timeout = setTimeout(() => { cleanup(); reject(new Error('Authentication timed out after 5 minutes.')) }, 5 * 60 * 1000)

    server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url, `http://localhost:${REDIRECT_PORT}`)
        const code   = reqUrl.searchParams.get('code')
        const error  = reqUrl.searchParams.get('error')

        if (error) {
          res.writeHead(200, { 'Content-Type': 'text/html' })
          res.end('<html><body style="font-family:sans-serif;text-align:center;padding:50px"><h2>❌ Authentication Failed</h2><p>You can close this tab.</p></body></html>')
          clearTimeout(timeout); cleanup()
          reject(new Error(`Google OAuth error: ${error}`))
          return
        }

        if (code) {
          res.writeHead(200, { 'Content-Type': 'text/html' })
          res.end('<html><body style="font-family:sans-serif;text-align:center;padding:50px;background:#f0fdf4"><h2 style="color:#16a34a">✅ Connected Successfully!</h2><p>You can close this tab and return to Teli Software Plugin.</p></body></html>')
          clearTimeout(timeout); cleanup()

          const { tokens } = await oauth2Client.getToken(code)
          oauth2Client.setCredentials(tokens)
          const oauth2    = google.oauth2({ version: 'v2', auth: oauth2Client })
          const userInfo  = await oauth2.userinfo.get()

          const latestAccounts = getAccounts()
          const targetAcc = latestAccounts.find((a) => a.id === acc.id)
          if (targetAcc) {
            targetAcc.tokens    = tokens
            targetAcc.userEmail = userInfo.data.email
            saveAccounts(latestAccounts)
          }
          resolve({ tokens, email: userInfo.data.email, accountId: acc.id })
        }
      } catch (err) { clearTimeout(timeout); cleanup(); reject(err) }
    })

    server.on('error', (err) => { clearTimeout(timeout); reject(new Error(`Failed to start local auth server: ${err.message}`)) })
    server.listen(REDIRECT_PORT, () => shell.openExternal(authUrl))
  })
}

// ─── Legacy compatibility ─────────────────────────────────────────────────────
function getCredentials() {
  const accounts = getAccounts()
  const primary  = accounts.find((a) => a.enabled && a.tokens) || accounts[0] || {}
  return { tokens: primary.tokens || null, userEmail: primary.userEmail || '' }
}

module.exports = {
  // Admin settings
  getAdminOAuthConfig,
  saveAdminOAuthConfig,
  clearAdminOAuthConfig,
  getOAuthCredentials,
  // Account management
  getAccounts,
  getAccount,
  addAccount,
  saveAccountCredentials,
  toggleAccount,
  removeAccount,
  createOAuth2ClientForAccount,
  connectAccount,
  getCredentials,
}
