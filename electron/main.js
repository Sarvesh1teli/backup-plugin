const { app, BrowserWindow, ipcMain, Tray, Menu, dialog, nativeImage } = require('electron')
const path = require('path')
const Store = require('electron-store')
const authService = require('./services/auth')
const driveService = require('./services/google-drive')
const schedulerService = require('./services/scheduler')
const subscriptionService = require('./services/subscription')

const store = new Store({ encryptionKey: 'teli-plugin-enc-key-2024' })

// Isolate app name and user data directory so it never conflicts with School ERP or other Electron apps
app.name = 'teli-software-plugin'
app.setPath('userData', path.join(app.getPath('appData'), 'teli-software-plugin'))

// Prevent GPU disk cache lock issues on Windows
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')

// Ensure single running instance of THIS app
const gotTheLock = app.requestSingleInstanceLock()
if (!gotTheLock) {
  app.quit()
}

let mainWindow = null
let tray = null
const isDev = process.argv.includes('--dev')

// ─── Window ───────────────────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 980,
    height: 760,
    minWidth: 840,
    minHeight: 640,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'Teli Software Plugin',
    show: false,
    backgroundColor: '#F8FAFC',
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:3131')
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.once('ready-to-show', () => mainWindow.show())

  mainWindow.on('close', (e) => {
    if (!app.isQuiting) {
      e.preventDefault()
      mainWindow.hide()
    }
  })
}

// ─── System Tray ─────────────────────────────────────────────────────────────
function createTray() {
  try {
    const iconPath = path.join(__dirname, '../assets/tray-icon.png')
    let icon = nativeImage.createFromPath(iconPath)
    if (icon.isEmpty()) {
      icon = nativeImage.createEmpty()
    }
    tray = new Tray(icon.resize({ width: 16, height: 16 }))
  } catch {
    tray = new Tray(nativeImage.createEmpty())
  }

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open Teli Software Plugin',
      click: () => { mainWindow?.show(); mainWindow?.focus() },
    },
    { type: 'separator' },
    {
      label: 'Run Backup Now',
      click: () => runBackupNow(),
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.isQuiting = true
        app.quit()
      },
    },
  ])

  tray.setContextMenu(contextMenu)
  tray.setToolTip('Teli Software Plugin — Backup Manager')
  tray.on('click', () => { mainWindow?.show(); mainWindow?.focus() })
}

// ─── Backup Runner ────────────────────────────────────────────────────────────
async function runBackupNow() {
  const filePath = store.get('sourceFilePath', '')
  if (!filePath) {
    return { success: false, error: 'No source folder configured. Please pick a folder first.' }
  }

  mainWindow?.webContents.send('backup:progress', { status: 'uploading' })

  try {
    const result = await driveService.uploadFile(filePath)
    const backupRecord = {
      time: new Date().toISOString(),
      size: result.size || 0,
      status: 'success',
      name: result.name,
      fileId: result.id,
      accountsCount: result.accountsCount || 1,
    }
    store.set('lastBackup', backupRecord)
    mainWindow?.webContents.send('backup:complete', { success: true, backup: backupRecord })
    return { success: true, backup: backupRecord }
  } catch (err) {
    const backupRecord = {
      time: new Date().toISOString(),
      status: 'failed',
      error: err.message,
    }
    store.set('lastBackup', backupRecord)
    mainWindow?.webContents.send('backup:complete', { success: false, error: err.message, backup: backupRecord })
    return { success: false, error: err.message }
  }
}

