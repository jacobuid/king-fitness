import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

export function database() {
  const sql = new DatabaseSync(":memory:");
  const migrations = new URL("../../migrations/", import.meta.url);
  for (const name of readdirSync(migrations).filter((file) => file.endsWith(".sql")).sort()) {
    sql.exec(readFileSync(new URL(name, migrations), "utf8"));
  }
  const db = {
    prepare(query) {
      let values = [];
      const statement = {
        bind(...args) { values = args; return statement; },
        first() { return sql.prepare(query).get(...values) || null; },
        run() { return { meta: sql.prepare(query).run(...values) }; },
        all() { return { results: sql.prepare(query).all(...values) }; },
        execute() {
          return query.trim().startsWith("SELECT") ? statement.all() : statement.run();
        },
      };
      return statement;
    },
    batch(commands) {
      sql.exec("BEGIN");
      try {
        const results = commands.map((command) => command.execute());
        sql.exec("COMMIT");
        return results;
      } catch (failure) {
        sql.exec("ROLLBACK");
        throw failure;
      }
    },
  };
  return { db, sql };
}
