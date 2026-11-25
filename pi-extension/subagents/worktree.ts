import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";

export interface SubagentWorktree {
  path: string;
  branch: string;
  cwd: string;
}

/** Create from committed HEAD only; ownership and eventual cleanup belong to the user. */
export function createSubagentWorktree(cwd: string, name: string, id: string): SubagentWorktree {
  const git = (...args: string[]) => execFileSync("git", ["-C", cwd, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
  let repoRoot: string;
  try {
    repoRoot = git("rev-parse", "--show-toplevel");
  } catch {
    throw new Error(`Cannot isolate subagent: cwd is not a git working tree: ${cwd}`);
  }
  const safeName = name.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "subagent";
  const branch = `subagent/${safeName}-${id}`;
  // Use the shared repo's directory, including when called from a linked worktree.
  const commonDir = resolve(cwd, git("rev-parse", "--git-common-dir"));
  const sharedRoot = dirname(commonDir);
  const ignored = spawnSync("git", ["-C", sharedRoot, "check-ignore", "-q", ".worktrees/"]);
  const base = ignored.status === 0
    ? join(sharedRoot, ".worktrees")
    : join(tmpdir(), "pi-subagent-worktrees", basename(sharedRoot));
  const path = join(base, `subagent-${safeName}-${id}`);
  mkdirSync(base, { recursive: true });
  git("worktree", "add", "-b", branch, path, "HEAD");
  return { path, branch, cwd: join(path, relative(realpathSync(repoRoot), realpathSync(cwd))) };
}
