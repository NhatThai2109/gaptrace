import type { Repair } from "@gaptrace/engine";

// Illustrative, read-only projections. Never interpolate a source value, header or file name.
export const repairTemplates = {
  duplicate: {
    title: "Remove copy",
    check: "Confirm the paired row is retained and the extra posting is accidental.",
    sql: `SELECT row_id, amount_units
FROM reviewed_rows
WHERE row_id <> :target_id`,
  },
  sign: {
    title: "Reverse sign",
    check: "Confirm both postings refer to the same event and check which sign convention applies.",
    sql: `SELECT row_id,
  CASE WHEN row_id = :target_id
    THEN -amount_units
    ELSE amount_units
  END AS amount_units
FROM reviewed_rows`,
  },
  factor: {
    title: "Convert units",
    check:
      "Confirm the units and direction. Use the reduced fraction shown. The denominator must divide the original integer units exactly.",
    sql: `SELECT row_id,
  CASE WHEN row_id = :target_id
    THEN (amount_units / :denominator)
         * :numerator
    ELSE amount_units
  END AS amount_units
FROM reviewed_rows`,
  },
} satisfies Record<Repair["kind"], { title: string; check: string; sql: string }>;
