/**
 * Nothing to show: the dashed green box of the Compare page, centred (see
 * docs/MESSAGES_DESIGN.md). With a city chosen, a way back to every analysis;
 * with no analyses at all, a way to the analysis page.
 */
export default function SavedEmptyState({ hasCityFilter, onResetFilters, onNewAnalysis }) {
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
          <h2>עוד אין ניתוחים שמורים</h2>
          <p>
            כל ניתוח השקעה שתעשו יישמר כאן.{' '}
            <button type="button" onClick={onNewAnalysis}>
              לניתוח השקעה
            </button>
          </p>
        </>
      )}
    </section>
  )
}
