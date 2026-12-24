import { z } from "zod";
import { AD_ID_PATTERN } from "../integrations/reefApi/reef.mapper.js";

/** Treats empty values (e.g. "?region=") as not sent. */
export function withoutEmptyValues(schema) {
  return z.preprocess((value) => {
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value).filter(([, item]) => item !== "")
    );
  }, schema);
}

/** A MongoDB id (24 hex characters). */
export const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid id");

/** ?page=&limit= - invalid values fall back to the defaults. */
export const paginationFields = {
  page: z.coerce.number().int().min(1).max(1000).catch(1),
  limit: z.coerce.number().int().min(1).max(50).catch(20),
};

export const paginationQuerySchema = withoutEmptyValues(z.object(paginationFields));

/** A Yad2 listing token, e.g. "nqepigtx". */
export const adIdSchema = z
  .string()
  .trim()
  .regex(AD_ID_PATTERN, "Invalid Yad2 listing id")
  .transform((adId) => adId.toLowerCase());