// ─── IPC Handlers ─────────────────────────────────────────────────────────────
function setupIPC() {
  // Settings
  ipcMain.handle('settings:get', () => ({
    sourceFilePath: store.get('sourceFilePath', ''),
    backupTime: store.get('backupTime', '10:00'),
    autoBackupEnabled: store.get('autoBackupEnabled', false),
    googleDriveEnabled: store.get('googleDriveEnabled', true),
    keepBackups: store.get('keepBackups', 5),
    backupMode: store.get('backupMode', 'single'),
    lastBackup: store.get('lastBackup', null),
  }))

  ipcMain.handle('settings:save', async (_, settings) => {
    try {
      Object.entries(settings).forEach(([k, v]) => store.set(k, v))

      // Handle auto-launch using Electron's native API
      try {
        const isEnabled = settings.autoBackupEnabled ?? store.get('autoBackupEnabled', false)
        if (app.isPackaged) {
          app.setLoginItemSettings({
            openAtLogin: isEnabled,
            path: app.getPath('exe'),
          })
        }
        // Remove legacy dev auto-launch entry if present
        try {
          const AutoLaunch = require('auto-launch')
          const al = new AutoLaunch({ name: 'Teli Software Plugin' })
          al.disable()
        } catch (_) {}
      } catch (alErr) {
        console.warn('Auto-launch setup error:', alErr.message)
      }

      // Update scheduler
      const autoEnabled = settings.autoBackupEnabled ?? store.get('autoBackupEnabled', false)
      const time = settings.backupTime ?? store.get('backupTime', '10:00')

      if (autoEnabled) {
        schedulerService.scheduleBackup(time, (result) => {
          mainWindow?.webContents.send('backup:complete', result)
        })
      } else {
        schedulerService.stopSchedule()
      }

      return { success: true }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  // Folder picker
  ipcMain.handle('dialog:openFolder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select folder to backup from',
      properties: ['openDirectory'],
    })
    return result.canceled ? null : result.filePaths[0]
  })

  // Multi-Account Auth Handlers
  ipcMain.handle('auth:getAccounts', () => {
    return authService.getAccounts()
  })

  ipcMain.handle('auth:saveAccountCredentials', (_, { accountId, label, clientId, clientSecret }) => {
    const accounts = authService.saveAccountCredentials(accountId, label, clientId, clientSecret)
    return { success: true, accounts }
  })

  ipcMain.handle('auth:toggleAccount', (_, { accountId, enabled }) => {
    const accounts = authService.toggleAccount(accountId, enabled)
    return { success: true, accounts }
  })

  ipcMain.handle('auth:removeAccount', (_, accountId) => {
    const accounts = authService.removeAccount(accountId)
    return { success: true, accounts }
  })

  ipcMain.handle('auth:connectAccount', async (_, accountId) => {
    try {
      const result = await authService.connectAccount(accountId)
      return { success: true, email: result.email, accountId: result.accountId }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  // Legacy single-account compatibility fallbacks
  ipcMain.handle('auth:saveCredentials', (_, { clientId, clientSecret }) => {
    const accounts = authService.getAccounts()
    const primaryId = accounts[0]?.id || 'acc_default'
    authService.saveAccountCredentials(primaryId, 'Primary Drive Account', clientId, clientSecret)
    return { success: true }
  })

  ipcMain.handle('auth:connect', async () => {
    const accounts = authService.getAccounts()
    const primaryId = accounts[0]?.id || 'acc_default'
    try {
      const result = await authService.connectAccount(primaryId)
      return { success: true, email: result.email }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('auth:disconnect', () => {
    const accounts = authService.getAccounts()
    if (accounts[0]) {
      accounts[0].tokens = null
      accounts[0].userEmail = ''
      store.set('accounts', accounts)
    }
    return { success: true }
  })

  ipcMain.handle('auth:clearAll', () => {
    store.delete('accounts')
    store.delete('clientId')
    store.delete('clientSecret')
    store.delete('tokens')
    store.delete('userEmail')
    return { success: true }
  })

  ipcMain.handle('auth:getStatus', () => {
    const accounts = authService.getAccounts()
    const primary  = accounts.find((a) => a.enabled && a.tokens) || accounts[0] || {}
    const { clientId } = authService.getOAuthCredentials()
    return {
      connected:     !!(primary.tokens && primary.userEmail),
      email:         primary.userEmail || null,
      hasCredentials: !!clientId,
      driveFolder:   'Teli-Software-Plugin',
      accountsCount: accounts.length,
    }
  })

  // ── Admin: Google Drive OAuth Configuration ──────────────────────────────
  ipcMain.handle('adminSettings:getOAuth', () => {
    return authService.getAdminOAuthConfig()
  })

  ipcMain.handle('adminSettings:saveOAuth', (_, { clientId, clientSecret, redirectUri }) => {
    try {
      const result = authService.saveAdminOAuthConfig({ clientId, clientSecret, redirectUri })
      return { success: true, config: result }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('adminSettings:clearOAuth', () => {
    try {
      const result = authService.clearAdminOAuthConfig()
      return { success: true, config: result }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('adminSettings:testOAuth', async () => {
    try {
      const { clientId, clientSecret } = authService.getOAuthCredentials()
      if (!clientId || !clientSecret) {
        return { success: false, error: 'No credentials configured.' }
      }
      // Verify credentials are valid by generating an auth URL — if they're malformed, googleapis will throw
      const { google } = require('googleapis')
      const client = new google.auth.OAuth2(clientId, clientSecret, `http://localhost:58080/callback`)
      const url    = client.generateAuthUrl({ access_type: 'offline', scope: ['https://www.googleapis.com/auth/drive.file'] })
      return { success: true, message: 'Credentials valid — OAuth URL generated successfully.', authUrl: url }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  // Backup
  ipcMain.handle('backup:runNow', async () => runBackupNow())

  // Drive list
  ipcMain.handle('drive:listBackups', async () => {
    try {
      const files = await driveService.listBackups()
      return { success: true, files }
    } catch (err) {
      return { success: false, error: err.message, files: [] }
    }
  })

  // Drive download
  ipcMain.handle('drive:download', async (_, { fileId, fileName }) => {
    try {
      const saveResult = await dialog.showSaveDialog(mainWindow, {
        defaultPath: fileName,
        title: 'Save backup file',
      })
      if (saveResult.canceled) return { success: false, canceled: true }
      await driveService.downloadFile(fileId, saveResult.filePath)
      return { success: true, path: saveResult.filePath }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  // ── Subscription Handlers ──────────────────────────────────────────────────
  ipcMain.handle('subscription:get', () => {
    return subscriptionService.getSubscription()
  })

  ipcMain.handle('subscription:update', (_, { newEndDate, password }) => {
    try {
      const updated = subscriptionService.updateSubscription(newEndDate, password)
      return { success: true, subscription: updated }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('subscription:verifySuperAdmin', (_, { username, password }) => {
    return subscriptionService.verifySuperAdmin(username, password)
  })
}

// ─── App Lifecycle ────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  subscriptionService.initSubscription()
  createWindow()
  createTray()
  setupIPC()

  if (store.get('autoBackupEnabled') && store.get('backupTime')) {
    schedulerService.scheduleBackup(store.get('backupTime'), (result) => {
      mainWindow?.webContents.send('backup:complete', result)
    })
  }
})

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }
})

app.on('window-all-closed', () => {})

app.on('before-quit', () => {
  app.isQuiting = true
  tray?.destroy()
})

app.on('activate', () => {
  mainWindow?.show()
})
