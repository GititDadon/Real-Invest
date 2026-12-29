import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { getToken } from '../services/tokenStorage'
import {
  createDraft,
  completion as profileCompletion,
  MAX_CITIES,
  missingRequired,
  PROFILE_REQUIRED_EVENT,
} from '../components/profile/profileDraft'
import Notice from '../components/common/Notice'

import useAuth from '../hooks/useAuth'
import { getApiErrorMessage, UNAUTHORIZED_EVENT } from '../services/api'

import ProfileHeader from '../components/profile/ProfileHeader'
import FinancialDetails from '../components/profile/FinancialDetails'
import InvestmentGoals from '../components/profile/InvestmentGoals'
import RiskPreference from '../components/profile/RiskPreference'
import PreferredCities from '../components/profile/PreferredCities'

import '../styles/profile.css'

// Keep an unfinished draft across SPA navigation only, never in browser storage.
let unfinished

export default function InvestorProfile() {
  const { user, updateInvestorProfile, reloadUser, onBeforeLogout } = useAuth()
  const [draft] = useState(() => {
    const session = getToken()
    if (
      unfinished &&
      unfinished.owner === user._id &&
      unfinished.session === session &&
      unfinished.draft.pending()
    )
      return unfinished.draft
    return createDraft(
      user.investorProfile,
      (patch) => {
        if (!navigator.onLine) throw new Error('Offline')
        if (!session || session !== getToken())
          throw new Error('Session changed')
        return updateInvestorProfile(patch)
      },
      (err) =>
        !navigator.onLine
          ? 'אין חיבור לאינטרנט. השינויים יישמרו כשהחיבור יחזור. השאירו את הדף פתוח.'
          : err.response?.status === 409
            ? 'נתוני התקציב השתנו. בדקו שההון העצמי אינו גבוה מהתקציב.'
            : getApiErrorMessage(err),
      unfinished?.owner === user._id ? unfinished.draft.changes() : undefined,
      async () => {
        if (!session || session !== getToken()) throw new Error('Session changed')
        return (await reloadUser()).investorProfile
      },
    )
  })
  const {
    profile,
    status,
    error: saveError,
  } = useSyncExternalStore(draft.subscribe, draft.get)
  const isSaving = status === 'saving'
  const completion = profileCompletion(profile)
  const updateField = draft.edit
  const missing = missingRequired(user.investorProfile)
  const [startedLocked] = useState(() => missing.length > 0)
  const requiredRef = useRef(null)
  const [flash, setFlash] = useState(0)

  useEffect(() => {
    const session = getToken()
    unfinished = null
    function guard(event) {
      if (!draft.pending()) return
      event.preventDefault()
      event.returnValue = true
    }
    function reconnect() {
      if (draft.get().status === 'error') draft.flush()
    }
    function expired() {
      if (draft.pending()) unfinished = { owner: user._id, draft }
    }
    if (navigator.onLine && draft.get().error.includes('אין חיבור לאינטרנט')) reconnect()
    const offLogout = onBeforeLogout(() => draft.pending() && draft.settle())
    window.addEventListener(UNAUTHORIZED_EVENT, expired)
    window.addEventListener('online', reconnect)
    window.addEventListener('beforeunload', guard)
    return () => {
      offLogout()
      window.removeEventListener(UNAUTHORIZED_EVENT, expired)
      window.removeEventListener('online', reconnect)
      window.removeEventListener('beforeunload', guard)
      if (draft.pending() && session === getToken()) {
        const entry = { owner: user._id, session, draft }
        unfinished = entry
        if (draft.get().status === 'error') return
        draft.flush().then(() => {
          if (unfinished === entry && !draft.pending()) unfinished = null
        })
      }
    }
  }, [draft, user._id, onBeforeLogout])

  // A locked link in the top bar points at the missing fields
  useEffect(() => {
    function pointAtMissing() {
      requiredRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setFlash((count) => count + 1)
    }
    window.addEventListener(PROFILE_REQUIRED_EVENT, pointAtMissing)
    return () => window.removeEventListener(PROFILE_REQUIRED_EVENT, pointAtMissing)
  }, [])

  const toggleCity = (city) => {
    const cities = profile.preferredCities
    const adding = !cities.includes(city)
    if (adding && cities.length >= MAX_CITIES)
      return draft.warn(`אפשר לבחור עד ${MAX_CITIES} ערים מועדפות`)
    updateField(
      'preferredCities',
      adding ? [...cities, city] : cities.filter((c) => c !== city),
    )
  }

  return (
    <section className="investor-profile">
      <form onSubmit={(event) => event.preventDefault()} noValidate>
        <div className="pf-header">
          <h1>פרופיל המשקיע שלי</h1>

          <p>
            השינויים נשמרים אוטומטית. שדות עם * הם חובה, ושאר השדות משפרים את
            ההתאמה.
          </p>

          <div className="profile-feedback" role={saveError ? 'alert' : 'status'}>
            {saveError ? (
              <div className="profile-error">
                {saveError}
                {status === 'error' && (
                  <button type="button" onClick={draft.flush}>
                    ניסיון נוסף
                  </button>
                )}
              </div>
            ) : (
              status !== 'idle' && (
                <div
                  className={
                    status === 'saved' ? 'profile-success' : 'profile-pending'
                  }
                >
                  {isSaving
                    ? 'שומרים…'
                    : status === 'saved'
                      ? 'השינויים נשמרו'
                      : 'שינויים ממתינים לשמירה אוטומטית'}
                </div>
              )
            )}
          </div>
        </div>

        {/* Saved values decide: the other pages open once these are stored */}
        <div className="profile-required" role="status" ref={requiredRef}>
          {missing.length > 0 ? (
            <Notice
              key={flash}
              tone="warning"
              titleAs="h2"
              className={flash ? 'is-flash' : ''}
              title="כדי להמשיך לשאר האתר יש למלא את שדות החובה"
            >
              חסר: {missing.join(', ')}
            </Notice>
          ) : (
            startedLocked && (
              <Notice
                tone="success"
                titleAs="h2"
                title="הפרופיל מוכן"
                extra={
                  <Link to="/dashboard" className="btn btn-primary">
                    לדשבורד
                  </Link>
                }
              >
                שדות החובה נשמרו. אפשר להמשיך לשאר האתר.
              </Notice>
            )
          )}
        </div>

        {/* One card: who on top, then every section, divided by fine lines */}
        <div className="pf-sheet">
          <ProfileHeader user={user} completion={completion} />

          <FinancialDetails profile={profile} onChange={updateField} />

          <InvestmentGoals
            goal={profile.investmentGoal}
            onChange={updateField}
          />

          <RiskPreference
            risk={profile.riskTolerance}
            investmentYears={profile.investmentYears}
            onChange={updateField}
          />

          <PreferredCities
            selectedCities={profile.preferredCities}
            onToggle={toggleCity}
            onClear={() => updateField('preferredCities', [])}
          />
        </div>
      </form>
    </section>
  )
}
