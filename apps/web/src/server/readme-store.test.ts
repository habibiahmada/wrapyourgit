import { expect, mock, test } from "bun:test";
import { SCHEMA_VERSION } from "@wyg/schema";
import { PgDialect } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/postgres-js";

// readme-store.ts is server-only; the guard throws outside a React server bundle.
mock.module("server-only", () => ({}));
const { pickRefreshQuery } = await import("./readme-store");

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

test("pickRefreshQuery asks for one seen, unhidden, due account, least recently fetched first", () => {
  const now = new Date("2026-12-02T20:00:00Z");
  const query = pickRefreshQuery(now, drizzle.mock());
  const { sql, params } = new PgDialect().sqlToQuery(query.getSQL());

  expect(sql).toContain('"readme_seen_at" >');
  expect(sql).toContain('"readme_refresh_tried_at"');
  expect(sql).toContain("not like '~%'");
  expect(sql).toMatch(/not exists \(select 1 from "hidden_accounts"/);
  expect(sql).toContain('"schema_version"');
  expect(sql).toContain('"fetching_since"');
  expect(sql).toMatch(
    /order by "public_recaps"\."fetched_at" asc nulls first, "users"\."readme_seen_at" desc/,
  );
  expect(sql).toContain("limit");

  const times = params.filter((p) => p instanceof Date || typeof p === "string");
  const iso = (ms: number) => new Date(now.getTime() - ms).toISOString();
  const seen = times.map((p) => (p instanceof Date ? p.toISOString() : p));
  expect(seen).toContain(iso(30 * DAY));
  expect(seen).toContain(iso(20 * HOUR));
  expect(params).toContain(SCHEMA_VERSION);
});
