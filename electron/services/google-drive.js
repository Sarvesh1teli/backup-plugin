const { google } = require('googleapis')
const fs = require('fs')
const path = require('path')
const Store = require('electron-store')
const authService = require('./auth')

const store = new Store({ encryptionKey: 'teli-plugin-enc-key-2024' })

const FOLDER_NAME = 'Teli-Software-Plugin'

// ─── Drive Client ──────────────────────────────────────────────────────────────
function getDriveClient() {
  const auth = authService.createOAuth2Client()
  if (!auth) throw new Error('Not authenticated. Please connect Google Drive first.')
  return google.drive({ version: 'v3', auth })
}

// ─── Folder Management ─────────────────────────────────────────────────────────
async function getOrCreateFolder(drive) {
  // Check if folder exists
  const listRes = await drive.files.list({
    q: `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: 'files(id, name)',
    spaces: 'drive',
  })

  if (listRes.data.files.length > 0) {
    return listRes.data.files[0].id
  }

  // Create folder
  const createRes = await drive.files.create({
    requestBody: {
      name: FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    },
    fields: 'id',
  })

  return createRes.data.id
}

// ─── Resolve File From Folder ──────────────────────────────────────────────────
/**
 * Given a folder path, finds the file to backup.
 * - If 1 file in folder → uses it
 * - If multiple files   → uses the most recently modified one
 * - If 0 files          → throws error
 */
function resolveFileFromFolder(folderPath) {
  if (!fs.existsSync(folderPath)) {
    throw new Error(`Source folder not found: ${folderPath}`)
  }

  const stat = fs.statSync(folderPath)
  if (!stat.isDirectory()) {
    // If user somehow stored a file path instead of folder, use it directly
    return folderPath
  }

  const entries = fs.readdirSync(folderPath)
  const files = entries
    .map((name) => ({
      name,
      fullPath: path.join(folderPath, name),
    }))
    .filter(({ fullPath }) => fs.statSync(fullPath).isFile())

  if (files.length === 0) {
    throw new Error(`No files found in folder: ${folderPath}`)
  }

  if (files.length === 1) {
    return files[0].fullPath
  }

  // Multiple files → pick most recently modified
  files.sort((a, b) => {
    return fs.statSync(b.fullPath).mtimeMs - fs.statSync(a.fullPath).mtimeMs
  })

  console.log(`[Drive] Multiple files found — using most recently modified: ${files[0].name}`)
  return files[0].fullPath
}

// ─── Upload ────────────────────────────────────────────────────────────────────
async function uploadFile(folderPath) {
  // Auto-resolve which file to upload from the folder
  const filePath = resolveFileFromFolder(folderPath)

  const drive = getDriveClient()
  const folderId = await getOrCreateFolder(drive)

  const ext = path.extname(filePath)
  const baseName = path.basename(filePath, ext)
  const timestamp = new Date()
    .toISOString()
    .replace('T', '_')
    .replace(/:/g, '-')
    .split('.')[0]
  const backupName = `${baseName}_${timestamp}${ext}`

  const fileStats = fs.statSync(filePath)
  const fileSize = fileStats.size

  const uploadRes = await drive.files.create({
    requestBody: {
      name: backupName,
      parents: [folderId],
    },
    media: {
      mimeType: 'application/octet-stream',
      body: fs.createReadStream(filePath),
    },
    fields: 'id, name, size, createdTime',
  })

  // Enforce max 3 backups — delete oldest beyond limit
  await enforceMaxBackups(drive, folderId)

  return {
    id: uploadRes.data.id,
    name: uploadRes.data.name,
    size: uploadRes.data.size || fileSize,
    createdTime: uploadRes.data.createdTime,
  }
}

// ─── Enforce Max Backups ───────────────────────────────────────────────────────
async function enforceMaxBackups(drive, folderId) {
  const maxBackups = store.get('keepBackups', 5) // respect user setting

  const listRes = await drive.files.list({
    q: `'${folderId}' in parents and trashed=false`,
    orderBy: 'createdTime asc',
    fields: 'files(id, name, createdTime)',
    spaces: 'drive',
  })

  const files = listRes.data.files
  if (files.length > maxBackups) {
    const toDelete = files.slice(0, files.length - maxBackups)
    for (const file of toDelete) {
      await drive.files.delete({ fileId: file.id })
    }
  }
}

// ─── List Backups ──────────────────────────────────────────────────────────────
async function listBackups() {
  const drive = getDriveClient()
  const folderId = await getOrCreateFolder(drive)

  const listRes = await drive.files.list({
    q: `'${folderId}' in parents and trashed=false`,
    orderBy: 'createdTime desc',
    fields: 'files(id, name, size, createdTime)',
    spaces: 'drive',
  })

  return listRes.data.files.map((f) => ({
    id: f.id,
    name: f.name,
    size: parseInt(f.size || '0', 10),
    createdTime: f.createdTime,
    status: 'success',
  }))
}

// ─── Download ──────────────────────────────────────────────────────────────────
async function downloadFile(fileId, savePath) {
  const drive = getDriveClient()

  const dest = fs.createWriteStream(savePath)
  const res = await drive.files.get(
    { fileId, alt: 'media' },
    { responseType: 'stream' }
  )

  return new Promise((resolve, reject) => {
    res.data
      .on('error', (err) => { dest.destroy(); reject(err) })
      .pipe(dest)
      .on('error', reject)
      .on('finish', resolve)
  })
}

module.exports = { uploadFile, listBackups, downloadFile }
