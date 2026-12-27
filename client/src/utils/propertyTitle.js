// A property's short title, the same on its card, its table column and its
// chart row: rooms and city ("3 חדרים בלוד"), the city alone with no rooms
export default function propertyTitle(property) {
  return Number.isFinite(property.rooms)
    ? `${property.rooms} חדרים ב${property.city}`
    : property.city
}
