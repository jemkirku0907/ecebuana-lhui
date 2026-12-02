import { execSync } from "node:child_process";
import { existsSync, renameSync } from "node:fs";
import { resolve } from "node:path";

const apiDir = resolve("app/api");
const backupDir = resolve(".api-backup-static");

if (existsSync(apiDir)) {
  renameSync(apiDir, backupDir);
}

try {
  execSync("npx next build", {
    stdio: "inherit",
    env: {
      ...process.env,
      STATIC_EXPORT: "1",
      NEXT_PUBLIC_BASE_PATH: "",
    },
  });
} finally {
  if (existsSync(backupDir)) {
    renameSync(backupDir, apiDir);
  }
}
