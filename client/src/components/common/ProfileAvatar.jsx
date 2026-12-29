/**
 * The profile picture: one fine-line figure (head and shoulders) for every
 * user, in place of initials. It fills its parent, which sets the size and
 * the round light background; the figure takes the parent's text colour.
 */
export default function ProfileAvatar() {
  return (
    <svg
      className="profile-figure"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="32" cy="26" r="10" />
      <path d="M12 64 C12 51.5 21 44 32 44 C43 44 52 51.5 52 64" />
      <path
        className="profile-figure-collar"
        d="M27 44.6 C28.5 47.2 35.5 47.2 37 44.6"
        strokeWidth="1.6"
      />
    </svg>
  )
}
