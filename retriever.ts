import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

export interface DocChunk {
    id: string;
    source: string;
    content: string;
}

export interface ScoredChunk extends DocChunk {
    score: number;
}

const SUPPORTED_EXTENSIONS = new Set([".txt", ".md"]);

function collectFiles(dirPath: string, rootDir: string, out: string[]): void {
    const entries = readdirSync(dirPath, { withFileTypes: true });

    for (const entry of entries) {
        const fullPath = join(dirPath, entry.name);
        if (entry.isDirectory()) {
            collectFiles(fullPath, rootDir, out);
        } else if (
            entry.isFile() &&
            SUPPORTED_EXTENSIONS.has(extname(entry.name).toLowerCase())
        ) {
            out.push(relative(rootDir, fullPath).replaceAll("\\", "/"));
        }
    }
}

function chunkText(
    source: string,
    rawText: string,
    maxChars = 700,
): DocChunk[] {
    const paragraphs = rawText
        .split(/\n\s*\n/g)
        .map((p) => p.trim())
        .filter(Boolean);

    const chunks: DocChunk[] = [];
    let buffer = "";
    let index = 0;

    for (const para of paragraphs) {
        const candidate = buffer ? `${buffer}\n\n${para}` : para;
        if (candidate.length > maxChars && buffer) {
            chunks.push({
                id: `${source}#${index++}`,
                source,
                content: buffer,
            });
            buffer = para;
        } else {
            buffer = candidate;
        }
    }

    if (buffer) {
        chunks.push({ id: `${source}#${index++}`, source, content: buffer });
    }

    return chunks;
}

function tokenize(text: string): string[] {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .split(/\s+/)
        .filter((t) => t.length >= 2);
}

export function loadAndRankChunks(
    docsDir: string,
    question: string,
    topK = 4,
): ScoredChunk[] {
    const stats = statSync(docsDir);
    if (!stats.isDirectory()) {
        throw new Error(`Path is not a directory: ${docsDir}`);
    }

    const relativeFiles: string[] = [];
    collectFiles(docsDir, docsDir, relativeFiles);

    if (relativeFiles.length === 0) {
        throw new Error(`No .txt or .md files found in: ${docsDir}`);
    }

    const allChunks: DocChunk[] = [];
    for (const relFile of relativeFiles) {
        const fullPath = join(docsDir, relFile);
        const content = readFileSync(fullPath, "utf-8").trim();
        if (content) {
            allChunks.push(...chunkText(relFile, content));
        }
    }

    const queryTerms = new Set(tokenize(question));

    const scored: ScoredChunk[] = allChunks.map((chunk) => {
        const terms = tokenize(`${chunk.source} ${chunk.content}`);
        const termFreq = new Map<string, number>();
        for (const term of terms) {
            termFreq.set(term, (termFreq.get(term) ?? 0) + 1);
        }

        let score = 0;
        for (const q of queryTerms) {
            const count = termFreq.get(q) ?? 0;
            if (count > 0) {
                score += 1 + Math.log(count + 1);
            }
        }

        return { ...chunk, score };
    });

    return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}
