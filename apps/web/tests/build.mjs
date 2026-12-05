import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Browser tests intercept this host; no production API or records are used.
const vite = fileURLToPath(new URL("../../../node_modules/vite/bin/vite.js", import.meta.url));
const result = spawnSync(process.execPath, [vite, "build", "--base=/king-bootstrap/"], {
  stdio: "inherit",
  env: { ...process.env, VITE_API_URL: "https://fitness-api.test" },
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
