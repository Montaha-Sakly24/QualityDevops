import { execFileSync } from "node:child_process"
import { resolve } from "node:path"

export function baselinePath(path) {
  if (!path) throw new Error("Indiquer le chemin du worktree v0-baseline.")
  const root = resolve(path)
  const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim()
  const sha = git("rev-parse", "HEAD")
  if (sha !== git("rev-parse", "v0-baseline^{commit}") ||
      git("status", "--porcelain", "--untracked-files=no")) {
    throw new Error("Le worktree doit être sur v0-baseline et ses fichiers suivis doivent être intacts.")
  }
  return { root, sha }
}
