import ProfileCompletion from './ProfileCompletion'
import ProfileAvatar from '../common/ProfileAvatar'

export default function ProfileHeader({
  user,
  completion,
}) {
  const fullName = user?.fullName || 'משקיע אורח'
  const email = user?.email || 'לא מחובר'

  return (
    <article className="profile-hero">

      <div className="profile-hero-decoration" />

      <div className="profile-hero-main">

        <div className="profile-identity">

          <div className="profile-avatar">
            <ProfileAvatar />
          </div>

          <div className="profile-identity-info">

            <span className="profile-eyebrow">
              REALVEST · INVESTOR PROFILE
            </span>

            <h2>{fullName}</h2>

            <span className="profile-email" dir="ltr">
              {email}
            </span>

          </div>

        </div>

        <ProfileCompletion completion={completion} />

      </div>

      <div className="profile-progress-section">

        <div className="profile-progress-heading">
          <span>שלמות פרופיל המשקיע</span>
          <strong>{completion}%</strong>
        </div>

        <div className="profile-progress-track">
          <div
            className="profile-progress-fill"
            style={{ width: `${completion}%` }}
          />
        </div>

        <p className="profile-progress-description">
          {completion === 100
            ? 'הפרופיל שלכם הושלם. אתם מוכנים להתחיל לנתח השקעות.'
            : 'השלימו את הפרופיל כדי לקבל חוויית השקעה מותאמת אישית.'
          }
        </p>

      </div>

    </article>
  )
}