const { spawnSync } = require("node:child_process");
const { readdirSync } = require("node:fs");
const path = require("node:path");

const SRC_DIR = path.resolve(__dirname, "..", "src");
const JAVASCRIPT_EXTENSIONS = new Set([".js", ".cjs", ".mjs"]);

function findJavaScriptFiles(directory) {
  const files = [];

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...findJavaScriptFiles(entryPath));
    } else if (
      entry.isFile() &&
      JAVASCRIPT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())
    ) {
      files.push(entryPath);
    }
  }

  return files;
}

const files = findJavaScriptFiles(SRC_DIR).sort();

if (files.length === 0) {
  console.error("No JavaScript source files found under src.");
  process.exit(1);
}

let failed = false;

for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], {
    stdio: "inherit",
  });

  if (result.status !== 0) {
    failed = true;
    console.error(`Syntax check failed: ${path.relative(process.cwd(), file)}`);
  }
}

if (failed) {
  process.exit(1);
}

console.log(`Syntax check passed for ${files.length} file(s) under src.`);
