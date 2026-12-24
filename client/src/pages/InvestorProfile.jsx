import { useState } from 'react'
import { Loader2, Save } from 'lucide-react'

import useAuth from '../hooks/useAuth'
import { getApiErrorMessage } from '../services/api'

import ProfileHeader from '../components/profile/ProfileHeader'
import FinancialDetails from '../components/profile/FinancialDetails'
import InvestmentGoals from '../components/profile/InvestmentGoals'
import RiskPreference from '../components/profile/RiskPreference'
import PreferredCities from '../components/profile/PreferredCities'

import '../styles/profile.css'

// Same field names, values and defaults as the server (users.investorProfile).
// The real values come from the database; these only fill a missing field.
const initialProfile = {
  budget: 0,
  equity: 0,
  monthlyIncome: 0,
  monthlyExpenses: 0,
  investmentGoal: '',
  riskTolerance: '',
  investmentYears: 10,
  preferredCities: [],
}

const AMOUNT_FIELDS = ['budget', 'equity', 'monthlyIncome', 'monthlyExpenses']
// As on the server: as many places as the site loads in one search
const MAX_PREFERRED_CITIES = 4

// An amount field the user cleared counts as 0, like on the server
const toAmount = (value) => (
  value === '' || value === null || value === undefined ? 0 : Number(value)
)

// The server replaces the whole profile, so every amount is sent
const toProfilePayload = (profile) => {
  const payload = {
    investmentYears: Number(profile.investmentYears),
    preferredCities: profile.preferredCities,
  }

  AMOUNT_FIELDS.forEach(field => {
    payload[field] = toAmount(profile[field])
  })

  if (profile.investmentGoal) payload.investmentGoal = profile.investmentGoal
  if (profile.riskTolerance) payload.riskTolerance = profile.riskTolerance

  return payload
}

const isValidAmount = (value) => {
  const amount = toAmount(value)
  return Number.isFinite(amount) && amount >= 0
}

const validateProfile = (profile) => {
  if (!isValidAmount(profile.budget)) {
    return 'יש להזין תקציב השקעה תקין'
  }

  if (!isValidAmount(profile.equity)) {
    return 'יש להזין סכום הון עצמי תקין'
  }

  if (toAmount(profile.equity) <= 0) {
    return 'יש להזין סכום הון עצמי גדול מאפס'
  }

  if (toAmount(profile.equity) > toAmount(profile.budget)) {
    return 'ההון העצמי לא יכול להיות גדול מתקציב ההשקעה'
  }

  if (!isValidAmount(profile.monthlyIncome)) {
    return 'יש להזין הכנסה חודשית תקינה'
  }

  if (!isValidAmount(profile.monthlyExpenses)) {
    return 'יש להזין הוצאות חודשיות תקינות'
  }

  const years = Number(profile.investmentYears)

  if (
    !Number.isInteger(years) ||
    years < 1 ||
    years > 30
  ) {
    return 'טווח ההשקעה חייב להיות בין שנה ל־30 שנים'
  }

  if (profile.preferredCities.length > MAX_PREFERRED_CITIES) {
    return `אפשר לבחור עד ${MAX_PREFERRED_CITIES} ערים מועדפות`
  }

  return ''
}

export default function InvestorProfile() {
  const { user, updateInvestorProfile } = useAuth()

  const [profile, setProfile] = useState(() => ({
    ...initialProfile,
    ...user?.investorProfile,
  }))

  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const updateField = (name, value) => {
    setProfile(prev => ({
      ...prev,
      [name]: value,
    }))

    setSaved(false)
    setSaveError('')
  }

  const toggleCity = (city) => {
    const isAdding = !profile.preferredCities.includes(city)

    if (isAdding && profile.preferredCities.length >= MAX_PREFERRED_CITIES) {
      setSaved(false)
      setSaveError(`אפשר לבחור עד ${MAX_PREFERRED_CITIES} ערים מועדפות`)
      return
    }

    setProfile(prev => ({
      ...prev,
      preferredCities: prev.preferredCities.includes(city)
        ? prev.preferredCities.filter(item => item !== city)
        : [...prev.preferredCities, city],
    }))

    setSaved(false)
    setSaveError('')
  }

  // An amount still at the default 0 does not count as filled in
  const completedFields = [
    toAmount(profile.budget) > 0,
    toAmount(profile.equity) > 0,
    toAmount(profile.monthlyIncome) > 0,
    toAmount(profile.monthlyExpenses) > 0,
    Boolean(profile.investmentGoal),
    Boolean(profile.riskTolerance),
    Number.isInteger(Number(profile.investmentYears)) &&
      Number(profile.investmentYears) >= 1 &&
      Number(profile.investmentYears) <= 30,
    profile.preferredCities.length > 0,
  ]

  const completion = Math.round(
    completedFields.filter(Boolean).length /
    completedFields.length * 100
  )

  const handleSave = async (event) => {
    event.preventDefault()

    if (isSaving) return

    setSaved(false)
    setSaveError('')

    if (!user) {
      setSaveError(
        'יש להתחבר למערכת לפני שמירת הפרופיל'
      )
      return
    }

    const validationError = validateProfile(profile)

    if (validationError) {
      setSaveError(validationError)
      return
    }

    setIsSaving(true)

    try {
      await updateInvestorProfile(toProfilePayload(profile))
      setSaved(true)
    } catch (err) {
      setSaveError(getApiErrorMessage(err))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="investor-profile">

      <form onSubmit={handleSave} noValidate>

        <div className="profile-page-heading">

          <div>
            <h1>פרופיל המשקיע שלי</h1>

            <p>
              התאימו את חוויית ההשקעה
              ליכולות ולמטרות שלכם
            </p>
          </div>

          <button
            type="submit"
            className="btn btn-primary profile-save"
            disabled={isSaving}
            aria-busy={isSaving}
          >
            {isSaving
              ? <Loader2 className="animate-spin" size={18} aria-hidden="true" />
              : <Save size={18} />
            }
            {isSaving ? 'שומרים…' : 'שמירת שינויים'}
          </button>

        </div>

        {saveError && (
          <div className="profile-error" role="alert">
            {saveError}
          </div>
        )}

        {saved && (
          <div className="profile-success" role="status">
            פרופיל המשקיע עודכן בהצלחה
          </div>
        )}

        <div className="profile-grid">

          <ProfileHeader
            user={user}
            completion={completion}
          />

          <FinancialDetails
            profile={profile}
            onChange={updateField}
          />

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
            onClear={() =>
              updateField('preferredCities', [])
            }
          />

        </div>

      </form>

    </section>
  )
}