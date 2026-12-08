import { execFileSync } from "node:child_process"
import { resolve } from "node:path"

// Le tag mesuré vient de REF (v0-baseline par défaut, v1-final pour la re-mesure).
export function baselinePath(path, ref = process.env.REF || "v0-baseline") {
  if (!path) throw new Error(`Indiquer le chemin du worktree ${ref}.`)
  const root = resolve(path)
  const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim()
  const sha = git("rev-parse", "HEAD")
  if (sha !== git("rev-parse", `${ref}^{commit}`) ||
      git("status", "--porcelain", "--untracked-files=no")) {
    throw new Error(`Le worktree doit être sur ${ref} et ses fichiers suivis doivent être intacts.`)
  }
  return { root, sha }
}
