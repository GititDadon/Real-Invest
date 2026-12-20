import { useState } from 'react'
import { Save } from 'lucide-react'

import useAuth from '../hooks/useAuth'

import ProfileHeader from '../components/profile/ProfileHeader'
import FinancialDetails from '../components/profile/FinancialDetails'
import InvestmentGoals from '../components/profile/InvestmentGoals'
import RiskPreference from '../components/profile/RiskPreference'
import PreferredCities from '../components/profile/PreferredCities'

import '../styles/profile.css'

const initialProfile = {
  budget: '',
  equity: '',
  monthlyIncome: '',
  monthlyExpenses: '',
  goal: '',
  risk: '',
  investmentYears: 10,
  preferredCities: [],
}

const isValidAmount = (value, min = 0) => {
  return (
    value !== '' &&
    value !== null &&
    value !== undefined &&
    Number.isFinite(Number(value)) &&
    Number(value) >= min
  )
}

const validateProfile = (profile) => {
  if (
    profile.budget !== '' &&
    !isValidAmount(profile.budget, 1)
  ) {
    return 'תקציב ההשקעה חייב להיות גדול מאפס'
  }

  if (
    profile.equity !== '' &&
    !isValidAmount(profile.equity)
  ) {
    return 'יש להזין סכום הון עצמי תקין'
  }

  if (
    profile.monthlyIncome !== '' &&
    !isValidAmount(profile.monthlyIncome)
  ) {
    return 'יש להזין הכנסה חודשית תקינה'
  }

  if (
    profile.monthlyExpenses !== '' &&
    !isValidAmount(profile.monthlyExpenses)
  ) {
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

  const updateField = (name, value) => {
    setProfile(prev => ({
      ...prev,
      [name]: value,
    }))

    setSaved(false)
    setSaveError('')
  }

  const toggleCity = (city) => {
    setProfile(prev => ({
      ...prev,
      preferredCities: prev.preferredCities.includes(city)
        ? prev.preferredCities.filter(item => item !== city)
        : [...prev.preferredCities, city],
    }))

    setSaved(false)
    setSaveError('')
  }

  const completedFields = [
    isValidAmount(profile.budget, 1),
    isValidAmount(profile.equity),
    isValidAmount(profile.monthlyIncome),
    isValidAmount(profile.monthlyExpenses),
    Boolean(profile.goal),
    Boolean(profile.risk),
    Number.isInteger(Number(profile.investmentYears)) &&
      Number(profile.investmentYears) >= 1 &&
      Number(profile.investmentYears) <= 30,
    profile.preferredCities.length > 0,
  ]

  const completion = Math.round(
    completedFields.filter(Boolean).length /
    completedFields.length * 100
  )

  const handleSave = (event) => {
    event.preventDefault()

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

    updateInvestorProfile(profile)

    setSaved(true)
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
          >
            <Save size={18} />
            שמירת שינויים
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
            goal={profile.goal}
            onChange={updateField}
          />

          <RiskPreference
            risk={profile.risk}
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