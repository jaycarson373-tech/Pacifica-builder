#!/usr/bin/env node
// Copies shared/src/* into apps/<app>/src/shared/ so every app stays self-contained
// for Vercel (Root Directory = apps/<app>). Run after editing anything in shared/src.
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "shared", "src");
const apps = readdirSync(join(root, "apps"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

for (const app of apps) {
  const dest = join(root, "apps", app, "src", "shared");
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
  console.log(`synced shared -> apps/${app}/src/shared`);
}
