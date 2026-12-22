import { MapPin } from "lucide-react";
import formatCurrency from "../../utils/formatCurrency";

export default function PropertySelector({
  properties,
  selectedProperty,
  purchasePrice,
  onSelect,
}) {
  return (
    <section className="analysis-property" aria-label="בחירת נכס">
      <div className="analysis-property-image">
        {selectedProperty?.imageUrl ? (
          <img
            src={selectedProperty.imageUrl}
            alt=""
            onError={(event) => {
              event.currentTarget.hidden = true;
            }}
          />
        ) : null}
        <span aria-hidden="true">
          {selectedProperty?.propertyType || "נכס"}
        </span>
      </div>
      <div className="analysis-property-info">
        <label className="analysis-field-label" htmlFor="analysis-property">
          הנכס הנבחר · נתוני מודעה
        </label>
        <select
          id="analysis-property"
          className="analysis-select"
          value={selectedProperty?._id || ""}
          onChange={(event) => {
            const property = properties.find(
              (item) => item._id === event.target.value,
            );
            if (property) onSelect(property);
          }}
        >
          {properties.map((property) => (
            <option key={property._id} value={property._id}>
              {(property.title || property.city || "נכס").trim()}
              {property.isRemoved ? " (הוסר מיד 2)" : ""}
            </option>
          ))}
        </select>
        <p className="analysis-property-location">
          <MapPin size={24} aria-hidden="true" />
          {[selectedProperty?.neighborhood, selectedProperty?.city]
            .filter(Boolean)
            .join(" · ")}
          {selectedProperty?.sizeSqm
            ? ` · ${selectedProperty.sizeSqm} מ״ר`
            : ""}
        </p>
        <strong className="analysis-property-price financial-number">
          {formatCurrency(purchasePrice)}
        </strong>
      </div>
    </section>
  );
}
