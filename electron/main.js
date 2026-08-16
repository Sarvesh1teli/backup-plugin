const { app, BrowserWindow, ipcMain, Tray, Menu, dialog, shell, nativeImage } = require('electron')
const path = require('path')
const Store = require('electron-store')
const authService = require('./services/auth')
const driveService = require('./services/google-drive')
const schedulerService = require('./services/scheduler')

const store = new Store({ encryptionKey: 'teli-plugin-enc-key-2024' })

let mainWindow = null
let tray = null
const isDev = process.argv.includes('--dev')

// ─── Window ───────────────────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 960,
    height: 720,
    minWidth: 820,
    minHeight: 620,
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
    // mainWindow.webContents.openDevTools() // Uncomment for debugging
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.once('ready-to-show', () => mainWindow.show())

  // Minimize to tray instead of closing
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
    return { success: false, error: 'No source file configured. Please pick a file first.' }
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
    lastBackup: store.get('lastBackup', null),
  }))

  ipcMain.handle('settings:save', async (_, settings) => {
    try {
      Object.entries(settings).forEach(([k, v]) => store.set(k, v))

      // Handle auto-launch
      try {
        const AutoLaunch = require('auto-launch')
        const al = new AutoLaunch({ name: 'Teli Software Plugin' })
        const isEnabled = settings.autoBackupEnabled ?? store.get('autoBackupEnabled', false)
        if (isEnabled) {
          await al.enable()
        } else {
          await al.disable()
        }
      } catch (alErr) {
        console.warn('Auto-launch error:', alErr.message)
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

  // Folder picker (replaces file picker)
  ipcMain.handle('dialog:openFolder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select folder to backup from',
      properties: ['openDirectory'],
    })
    return result.canceled ? null : result.filePaths[0]
  })

  // Auth
  ipcMain.handle('auth:saveCredentials', (_, { clientId, clientSecret }) => {
    authService.saveCredentials(clientId, clientSecret)
    return { success: true }
  })

  ipcMain.handle('auth:connect', async () => {
    try {
      const result = await authService.connect()
      return { success: true, email: result.email }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('auth:disconnect', () => {
    authService.disconnect()
    return { success: true }
  })

  ipcMain.handle('auth:clearAll', () => {
    authService.clearAll()
    return { success: true }
  })

  ipcMain.handle('auth:getStatus', () => {
    const { tokens, userEmail, clientId, clientSecret } = authService.getCredentials()
    return {
      connected: !!(tokens && userEmail),
      email: userEmail || null,
      hasCredentials: !!(clientId && clientSecret),
      driveFolder: 'Teli-Software-Plugin',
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
}

// ─── App Lifecycle ────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow()
  createTray()
  setupIPC()

  // Resume cron if was enabled before quit
  if (store.get('autoBackupEnabled') && store.get('backupTime')) {
    schedulerService.scheduleBackup(store.get('backupTime'), (result) => {
      mainWindow?.webContents.send('backup:complete', result)
    })
  }
})

app.on('window-all-closed', () => {
  // Intentionally keep running in tray
})

app.on('before-quit', () => {
  app.isQuiting = true
  tray?.destroy()
})

app.on('activate', () => {
  mainWindow?.show()
})
