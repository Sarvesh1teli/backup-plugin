const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  // ── Settings ──────────────────────────────────────────────────────────────
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),

  // ── Folder Dialog ──────────────────────────────────────────────────────────
  openFolderDialog: () => ipcRenderer.invoke('dialog:openFolder'),

  // ── Multi-Account Auth ─────────────────────────────────────────────────────
  getAccounts: () => ipcRenderer.invoke('auth:getAccounts'),
  saveAccountCredentials: (data) => ipcRenderer.invoke('auth:saveAccountCredentials', data),
  toggleAccount: (data) => ipcRenderer.invoke('auth:toggleAccount', data),
  removeAccount: (accountId) => ipcRenderer.invoke('auth:removeAccount', accountId),
  connectAccount: (accountId) => ipcRenderer.invoke('auth:connectAccount', accountId),

  // Legacy single-account aliases for fallback compatibility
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

  // ── Admin: Google Drive OAuth Configuration ────────────────────────────────
  adminGetOAuth:   ()          => ipcRenderer.invoke('adminSettings:getOAuth'),
  adminSaveOAuth:  (data)      => ipcRenderer.invoke('adminSettings:saveOAuth', data),
  adminClearOAuth: ()          => ipcRenderer.invoke('adminSettings:clearOAuth'),
  adminTestOAuth:  ()          => ipcRenderer.invoke('adminSettings:testOAuth'),

  // ── Subscription ───────────────────────────────────────────────────────────
  getSubscription:    ()                 => ipcRenderer.invoke('subscription:get'),
  updateSubscription: (data)             => ipcRenderer.invoke('subscription:update', data),
  verifySuperAdmin:   (username, password) => ipcRenderer.invoke('subscription:verifySuperAdmin', { username, password }),

  // ── Events (main → renderer) ───────────────────────────────────────────────
  onBackupProgress: (callback) => {
    ipcRenderer.on('backup:progress', (_, data) => callback(data))
  },
  onBackupComplete: (callback) => {
    ipcRenderer.on('backup:complete', (_, data) => callback(data))
  },
  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel),
})
