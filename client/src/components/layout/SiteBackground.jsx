import '../../styles/site-background.css'

/**
 * The site's background: soft blobs of colour that drift across the screen.
 * One fixed layer behind every page (rendered once in App.jsx), so it stays
 * on screen and keeps moving while the page scrolls. Purely decorative.
 * Colours, speed and travel: styles/site-background.css.
 */
export default function SiteBackground() {
  return (
    <div className="site-bg" aria-hidden="true">
      <div className="site-bg-blob site-bg-blob-1" />
      <div className="site-bg-blob site-bg-blob-2" />
      <div className="site-bg-blob site-bg-blob-3" />
      <div className="site-bg-blob site-bg-blob-4" />
    </div>
  )
}
