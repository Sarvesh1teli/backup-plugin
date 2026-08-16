const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  // ── Settings ──────────────────────────────────────────────────────────────
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),

  // ── Folder Dialog ──────────────────────────────────────────────────────────
  openFolderDialog: () => ipcRenderer.invoke('dialog:openFolder'),

  // ── Auth ───────────────────────────────────────────────────────────────────
  saveCredentials: (credentials) => ipcRenderer.invoke('auth:saveCredentials', credentials),
  connectGoogle: () => ipcRenderer.invoke('auth:connect'),
  disconnectGoogle: () => ipcRenderer.invoke('auth:disconnect'),
  clearAuthAll: () => ipcRenderer.invoke('auth:clearAll'),
  getAuthStatus: () => ipcRenderer.invoke('auth:getStatus'),

  // ── Backup ─────────────────────────────────────────────────────────────────
  runBackupNow: () => ipcRenderer.invoke('backup:runNow'),

  // ── Drive ──────────────────────────────────────────────────────────────────
  listBackups: () => ipcRenderer.invoke('drive:listBackups'),
  downloadBackup: (fileId, fileName) => ipcRenderer.invoke('drive:download', { fileId, fileName }),

  // ── Events (main → renderer) ───────────────────────────────────────────────
  onBackupProgress: (callback) => {
    ipcRenderer.on('backup:progress', (_, data) => callback(data))
  },
  onBackupComplete: (callback) => {
    ipcRenderer.on('backup:complete', (_, data) => callback(data))
  },
  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel),
})
