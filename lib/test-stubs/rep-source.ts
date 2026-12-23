import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The recorder and its results as one text, for tests that hold a sentence or a call wherever it stands. */
export const repSource = () => ["app/rep/page.tsx", "components/result/ResultFlow.tsx", "components/result/shared.ts"].map((f) => readFileSync(join(process.cwd(), f), "utf8")).join("\n");
