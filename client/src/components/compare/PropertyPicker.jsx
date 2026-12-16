import { useState } from 'react'
import { Plus } from 'lucide-react'
import formatCurrency from '../../utils/formatCurrency'

export default function PropertyPicker({
  properties,
  selectedIds,
  onAdd,
}) {
  const availableProperties = properties.filter(
    property => !selectedIds.includes(property._id)
  )
  const [candidateId, setCandidateId] = useState('')
  const selectedCandidate = availableProperties.some(
    property => property._id === candidateId
  )
  const value = selectedCandidate
    ? candidateId
    : availableProperties[0]?._id || ''
  const atLimit = selectedIds.length >= 3

  function handleSubmit(event) {
    event.preventDefault()
    if (value) onAdd(value)
    setCandidateId('')
  }

  return (
    <form className="compare-picker" onSubmit={handleSubmit}>
      <label htmlFor="compare-property-picker">
        הוספת נכס להשוואה
      </label>
      <div className="compare-picker-controls">
        <select
          id="compare-property-picker"
          value={value}
          onChange={event => setCandidateId(event.target.value)}
          disabled={!availableProperties.length || atLimit}
        >
          {availableProperties.map(property => (
            <option key={property._id} value={property._id}>
              {property.title} · {formatCurrency(property.price)}
            </option>
          ))}
          {!availableProperties.length && (
            <option value="">אין נכסים נוספים</option>
          )}
        </select>
        <button
          className="compare-add-button"
          type="submit"
          disabled={!value || atLimit}
        >
          <Plus size={18} aria-hidden="true" />
          הוספה
        </button>
      </div>
      <p>
        {atLimit
          ? 'ניתן להשוות עד שלושה נכסים בו־זמנית.'
          : `בחרו נכס מהרשימה. ניתן להשוות עד 3 נכסים (${selectedIds.length}/3).`}
      </p>
    </form>
  )
}
