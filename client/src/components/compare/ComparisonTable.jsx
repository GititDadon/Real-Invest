import formatCurrency from '../../utils/formatCurrency'

function findBestPropertyIds(properties, valueFor, direction) {
  const values = properties
    .map(property => ({ id: property._id, value: valueFor(property) }))
    .filter(item => Number.isFinite(item.value))

  if (!values.length) return new Set()

  const bestValue = values.reduce(
    (best, item) => direction === 'min'
      ? Math.min(best, item.value)
      : Math.max(best, item.value),
    values[0].value
  )

  return new Set(
    values
      .filter(item => item.value === bestValue)
      .map(item => item.id)
  )
}

export default function ComparisonTable({ properties }) {
  const rows = [
    {
      label: 'מחיר רכישה',
      value: property => property.price,
      format: property => formatCurrency(property.price),
      direction: 'min',
    },
    {
      label: 'שכירות חודשית',
      value: property => property.monthlyRent > 0
        ? property.monthlyRent
        : null,
      format: property => property.monthlyRent > 0
        ? formatCurrency(property.monthlyRent)
        : 'לא הוזנה',
      direction: 'max',
    },
    {
      label: 'תשואה ברוטו',
      value: property => property.monthlyRent > 0
        ? property.metrics.grossYield
        : null,
      format: property => property.monthlyRent > 0
        ? `${property.metrics.grossYield.toFixed(2)}%`
        : 'לא הוזנה',
      direction: 'max',
    },
    {
      label: 'תשואה תפעולית*',
      value: property => property.monthlyRent > 0
        ? property.metrics.netYield
        : null,
      format: property => property.monthlyRent > 0
        ? `${property.metrics.netYield.toFixed(2)}%`
        : 'לא הוזנה',
      direction: 'max',
    },
    {
      label: 'מחיר למ״ר',
      value: property => property.sizeSqm > 0
        ? property.price / property.sizeSqm
        : null,
      format: property => property.sizeSqm > 0
        ? formatCurrency(property.price / property.sizeSqm)
        : 'לא צוין',
      direction: 'min',
    },
    {
      label: 'שטח',
      value: property => property.sizeSqm > 0 ? property.sizeSqm : null,
      format: property => property.sizeSqm
        ? `${property.sizeSqm} מ״ר`
        : 'לא צוין',
      direction: 'max',
    },
    {
      label: 'חדרים',
      value: property => Number.isFinite(property.rooms)
        ? property.rooms
        : null,
      format: property => Number.isFinite(property.rooms)
        ? `${property.rooms} חדרים`
        : 'לא צוין',
      direction: 'max',
    },
  ]

  return (
    <div className="compare-table-wrap">
      <table className="compare-table">
        <thead>
          <tr>
            <th scope="col">מדד</th>
            {properties.map(property => (
              <th scope="col" key={property._id}>{property.city}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => {
            const bestIds = findBestPropertyIds(
              properties,
              row.value,
              row.direction
            )

            return (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                {properties.map(property => (
                  <td
                    className={bestIds.has(property._id) ? 'is-best' : ''}
                    key={property._id}
                  >
                    {row.format(property)}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
