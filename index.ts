import "dotenv/config";
import { writeFileSync } from "node:fs";
import { generateText, Output } from "ai";
import { google } from "@ai-sdk/google";
import { FaqAnswerSchema } from "./schema.js";
import { loadAndRankChunks } from "./retriever.js";

interface CliOptions {
    docsDir: string;
    question: string;
    outPath?: string;
    jsonOnly: boolean;
}

function parseArgs(argv: string[]): CliOptions | null {
    const positionals: string[] = [];
    let outPath: string | undefined;
    let jsonOnly = false;

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i]!;
        if (arg === "--json") {
            jsonOnly = true;
        } else if (arg === "--out") {
            const next = argv[++i];
            if (!next) {
                console.error("Error: --out requires a file path.");
                return null;
            }
            outPath = next;
        } else if (arg.startsWith("--")) {
            console.error(`Error: Unknown flag: ${arg}`);
            return null;
        } else {
            positionals.push(arg);
        }
    }

    const docsDir = positionals[0];
    const question = positionals.slice(1).join(" ").trim();

    if (!docsDir || !question) {
        console.error(
            'Usage: npx tsx index.ts <docs-dir> "<question>" [--out result.json] [--json]',
        );
        return null;
    }

    return outPath !== undefined
        ? { docsDir, question, outPath, jsonOnly }
        : { docsDir, question, jsonOnly };
}

async function main(): Promise<void> {
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
        console.error(
            "Error: GOOGLE_GENERATIVE_AI_API_KEY is missing. Add it to a .env file.",
        );
        process.exitCode = 1;
        return;
    }

    const parsed = parseArgs(process.argv.slice(2));
    if (!parsed) {
        process.exitCode = 2;
        return;
    }

    let topChunks;
    try {
        topChunks = loadAndRankChunks(parsed.docsDir, parsed.question, 4);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Error: Failed to load documents. ${message}`);
        process.exitCode = 1;
        return;
    }

    const contextBlock = topChunks
        .map((c) => `[${c.id} | score=${c.score.toFixed(2)}]\n${c.content}`)
        .join("\n\n---\n\n");

    let result;
    try {
        const { output } = await generateText({
            model: google("gemini-3.5-flash-lite"),
            output: Output.object({ schema: FaqAnswerSchema }),
            prompt: `You are a strict documentation QA assistant.
Answer the user's question ONLY using the excerpts below.
- If the excerpts do not clearly contain the answer, set "found": false, "answer": "Not found in documents", "citations": [], and "confidence": "low".
- Never use outside knowledge or guess.
- When "found": true, list only the exact source filenames from the excerpts in "citations".

Question:
${parsed.question}

Excerpts:
${contextBlock}`,
        });
        result = output;
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Error: Failed to generate grounded answer. ${message}`);
        process.exitCode = 1;
        return;
    }

    if (parsed.outPath) {
        writeFileSync(
            parsed.outPath,
            `${JSON.stringify(result, null, 2)}\n`,
            "utf-8",
        );
    }

    if (parsed.jsonOnly || parsed.outPath) {
        console.log(JSON.stringify(result, null, 2));
    } else {
        console.log(`Found: ${result.found} (${result.confidence})`);
        console.log(`Answer: ${result.answer}`);
        console.log(
            `Citations: ${result.citations.length > 0 ? result.citations.join(", ") : "none"}`,
        );
    }
}

await main();
