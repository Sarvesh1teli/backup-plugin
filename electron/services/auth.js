const { google } = require('googleapis')
const http = require('http')
const { URL } = require('url')
const { shell } = require('electron')
const Store = require('electron-store')

const store = new Store({ encryptionKey: 'teli-plugin-enc-key-2024' })

const REDIRECT_PORT = 58080
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}/callback`
const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.email',
]

// ─── Credential Storage ───────────────────────────────────────────────────────
function saveCredentials(clientId, clientSecret) {
  store.set('clientId', clientId.trim())
  store.set('clientSecret', clientSecret.trim())
}

function getCredentials() {
  return {
    clientId: store.get('clientId', ''),
    clientSecret: store.get('clientSecret', ''),
    tokens: store.get('tokens', null),
    userEmail: store.get('userEmail', ''),
  }
}

// ─── OAuth2 Client Factory ────────────────────────────────────────────────────
function createOAuth2Client() {
  const { clientId, clientSecret, tokens } = getCredentials()
  if (!clientId || !clientSecret) return null

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI)
  if (tokens) {
    oauth2Client.setCredentials(tokens)
    // Auto-save refreshed tokens
    oauth2Client.on('tokens', (newTokens) => {
      const current = store.get('tokens', {})
      store.set('tokens', { ...current, ...newTokens })
    })
  }
  return oauth2Client
}

// ─── Connect (OAuth Flow) ─────────────────────────────────────────────────────
async function connect() {
  const { clientId, clientSecret } = getCredentials()
  if (!clientId || !clientSecret) {
    throw new Error('Client ID and Client Secret are required. Please enter them in OAuth Settings.')
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI)

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  })

  return new Promise((resolve, reject) => {
    let server = null

    const cleanup = () => { try { server?.close() } catch (_) {} }

    // Timeout after 5 minutes
    const timeout = setTimeout(() => {
      cleanup()
      reject(new Error('Authentication timed out after 5 minutes. Please try again.'))
    }, 5 * 60 * 1000)

    server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url, `http://localhost:${REDIRECT_PORT}`)
        const code = reqUrl.searchParams.get('code')
        const error = reqUrl.searchParams.get('error')

        if (error) {
          res.writeHead(200, { 'Content-Type': 'text/html' })
          res.end('<html><body style="font-family:sans-serif;text-align:center;padding:50px"><h2>❌ Authentication Failed</h2><p>You can close this tab.</p></body></html>')
          clearTimeout(timeout)
          cleanup()
          reject(new Error(`Google OAuth error: ${error}`))
          return
        }

        if (code) {
          res.writeHead(200, { 'Content-Type': 'text/html' })
          res.end('<html><body style="font-family:sans-serif;text-align:center;padding:50px"><h2>✅ Connected Successfully!</h2><p>You can close this tab and return to Teli Software Plugin.</p></body></html>')

          clearTimeout(timeout)
          cleanup()

          const { tokens } = await oauth2Client.getToken(code)
          oauth2Client.setCredentials(tokens)
          store.set('tokens', tokens)

          // Get user email
          const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client })
          const userInfo = await oauth2.userinfo.get()
          store.set('userEmail', userInfo.data.email)

          resolve({ tokens, email: userInfo.data.email })
        }
      } catch (err) {
        clearTimeout(timeout)
        cleanup()
        reject(err)
      }
    })

    server.on('error', (err) => {
      clearTimeout(timeout)
      reject(new Error(`Failed to start local auth server: ${err.message}`))
    })

    server.listen(REDIRECT_PORT, () => {
      shell.openExternal(authUrl)
    })
  })
}

// ─── Disconnect ────────────────────────────────────────────────────────────────
function disconnect() {
  store.delete('tokens')
  store.delete('userEmail')
}

function clearAll() {
  store.delete('clientId')
  store.delete('clientSecret')
  store.delete('tokens')
  store.delete('userEmail')
}

module.exports = { saveCredentials, getCredentials, createOAuth2Client, connect, disconnect, clearAll }
