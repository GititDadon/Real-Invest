import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { getToken } from '../services/tokenStorage'
import {
  createDraft,
  completion as profileCompletion,
  MAX_CITIES,
  missingRequired,
  PROFILE_REQUIRED_EVENT,
  validationError,
} from '../components/profile/profileDraft'
import Notice, { NoticeLine } from '../components/common/Notice'
import { Loader2 } from 'lucide-react'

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
  // The field changed last: the save line and any error show under it
  const [lastChange, setLastChange] = useState(null)
  const updateField = (key, value) => {
    setLastChange(key)
    draft.edit(key, value)
  }
  const missing = missingRequired(user.investorProfile)
  const requiredRef = useRef(null)

  // The profile always opens at the top of the page: from the top nav or the
  // account menu, after a redirect, on the way back from another page, and
  // on a click on its own link (a new location key), as the dashboard does
  const { key: locationKey } = useLocation()
  useLayoutEffect(() => {
    // instant: the site scrolls smoothly (global.css), which would show the jump
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [locationKey])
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

  // A profile saved in another tab: the fields not changed here show it;
  // a field with an unsaved change here keeps that change
  useEffect(() => {
    draft.sync(user.investorProfile)
  }, [draft, user.investorProfile])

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
    setLastChange('preferredCities')
    const cities = profile.preferredCities
    const adding = !cities.includes(city)
    if (adding && cities.length >= MAX_CITIES)
      return draft.warn(`אפשר לבחור עד ${MAX_CITIES} ערים מועדפות`)
    updateField(
      'preferredCities',
      adding ? [...cities, city] : cities.filter((c) => c !== city),
    )
  }

  // A value that cannot be saved (e.g. equity above the budget): trying
  // again cannot help, so its error has no refresh icon and marks its field
  const invalidValue = Boolean(saveError && validationError(profile))
  const invalidField = invalidValue ? lastChange : null

  // Autosave line: orange with a spinner while waiting or saving, green
  // when saved (fades out); an error is a red message, with the refresh
  // icon when the save itself failed. It shows under the field changed
  // last, as on the analysis page (docs/MESSAGES_DESIGN.md).
  const feedback = (saveError || status !== 'idle') && (
    <div
      className={`profile-feedback${lastChange ? ' is-field' : ''}`}
      role={saveError ? 'alert' : 'status'}
    >
      {saveError ? (
        <Notice
          tone="error"
          className="profile-error"
          onRetry={status === 'error' && !invalidValue ? draft.flush : undefined}
        >
          {saveError}
        </Notice>
      ) : status === 'saved' ? (
        <NoticeLine tone="success" key="saved" className="profile-save-line is-saved">
          השינויים נשמרו
        </NoticeLine>
      ) : (
        <NoticeLine tone="warning" className="profile-save-line">
          <Loader2 className="animate-spin" size={14} aria-hidden="true" />
          <span>{isSaving ? 'שומרים…' : 'שינויים ממתינים לשמירה אוטומטית'}</span>
        </NoticeLine>
      )}
    </div>
  )
  const messages = lastChange && feedback ? { [lastChange]: feedback } : {}

  return (
    <section className="investor-profile">
      <form onSubmit={(event) => event.preventDefault()} noValidate>
        <div className="pf-header">
          <h1>פרופיל המשקיע שלי</h1>

          <p>
            השינויים נשמרים אוטומטית. שדות עם * הם חובה, ושאר השדות משפרים את
            ההתאמה.
          </p>

          {/* A save the user did not start (e.g. after the connection came
              back) has no field of its own: its line shows here */}
          {!lastChange && feedback}
        </div>

        {/* Saved values decide: the other pages open once these are stored.
            The message goes away as soon as they are. */}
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
          ) : null}
        </div>

        {/* One card: who on top, then every section, divided by fine lines */}
        <div className="pf-sheet">
          <ProfileHeader user={user} completion={completion} />

          <FinancialDetails
            profile={profile}
            onChange={updateField}
            messages={messages}
            invalidField={invalidField}
          />

          <InvestmentGoals
            goal={profile.investmentGoal}
            onChange={updateField}
            message={messages.investmentGoal}
          />

          <RiskPreference
            risk={profile.riskTolerance}
            investmentYears={profile.investmentYears}
            onChange={updateField}
            messages={messages}
          />

          <PreferredCities
            selectedCities={profile.preferredCities}
            onToggle={toggleCity}
            onClear={() => updateField('preferredCities', [])}
            message={messages.preferredCities}
          />
        </div>
      </form>
    </section>
  )
}
