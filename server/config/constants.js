// Allowed values shared by the Mongoose models and the Zod validators.

export const RISK_LEVELS = ["low", "medium", "high"];
export const INVESTMENT_GOALS = ["rental_income", "value_appreciation", "both"];

export const USER_ROLES = ["user", "admin"];
export const AUTH_PROVIDERS = ["local", "google"];

// Whether a saved Yad2 listing still exists
export const AVAILABILITY_STATUSES = ["active", "removed", "unknown"];

// Where an analysis started: a saved property, or a pasted Yad2 link
export const ANALYSIS_SOURCES = ["saved", "link"];
// Where the analysis snapshot came from: a live ReefAPI call, or the saved cache
export const SNAPSHOT_SOURCES = ["live", "cache"];

// The rent in an analysis: the estimate (the default) or an amount the user entered
export const RENT_SOURCES = ["estimate", "user"];
// How the rent estimate was made: similar Yad2 rentals, the CBS average,
// the district's gross yield, or the national gross yield
export const RENT_ESTIMATE_METHODS = ["comparables", "cbs", "yield", "national"];

// As many places as the site loads in one search (dashboard and AI search)
export const MAX_PREFERRED_CITIES = 4;
export const MAX_SNAPSHOT_IMAGES = 10;
