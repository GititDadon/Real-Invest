import { useEffect, useState, useSyncExternalStore } from 'react'
import { getToken } from '../services/tokenStorage'
import {
  createDraft,
  completion as profileCompletion,
  MAX_CITIES,
} from '../components/profile/profileDraft'
import { Loader2, Save } from 'lucide-react'

import useAuth from '../hooks/useAuth'
import { getApiErrorMessage } from '../services/api'

import ProfileHeader from '../components/profile/ProfileHeader'
import FinancialDetails from '../components/profile/FinancialDetails'
import InvestmentGoals from '../components/profile/InvestmentGoals'
import RiskPreference from '../components/profile/RiskPreference'
import PreferredCities from '../components/profile/PreferredCities'

import '../styles/profile.css'

// Keep an unfinished draft across SPA navigation only, never in browser storage.
let unfinished

export default function InvestorProfile() {
  const { user, updateInvestorProfile } = useAuth()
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
        if (session !== getToken()) throw new Error('Session changed')
        return updateInvestorProfile(patch)
      },
      (err) =>
        err.response?.status === 409
          ? 'נתוני התקציב השתנו. בדקו שההון העצמי אינו גבוה מהתקציב.'
          : getApiErrorMessage(err),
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

  useEffect(() => {
    const session = getToken()
    unfinished = null
    function guard(event) {
      if (!draft.pending()) return
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', guard)
    return () => {
      window.removeEventListener('beforeunload', guard)
      if (draft.pending() && session === getToken()) {
        const entry = { owner: user._id, session, draft }
        unfinished = entry
        draft.flush().then(() => {
          if (unfinished === entry && !draft.pending()) unfinished = null
        })
      }
    }
  }, [draft, user._id])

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

  const handleSave = (event) => {
    event.preventDefault()
    draft.flush()
  }

  return (
    <section className="investor-profile">
      <form onSubmit={handleSave} noValidate>
        <div className="profile-page-heading">
          <div>
            <h1>פרופיל המשקיע שלי</h1>

            <p>התאימו את חוויית ההשקעה ליכולות ולמטרות שלכם</p>
          </div>

          <button
            type="submit"
            className="btn btn-primary profile-save"
            disabled={isSaving || !draft.pending()}
            aria-busy={isSaving}
          >
            {isSaving ? (
              <Loader2 className="animate-spin" size={18} aria-hidden="true" />
            ) : (
              <Save size={18} />
            )}
            {isSaving ? 'שומרים…' : 'שמירת שינויים'}
          </button>
        </div>

        <div className="profile-feedback" role={saveError ? 'alert' : 'status'}>
          {saveError ? (
            <div className="profile-error">
              {saveError}
              {status === 'error' && <button type="submit">ניסיון נוסף</button>}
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

        <div className="profile-grid">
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
