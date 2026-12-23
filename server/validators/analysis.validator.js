import { z } from "zod";
import { parseYad2AdId } from "../integrations/reefApi/reef.mapper.js";
import {
  objectIdSchema,
  paginationFields,
  withoutEmptyValues,
} from "./common.validator.js";

const amount = z.number().min(0).max(1_000_000_000);

// Every field the user can enter. Cross-field rules (equity and mortgage
// not above the price) are checked in analysis.service, because the price
// may come from the listing.
const inputFields = {
  purchasePrice: z.number().min(1).max(1_000_000_000),
  equity: amount,
  estimatedMonthlyRent: amount,
  mortgageAmount: amount,
  interestRate: z.number().min(0).max(30),
  mortgageYears: z.number().int().min(1).max(40),
  monthlyOperatingExpenses: amount,
};

// Creating: price defaults to the listing price, mortgage to price - equity
const createInputsSchema = z.strictObject({
  ...inputFields,
  purchasePrice: inputFields.purchasePrice.optional(),
  mortgageAmount: inputFields.mortgageAmount.optional(),
  estimatedMonthlyRent: inputFields.estimatedMonthlyRent.optional(),
  monthlyOperatingExpenses: inputFields.monthlyOperatingExpenses.optional(),
});

// POST /api/analyses
//   { source: "saved", propertyId, inputs }  - from the user's saved properties
//   { source: "link", url, inputs }          - from a Yad2 link (adId is added)
// The client never sends a snapshot or results: the server builds them.
export const createAnalysisSchema = z
  .discriminatedUnion("source", [
    z.strictObject({
      source: z.literal("saved"),
      propertyId: objectIdSchema,
      inputs: createInputsSchema,
    }),
    z.strictObject({
      source: z.literal("link"),
      url: z.string().trim().min(1).max(500),
      inputs: createInputsSchema,
    }),
  ])
  .transform((body, ctx) => {
    if (body.source !== "link") return body;

    const adId = parseYad2AdId(body.url);
    if (!adId) {
      ctx.addIssue({
        code: "custom",
        path: ["url"],
        message: "Not a Yad2 real-estate listing link",
      });
      return z.NEVER;
    }
    return { source: "link", adId, inputs: body.inputs };
  });

// PATCH /api/analyses/:id  { inputs: { ...only the fields that change } }
export const updateAnalysisSchema = z.strictObject({
  inputs: z
    .strictObject(
      Object.fromEntries(
        Object.entries(inputFields).map(([name, schema]) => [name, schema.optional()])
      )
    )
    .refine((inputs) => Object.keys(inputs).length > 0, "Send at least one input to change"),
});

// GET /api/analyses?page=&limit=&propertyId=
export const listAnalysesQuerySchema = withoutEmptyValues(
  z.object({
    ...paginationFields,
    propertyId: objectIdSchema.optional(),
  })
);

export const analysisParamsSchema = z.object({
  id: objectIdSchema,
});

// POST /api/finance/calculate - preview without a property, price required
export const previewInputsSchema = z.strictObject({
  ...createInputsSchema.shape,
  purchasePrice: inputFields.purchasePrice,
});
