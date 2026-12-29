import { isDeepStrictEqual } from "node:util";
import { stripRunLocations } from "./stripRunLocations";

export interface Run {
  id: string;
  payload: unknown;
}

export type Query = (text: string, params: unknown[]) => Promise<unknown[]>;

const BATCH_SIZE = 500;
const FIRST_ID = "00000000-0000-0000-0000-000000000000";

/** Goes through all runs in batches, and only writes when `apply` is set. */
export async function cleanRuns(query: Query, apply: boolean) {
  let checked = 0;
  let changed = 0;
  let example: { before: unknown; after: unknown } | undefined;
  let lastId = FIRST_ID;

  for (;;) {
    const runs = (await query(
      `SELECT id, payload FROM route_generation_runs
       WHERE id > $1::uuid ORDER BY id LIMIT $2::int`,
      [lastId, BATCH_SIZE],
    )) as Run[];
    if (runs.length === 0) return { checked, changed, example };

    const updates: Run[] = [];
    for (const { id, payload } of runs) {
      const stripped = stripRunLocations(payload);
      if (isDeepStrictEqual(stripped, payload)) continue;
      updates.push({ id, payload: stripped });
      example ??= { before: payload, after: stripped };
    }

    if (apply && updates.length > 0) {
      await query(
        `UPDATE route_generation_runs AS run
         SET payload = cleaned.payload
         FROM jsonb_to_recordset($1::jsonb) AS cleaned(id uuid, payload jsonb)
         WHERE run.id = cleaned.id`,
        [JSON.stringify(updates)],
      );
    }

    checked += runs.length;
    changed += updates.length;
    lastId = runs[runs.length - 1].id;
  }
}
