/**
 * Permanently removes locations from `route_generation_runs`, keeping the
 * statistics. The `routes` table is not touched: shared links need it.
 *
 *   pnpm db:remove-locations            Dry run: only reports what would change
 *   pnpm db:remove-locations --apply    Changes the rows
 */
import { neon } from "@neondatabase/serverless";
import { cleanRuns } from "./cleanRuns";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is not set");

  const unknownArguments = process.argv
    .slice(2)
    .filter((argument) => argument !== "--apply");
  if (unknownArguments.length > 0) {
    throw new Error(`Unknown argument: ${unknownArguments.join(" ")}`);
  }

  const apply = process.argv.includes("--apply");
  const { hostname, pathname } = new URL(databaseUrl);
  console.log(`Database: ${hostname}${pathname}`);
  console.log(apply ? "Changing rows.\n" : "Dry run, nothing is changed.\n");

  const sql = neon(databaseUrl);
  const { checked, changed, example } = await cleanRuns(
    (text, params) => sql.query(text, params),
    apply,
  );

  if (example && !apply) {
    console.log("Example before:", JSON.stringify(example.before, null, 2));
    console.log("Example after:", JSON.stringify(example.after, null, 2));
  }
  console.log(
    `\n${checked} runs checked, ${changed} ${apply ? "cleaned" : "would be cleaned"}.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
