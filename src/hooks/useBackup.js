import { useState, useEffect, useCallback } from 'react'

export function useBackup(onComplete) {
  const [isRunning, setIsRunning] = useState(false)

  useEffect(() => {
    window.electronAPI.onBackupProgress(() => setIsRunning(true))
    window.electronAPI.onBackupComplete((data) => {
      setIsRunning(false)
      onComplete?.(data)
    })
    return () => {
      window.electronAPI.removeAllListeners('backup:progress')
      window.electronAPI.removeAllListeners('backup:complete')
    }
  }, [onComplete])

  const runNow = useCallback(async () => {
    setIsRunning(true)
    try {
      return await window.electronAPI.runBackupNow()
    } finally {
      setIsRunning(false)
    }
  }, [])

  return { isRunning, runNow }
}
