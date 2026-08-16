import { useState, useEffect, useCallback } from 'react'

export function useSettings() {
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const s = await window.electronAPI.getSettings()
      setSettings(s)
    } catch (err) {
      console.error('useSettings load error:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const save = useCallback(async (updates) => {
    const result = await window.electronAPI.saveSettings(updates)
    if (result.success) {
      setSettings((prev) => ({ ...prev, ...updates }))
    }
    return result
  }, [])

  return { settings, loading, save, reload: load, setSettings }
}
