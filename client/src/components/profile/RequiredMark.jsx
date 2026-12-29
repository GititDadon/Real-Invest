/** The * after a required field's title; screen readers hear "שדה חובה". */
export default function RequiredMark() {
  return (
    <>
      <span className="required-mark" aria-hidden="true">*</span>
      <span className="profile-sr-only"> (שדה חובה)</span>
    </>
  )
}
