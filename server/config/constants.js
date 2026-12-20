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

export const MAX_PREFERRED_CITIES = 20;
export const MAX_SNAPSHOT_IMAGES = 10;
