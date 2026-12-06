export function loadPersistent(key, fallback) {
    try {
        const raw = localStorage.getItem(key)
        if (raw === null) return fallback
        return JSON.parse(raw)
    } catch {
        return fallback
    }
}

export function savePersistent(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value))
        window.dispatchEvent(new CustomEvent('green-world-storage', { detail: { key, value } }))
        return true
    } catch {
        return false
    }
}

export function onPersistentChange(key, callback) {
    const handleStorage = (event) => {
        if (event.key === key) callback(loadPersistent(key, null))
    }
    const handleCustom = (event) => {
        if (event.detail?.key === key) callback(event.detail.value)
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener('green-world-storage', handleCustom)
    return () => {
        window.removeEventListener('storage', handleStorage)
        window.removeEventListener('green-world-storage', handleCustom)
    }
}
