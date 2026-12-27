/**
 * Nothing to show: the dashed green box of the Compare page, centred (see
 * docs/MESSAGES_DESIGN.md). With a city chosen, a way back to every analysis;
 * with no analyses at all, only a line saying so (no link to another page).
 */
export default function SavedEmptyState({ hasCityFilter, onResetFilters }) {
  return (
    <section className="saved-empty" role="status">
      {hasCityFilter ? (
        <>
          <h2>אין ניתוחים בעיר הזו</h2>
          <p>
            בחרו עיר אחרת או{' '}
            <button type="button" onClick={onResetFilters}>
              הציגו את כל הניתוחים
            </button>
            .
          </p>
        </>
      ) : (
        <>
          <h2>עוד לא ניתחתם נכסים</h2>
          <p>כל נכס שתנתחו יתווסף להיסטוריה כאן באופן אוטומטי.</p>
        </>
      )}
    </section>
  )
}
