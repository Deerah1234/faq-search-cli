import { z } from "zod";

export const FaqAnswerSchema = z.object({
    found: z
        .boolean()
        .describe(
            "True only if the provided document chunks directly support the answer",
        ),
    answer: z
        .string()
        .describe(
            'Concise answer grounded strictly in the provided chunks, or exact string "Not found in documents"',
        ),
    citations: z
        .array(z.string())
        .describe(
            "Exact source filenames/chunk IDs used; empty array if not found",
        ),
    confidence: z
        .enum(["high", "medium", "low"])
        .describe("How directly the chunks cover the question"),
});

export type FaqAnswer = z.infer<typeof FaqAnswerSchema>;
