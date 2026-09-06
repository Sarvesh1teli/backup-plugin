const { google } = require('googleapis')
const fs = require('fs')
const path = require('path')
const os = require('os')
const archiver = require('archiver')
const Store = require('electron-store')
const authService = require('./auth')

const store = new Store({ encryptionKey: 'teli-plugin-enc-key-2024' })

const FOLDER_NAME = 'Teli-Software-Plugin'

// ─── Drive Client Factory ──────────────────────────────────────────────────────
function getDriveClientForAccount(account) {
  const auth = authService.createOAuth2ClientForAccount(account)
  if (!auth) throw new Error(`Not authenticated for account: ${account.userEmail || account.label}`)
  return google.drive({ version: 'v3', auth })
}

// ─── Folder Management ─────────────────────────────────────────────────────────
async function getOrCreateRootFolder(drive) {
  const listRes = await drive.files.list({
    q: `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: 'files(id, name)',
    spaces: 'drive',
  })

  if (listRes.data.files.length > 0) {
    return listRes.data.files[0].id
  }

  const createRes = await drive.files.create({
    requestBody: {
      name: FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    },
    fields: 'id',
  })

  return createRes.data.id
}

async function createSubFolderOnDrive(drive, parentFolderId, folderName) {
  const createRes = await drive.files.create({
    requestBody: {
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentFolderId],
    },
    fields: 'id',
  })
  return createRes.data.id
}

// ─── Resolve Source Files ──────────────────────────────────────────────────────
function resolveFileFromFolder(folderPath) {
  if (!fs.existsSync(folderPath)) {
    throw new Error(`Source folder not found: ${folderPath}`)
  }

  const stat = fs.statSync(folderPath)
  if (!stat.isDirectory()) {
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

  files.sort((a, b) => fs.statSync(b.fullPath).mtimeMs - fs.statSync(a.fullPath).mtimeMs)
  return files[0].fullPath
}

function getAllFilesInFolder(folderPath) {
  if (!fs.existsSync(folderPath)) {
    throw new Error(`Source folder not found: ${folderPath}`)
  }

  const stat = fs.statSync(folderPath)
  if (!stat.isDirectory()) {
    return [{ name: path.basename(folderPath), fullPath: folderPath }]
  }

  const entries = fs.readdirSync(folderPath)
  return entries
    .map((name) => ({
      name,
      fullPath: path.join(folderPath, name),
    }))
    .filter(({ fullPath }) => fs.statSync(fullPath).isFile())
}

// ─── Zip Creation Utility ──────────────────────────────────────────────────────
async function createZipArchive(folderPath, timestampStr) {
  const folderName = path.basename(folderPath) || 'Backup'
  const tempZipPath = path.join(os.tmpdir(), `${folderName}_${timestampStr}.zip`)

  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(tempZipPath)
    const archive = archiver('zip', { zlib: { level: 9 } })

    output.on('close', () => resolve(tempZipPath))
    archive.on('error', (err) => reject(err))

    archive.pipe(output)

    const stat = fs.statSync(folderPath)
    if (stat.isDirectory()) {
      archive.directory(folderPath, false)
    } else {
      archive.file(folderPath, { name: path.basename(folderPath) })
    }

    archive.finalize()
  })
}

// ─── Core Upload Logic for One Account ────────────────────────────────────────
async function uploadToAccount(account, sourcePath, backupMode) {
  const drive = getDriveClientForAccount(account)
  const rootFolderId = await getOrCreateRootFolder(drive)

  const timestamp = new Date()
    .toISOString()
    .replace('T', '_')
    .replace(/:/g, '-')
    .split('.')[0]

  let uploadedItem = null

  if (backupMode === 'zip') {
    // Mode 1: Zip Archive
    const zipPath = await createZipArchive(sourcePath, timestamp)
    const zipStats = fs.statSync(zipPath)

    try {
      const uploadRes = await drive.files.create({
        requestBody: {
          name: path.basename(zipPath),
          parents: [rootFolderId],
        },
        media: {
          mimeType: 'application/zip',
          body: fs.createReadStream(zipPath),
        },
        fields: 'id, name, size, createdTime',
      })

      uploadedItem = {
        id: uploadRes.data.id,
        name: uploadRes.data.name,
        size: uploadRes.data.size || zipStats.size,
        createdTime: uploadRes.data.createdTime,
        accountEmail: account.userEmail,
      }
    } finally {
      // Clean up temp zip file on local machine
      try { fs.unlinkSync(zipPath) } catch (_) {}
    }
  } else if (backupMode === 'individual') {
    // Mode 2: All Files (Individual in Subfolder)
    const files = getAllFilesInFolder(sourcePath)
    if (files.length === 0) throw new Error('No files found to backup.')

    const subFolderName = `Backup_${timestamp}`
    const subFolderId = await createSubFolderOnDrive(drive, rootFolderId, subFolderName)

    let totalSize = 0
    for (const f of files) {
      const fStats = fs.statSync(f.fullPath)
      totalSize += fStats.size

      await drive.files.create({
        requestBody: {
          name: f.name,
          parents: [subFolderId],
        },
        media: {
          mimeType: 'application/octet-stream',
          body: fs.createReadStream(f.fullPath),
        },
        fields: 'id',
      })
    }

    uploadedItem = {
      id: subFolderId,
      name: `${subFolderName} (${files.length} files)`,
      size: totalSize,
      createdTime: new Date().toISOString(),
      accountEmail: account.userEmail,
    }
  } else {
    // Mode 3: Single File (Latest) - Default
    const filePath = resolveFileFromFolder(sourcePath)
    const ext = path.extname(filePath)
    const baseName = path.basename(filePath, ext)
    const backupName = `${baseName}_${timestamp}${ext}`

    const fileStats = fs.statSync(filePath)

    const uploadRes = await drive.files.create({
      requestBody: {
        name: backupName,
        parents: [rootFolderId],
      },
      media: {
        mimeType: 'application/octet-stream',
        body: fs.createReadStream(filePath),
      },
      fields: 'id, name, size, createdTime',
    })

    uploadedItem = {
      id: uploadRes.data.id,
      name: uploadRes.data.name,
      size: uploadRes.data.size || fileStats.size,
      createdTime: uploadRes.data.createdTime,
      accountEmail: account.userEmail,
    }
  }

  // Enforce retention policy for this account
  await enforceMaxBackups(drive, rootFolderId)

  return uploadedItem
}

// ─── Enforce Max Backups per Account ──────────────────────────────────────────
async function enforceMaxBackups(drive, folderId) {
  const maxBackups = store.get('keepBackups', 5)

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

// ─── Multi-Drive Master Upload Function ────────────────────────────────────────
async function uploadFile(sourcePath) {
  const accounts = authService.getAccounts()
  const activeAccounts = accounts.filter((a) => a.enabled && a.tokens)

  if (activeAccounts.length === 0) {
    throw new Error('No active Google Drive account connected. Please connect at least one account.')
  }

  const backupMode = store.get('backupMode', 'single')
  const results = []

  for (const account of activeAccounts) {
    try {
      console.log(`[Drive] Uploading to account: ${account.userEmail || account.label} (Mode: ${backupMode})`)
      const res = await uploadToAccount(account, sourcePath, backupMode)
      results.push(res)
    } catch (err) {
      console.error(`[Drive] Upload failed for account ${account.userEmail}:`, err.message)
      results.push({ accountEmail: account.userEmail, error: err.message, failed: true })
    }
  }

  const successful = results.filter((r) => !r.failed)
  if (successful.length === 0) {
    throw new Error(`Upload failed for all accounts: ${results.map((r) => r.error).join('; ')}`)
  }

  // Return primary upload result metadata for record keeping
  const primary = successful[0]
  return {
    id: primary.id,
    name: primary.name,
    size: primary.size,
    createdTime: primary.createdTime,
    accountsCount: successful.length,
  }
}

// ─── List Backups ──────────────────────────────────────────────────────────────
async function listBackups() {
  const accounts = authService.getAccounts()
  const activeAccount = accounts.find((a) => a.enabled && a.tokens) || accounts[0]
  if (!activeAccount) return []

  const drive = getDriveClientForAccount(activeAccount)
  const folderId = await getOrCreateRootFolder(drive)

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

// ─── Download File ─────────────────────────────────────────────────────────────
async function downloadFile(fileId, savePath) {
  const accounts = authService.getAccounts()
  const activeAccount = accounts.find((a) => a.enabled && a.tokens) || accounts[0]
  if (!activeAccount) throw new Error('No Google Drive account connected.')

  const drive = getDriveClientForAccount(activeAccount)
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
