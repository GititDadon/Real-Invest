import { z } from "zod";
import { parseYad2AdId } from "../integrations/reefApi/reef.mapper.js";
import { objectIdSchema } from "./common.validator.js";

const noteSchema = z.string().trim().max(500);

// POST /api/saved-properties  { url, note? }
// url: a Yad2 listing link (or a bare listing token); adId is added here
export const savePropertySchema = z
  .strictObject({
    url: z.string().trim().min(1).max(500),
    note: noteSchema.optional(),
  })
  .transform((body, ctx) => {
    const adId = parseYad2AdId(body.url);
    if (!adId) {
      ctx.addIssue({
        code: "custom",
        path: ["url"],
        message: "Not a Yad2 real-estate listing link",
      });
      return z.NEVER;
    }
    return { adId, note: body.note };
  });

// PATCH /api/saved-properties/:id  { note }
export const updateSavedPropertySchema = z.strictObject({
  note: noteSchema,
});

export const savedPropertyParamsSchema = z.object({
  id: objectIdSchema,
});
