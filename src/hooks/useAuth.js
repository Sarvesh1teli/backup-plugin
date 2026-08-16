import { useState, useEffect, useCallback } from 'react'

export function useAuth() {
  const [authStatus, setAuthStatus] = useState({
    connected: false,
    email: null,
    hasCredentials: false,
    driveFolder: 'Teli-Software-Plugin',
  })
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const status = await window.electronAPI.getAuthStatus()
      setAuthStatus(status)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  const saveCredentials = useCallback(async (clientId, clientSecret) => {
    return await window.electronAPI.saveCredentials({ clientId, clientSecret })
  }, [])

  const connect = useCallback(async () => {
    const result = await window.electronAPI.connectGoogle()
    if (result.success) await refresh()
    return result
  }, [refresh])

  const disconnect = useCallback(async () => {
    await window.electronAPI.disconnectGoogle()
    await refresh()
  }, [refresh])

  const clearAll = useCallback(async () => {
    await window.electronAPI.clearAuthAll()
    await refresh()
  }, [refresh])

  return { authStatus, loading, refresh, saveCredentials, connect, disconnect, clearAll }
}
