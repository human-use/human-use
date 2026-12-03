import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { runClaude } from "../src/claude.js";

// On Windows an npm-installed `claude` is only claude.cmd, which spawn cannot start by name.
test("claude installed as a .cmd shim still starts", { skip: process.platform !== "win32" }, async () => {
  const root = mkdtempSync(join(tmpdir(), "hu-claude-"));
  const bin = join(root, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "cli.js"), `let input = ""; process.stdin.on("data", chunk => { input += chunk; }); process.stdin.on("end", () => console.log(JSON.stringify({ type: "result", result: "got " + input, is_error: false })));\n`);
  // npm's shims name the script as %dp0%\<path>
  writeFileSync(join(bin, "claude.cmd"), ["@ECHO off", "SETLOCAL", "SET dp0=%~dp0", String.raw`"node"  "%dp0%\cli.js" %*`, ""].join("\r\n"));
  const saved = { path: process.env.PATH, bin: process.env.HUMAN_USE_CLAUDE_BIN };
  process.env.PATH = `${bin}${delimiter}${saved.path ?? ""}`;
  delete process.env.HUMAN_USE_CLAUDE_BIN;
  try {
    const run = await runClaude({ args: ["-p"], stdin: "hello", cwd: root, timeoutMs: 15_000 });
    assert.equal(run.ok, true);
    assert.equal(run.text, "got hello");
  } finally {
    process.env.PATH = saved.path;
    if (saved.bin !== undefined) process.env.HUMAN_USE_CLAUDE_BIN = saved.bin;
    rmSync(root, { recursive: true, force: true });
  }
});
