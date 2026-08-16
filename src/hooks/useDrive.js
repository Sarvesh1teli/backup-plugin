import { useState, useCallback } from 'react'

export function useDrive() {
  const [backups, setBackups] = useState([])
  const [loadingList, setLoadingList] = useState(false)
  const [downloadingId, setDownloadingId] = useState(null)

  const fetchBackups = useCallback(async () => {
    setLoadingList(true)
    try {
      const result = await window.electronAPI.listBackups()
      if (result.success) {
        setBackups(result.files)
      }
      return result
    } finally {
      setLoadingList(false)
    }
  }, [])

  const downloadBackup = useCallback(async (fileId, fileName) => {
    setDownloadingId(fileId)
    try {
      return await window.electronAPI.downloadBackup(fileId, fileName)
    } finally {
      setDownloadingId(null)
    }
  }, [])

  return { backups, loadingList, downloadingId, fetchBackups, setBackups }
}
