import app from "../../src/app"
import { getFullSwaggerSpec } from "../../src/swagger/swagger"

const spec: any = getFullSwaggerSpec()

// Cherche dans les routeurs d'Express une route qui accepte cette méthode et cette adresse.
function routeExists(stack: any[], method: string, path: string): boolean {
  return stack.some((layer) => {
    if (layer.route)
      return layer.route.methods[method] === true && layer.match(path)
    if (!layer.handle.stack || !layer.match(path)) return false
    return routeExists(
      layer.handle.stack,
      method,
      path.slice(layer.path.length) || "/",
    )
  })
}

// Rassemble tous les liens internes ($ref) de la documentation.
function collectRefs(value: any): string[] {
  if (value === null || typeof value !== "object") return []
  const own = typeof value.$ref === "string" ? [value.$ref] : []
  return [...own, ...Object.values(value).flatMap(collectRefs)]
}

describe("Documentation Swagger", () => {
  it("ne décrit que des routes qui existent", () => {
    const missing = Object.entries<any>(spec.paths).flatMap(([path, methods]) =>
      Object.keys(methods)
        .filter(
          (method) =>
            !routeExists(app.router.stack, method, path.replace(/\{\w+\}/g, "id")),
        )
        .map((method) => `${method} ${path}`),
    )

    expect(missing).toEqual([])
  })

  it("n'a aucun lien interne cassé", () => {
    const broken = collectRefs(spec).filter(
      (ref) =>
        ref
          .slice(2)
          .split("/")
          .reduce((node, key) => node?.[key], spec) === undefined,
    )

    expect([...new Set(broken)]).toEqual([])
  })

  it("présente tous les modules de l'API", () => {
    const documented = Object.keys(spec.paths)

    expect(documented).toEqual(
      expect.arrayContaining(["/api/reports", "/api/user-stories"]),
    )
  })
})
