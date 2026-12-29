import { Wallet, Target, ShieldCheck, CalendarClock, MapPin } from 'lucide-react'
import Skeleton, { SkeletonStatus } from '../common/Skeleton'
import '../../styles/profile.css'

/**
 * The profile page while the account loads: drawn as it will look, with
 * shimmering grey bars in place of the data (as on the other pages,
 * docs/DESIGN_SYSTEM.md, "Loading"). The headings and labels are the real ones.
 */
function SectionHead({ icon: Icon, title, text }) {
  return (
    <div className="pf-section-head">
      <div className="pf-section-icon">
        <Icon size={18} />
      </div>
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
    </div>
  )
}

const FIELDS = ['תקציב השקעה', 'הון עצמי', 'הכנסה חודשית נטו', 'הוצאות שוטפות']

export default function ProfileSkeleton() {
  return (
    <section className="investor-profile is-loading">
      <SkeletonStatus>טוענים את הפרופיל…</SkeletonStatus>

      <div className="pf-header">
        <h1>פרופיל המשקיע שלי</h1>
        <p>
          השינויים נשמרים אוטומטית. שדות עם * הם חובה, ושאר השדות משפרים את
          ההתאמה.
        </p>
      </div>

      <div className="pf-sheet" aria-hidden="true">

        <section className="pf-who">
          <Skeleton width={52} height={52} radius="50%" />
          <div className="pf-who-id">
            <Skeleton width={150} height={18} />
            <Skeleton width={120} height={12} />
          </div>
          <div className="pf-who-done">
            <div className="pf-skeleton-lines">
              <Skeleton width={140} height={14} />
              <Skeleton width={200} height={12} />
            </div>
            <Skeleton width={74} height={74} radius="50%" />
          </div>
        </section>

        <section className="pf-section">
          <SectionHead
            icon={Wallet}
            title="הנתונים הפיננסיים שלי"
            text="הגדירו את מסגרת התקציב ויכולת המימון שלכם"
          />
          <div className="pf-fields">
            {FIELDS.map((label) => (
              <div className="pf-field" key={label}>
                <div className="pf-label">
                  <span className="pf-skeleton-label">{label}</span>
                </div>
                <Skeleton height={46} radius={10} />
              </div>
            ))}
          </div>
          <Skeleton className="pf-skeleton-box" height={150} radius={10} />
        </section>

        <section className="pf-section">
          <SectionHead
            icon={Target}
            title="מטרות ההשקעה שלי"
            text="מה תרצו להשיג באמצעות ההשקעה שלכם?"
          />
          <div className="pf-tiles">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="pf-skeleton-tile" radius={16} />
            ))}
          </div>
        </section>

        <section className="pf-section">
          <SectionHead
            icon={ShieldCheck}
            title="פרופיל הסיכון שלי"
            text="התאימו את אסטרטגיית ההשקעה להעדפות שלכם"
          />
          <div className="pf-tiles">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="pf-skeleton-tile" radius={16} />
            ))}
          </div>
          <Skeleton className="pf-skeleton-box" height={84} radius={10} />
        </section>

        <section className="pf-section">
          <SectionHead
            icon={CalendarClock}
            title="טווח ההשקעה שלי"
            text="תקופת השקעה מתוכננת"
          />
          <Skeleton width={110} height={40} />
          <Skeleton className="pf-skeleton-line" height={4} radius={4} />
          <div className="pf-chips">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} width={78} height={34} radius={999} />
            ))}
          </div>
        </section>

        <section className="pf-section">
          <SectionHead
            icon={MapPin}
            title="אזורי השקעה מועדפים"
            text="בחרו היכן תרצו לחפש את ההשקעה הבאה שלכם"
          />
          <div className="pf-chips">
            <Skeleton width={96} height={34} radius={999} />
            <Skeleton width={96} height={34} radius={999} />
          </div>
          <Skeleton className="pf-skeleton-box" height={48} radius={14} />
        </section>

      </div>
    </section>
  )
}
