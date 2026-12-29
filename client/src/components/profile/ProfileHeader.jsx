import ProfileCompletion from './ProfileCompletion'
import ProfileAvatar from '../common/ProfileAvatar'

// The strip at the top of the profile card: who, and how complete
export default function ProfileHeader({
  user,
  completion,
}) {
  const fullName = user?.fullName || 'משקיע אורח'
  const email = user?.email || 'לא מחובר'

  return (
    <section className="pf-who">

      <div className="pf-who-avatar">
        <ProfileAvatar />
      </div>

      <div className="pf-who-id">
        <h2>{fullName}</h2>
        <span dir="ltr">{email}</span>
      </div>

      <div className="pf-who-done">

        <div>
          <strong>שלמות פרופיל המשקיע</strong>
          <p>
            {completion === 100
              ? 'הפרופיל שלכם הושלם. אתם מוכנים להתחיל לנתח השקעות.'
              : 'השלימו את הפרופיל כדי לקבל חוויית השקעה מותאמת אישית.'
            }
          </p>
        </div>

        <ProfileCompletion completion={completion} />

      </div>

    </section>
  )
}
