import { useEffect, useMemo, useState } from 'react'
import { SavedPropertiesContext } from './SavedPropertiesContext'
import useAuth from '../hooks/useAuth'
import { getApiErrorMessage } from '../services/api'
import {
  deleteSavedProperty,
  listSavedProperties,
  saveProperty,
  toPropertyItem,
} from '../services/savedPropertyApi'

/**
 * The logged-in user's saved properties, shared by every page.
 * Loaded once per login: the server checks old ones against Yad2 on load,
 * so loading once also saves ReefAPI credits.
 */
export default function SavedPropertiesProvider({ children }) {
  const { user } = useAuth()
  const userId = user?._id

  // `userId` marks whose list this is, so a new login never shows the old one
  const [loaded, setLoaded] = useState({ userId: null, items: [], status: 'idle' })
  const [pendingIds, setPendingIds] = useState([])
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    if (!userId) return

    let active = true

    listSavedProperties()
      .then(items => {
        if (active) setLoaded({ userId, items, status: 'ready' })
      })
      .catch(err => {
        if (!active) return
        setLoaded({ userId, items: [], status: 'error' })
        setError(getApiErrorMessage(err))
      })

    return () => {
      active = false
    }
  }, [userId, reloadCount])

  const isCurrent = Boolean(userId) && loaded.userId === userId
  const items = useMemo(() => (isCurrent ? loaded.items : []), [isCurrent, loaded.items])
  const status = !userId ? 'idle' : isCurrent ? loaded.status : 'loading'

  const savedProperties = useMemo(() => items.map(toPropertyItem), [items])

  const updateItems = (change) => {
    setLoaded(current => ({ ...current, items: change(current.items) }))
  }

  const isSaved = (adId) =>
    pendingIds.includes(adId) || items.some(item => item.adId === adId)

  const isPending = (adId) => pendingIds.includes(adId)

  // Saves or removes a listing. The mark changes at once and is undone on failure.
  const toggleSaved = async (adId) => {
    if (!adId || pendingIds.includes(adId)) return

    setError('')
    setPendingIds(current => [...current, adId])
    const existing = items.find(item => item.adId === adId)

    try {
      if (existing) {
        updateItems(current => current.filter(item => item._id !== existing._id))
        try {
          await deleteSavedProperty(existing._id)
        } catch (err) {
          // Already deleted (e.g. in another tab): nothing to undo
          if (err.response?.status !== 404) {
            updateItems(current => [existing, ...current])
            throw err
          }
        }
      } else {
        const saved = await saveProperty(adId)
        updateItems(current => [saved, ...current.filter(item => item.adId !== adId)])
      }
    } catch (err) {
      if (err.response?.data?.code === 'CONFLICT') {
        // Saved already (e.g. in another tab): load the list again
        setReloadCount(count => count + 1)
      } else {
        setError(getApiErrorMessage(err, {
          LISTING_NOT_FOUND: 'המודעה לא נמצאה ביד 2, ולכן לא נשמרה.',
          SAVED_LIMIT_REACHED: 'ניתן לשמור עד 50 נכסים. להוספת נכס חדש יש להסיר נכס שמור.',
        }))
      }
    } finally {
      setPendingIds(current => current.filter(id => id !== adId))
    }
  }

  return (
    <SavedPropertiesContext.Provider
      value={{
        savedProperties,
        status,
        isSaved,
        isPending,
        toggleSaved,
        error,
        clearError: () => setError(''),
        reload: () => setReloadCount(count => count + 1),
      }}
    >
      {children}
    </SavedPropertiesContext.Provider>
  )
}
