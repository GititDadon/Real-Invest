import { z } from "zod";
import { adIdSchema, withoutEmptyValues } from "./common.validator.js";

// GET /api/properties?page=&region=&location=&city_id=&deal_type=
// Unknown query fields are dropped; an invalid page falls back to 1.
export const searchPropertiesQuerySchema = withoutEmptyValues(
  z.object({
    page: z.coerce.number().int().min(1).max(500).catch(1),
    region: z.coerce.number().int().positive().optional(),
    location: z.string().trim().max(100).optional(),
    city_id: z.coerce.number().int().positive().optional(),
    deal_type: z
      .string()
      .trim()
      .regex(/^[a-z_]{2,20}$/, "Invalid deal type")
      .optional(),
  })
);

// GET /api/properties/yad2/:adId
export const yad2ListingParamsSchema = z.object({
  adId: adIdSchema,
});
