export function getPropertyDisplayName(analysis) {
  return (
    analysis?.propertyName?.trim() ||
    analysis?.propertyTitle?.trim() ||
    analysis?.title?.trim() ||
    analysis?.address?.trim() ||
    analysis?.propertyId ||
    'ניתוח שמור'
  );
}