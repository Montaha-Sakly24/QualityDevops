import { mkdirSync, writeFileSync } from "node:fs"
import { relative, resolve } from "node:path"
import ts from "typescript"
import { baselinePath } from "./baseline.mjs"

const { root, sha } = baselinePath(process.argv[2])
const output = resolve(process.argv[3] ?? "docs/mesures/v0/objet")
const components = ["backend-main", "frontend-main"]
const classes = []
const hierarchy = new Map()

function classId(node) {
  return node.getSourceFile().fileName + ":" + node.pos
}

function ancestorsOf(type, checker) {
  const ancestors = []
  const seen = new Set([type])
  let base = checker.getBaseTypes(type)?.[0]
  while (base) {
    if (seen.has(base) || base.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return null
    ancestors.push(base)
    seen.add(base)
    base = checker.getBaseTypes(base)?.[0]
  }
  return ancestors
}

function lcomSummary(rows) {
  const measured = rows.filter(row => row.lcom !== null)
  return {
    lcomApplicables: measured.length,
    lcomMoyen: measured.length ? measured.reduce((sum, row) => sum + row.lcom, 0) / measured.length : null,
  }
}

function polymorphismFactor() {
  let redefinitions = 0
  let possibilites = 0
  let pairesAncetreDescendantInternes = 0
  const descendants = new Map()
  for (const cls of hierarchy.values()) {
    for (const ancestor of cls.ancestors) {
      if (hierarchy.has(ancestor)) descendants.set(ancestor, (descendants.get(ancestor) ?? 0) + 1)
    }
  }
  for (const [id, cls] of hierarchy) {
    const parentMethods = new Set(cls.ancestors.flatMap(ancestor => hierarchy.get(ancestor)?.methods ?? []))
    const overridden = cls.methods.filter(method => parentMethods.has(method)).length
    const descendantCount = descendants.get(id) ?? 0
    redefinitions += overridden
    possibilites += (cls.methods.length - overridden) * descendantCount
    pairesAncetreDescendantInternes += descendantCount
  }
  const hierarchiesNonResolues = classes.filter(row => row.dit === null).length
  return {
    redefinitions,
    possibilites,
    pairesAncetreDescendantInternes,
    hierarchiesNonResolues,
    valeur: possibilites > 0 && !hierarchiesNonResolues ? redefinitions / possibilites : null,
  }
}

function fieldsUsed(method, checker, ownFields) {
  const used = new Set()
  function visit(node) {
    // Nested non-arrow functions have their own `this`.
    if (ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node) ||
        ts.isMethodDeclaration(node) || ts.isClassLike(node)) return
    if (ts.isPropertyAccessExpression(node) && node.expression.kind === ts.SyntaxKind.ThisKeyword) {
      const symbol = checker.getSymbolAtLocation(node.name)
      if (ownFields.has(symbol)) used.add(symbol)
    }
    if (ts.isElementAccessExpression(node) && node.expression.kind === ts.SyntaxKind.ThisKeyword &&
        ts.isStringLiteralLike(node.argumentExpression)) {
      const symbol = checker.getTypeAtLocation(node.expression).getProperty(node.argumentExpression.text)
      if (ownFields.has(symbol)) used.add(symbol)
    }
    ts.forEachChild(node, visit)
  }
  visit(method.body)
  return used
}

function classMetrics(node, file, checker) {
  const isStatic = member => Boolean(ts.getCombinedModifierFlags(member) & ts.ModifierFlags.Static)
  const instanceMembers = node.members.filter(member => !isStatic(member))
  const methodBodies = instanceMembers.flatMap(member => {
    if (ts.isMethodDeclaration(member) && member.body) return [member]
    if (ts.isPropertyDeclaration(member) && member.initializer &&
        (ts.isArrowFunction(member.initializer) || ts.isFunctionExpression(member.initializer))) {
      return [member.initializer]
    }
    return []
  })
  const fields = instanceMembers.filter(member =>
    ts.isPropertyDeclaration(member) && !methodBodies.includes(member.initializer))
  const constructor = node.members.find(member => ts.isConstructorDeclaration(member) && member.body)
  if (constructor) {
    fields.push(...constructor.parameters.filter(parameter => ts.isParameterPropertyDeclaration(parameter, constructor)))
  }
  const ownFields = new Set(fields.map(field => checker.getSymbolAtLocation(field.name)).filter(Boolean))
  const usage = methodBodies.map(method => fieldsUsed(method, checker, ownFields))
  let sharedPairs = 0
  let disjointPairs = 0
  for (let i = 0; i < usage.length; i++) {
    for (let j = i + 1; j < usage.length; j++) {
      if ([...usage[i]].some(field => usage[j].has(field))) sharedPairs++
      else disjointPairs++
    }
  }

  const hasExtends = node.heritageClauses?.some(clause => clause.token === ts.SyntaxKind.ExtendsKeyword)
  const ancestors = ancestorsOf(checker.getTypeAtLocation(node), checker)
  const methods = new Set()
  for (const member of instanceMembers) {
    if (!ts.isMethodDeclaration(member) && !(ts.isPropertyDeclaration(member) && methodBodies.includes(member.initializer))) continue
    if (ts.getCombinedModifierFlags(member) & ts.ModifierFlags.Private || ts.isPrivateIdentifier(member.name)) continue
    const name = checker.getSymbolAtLocation(member.name)?.getName()
    if (name !== undefined) methods.add(name)
  }
  hierarchy.set(classId(node), {
    methods: [...methods],
    ancestors: ancestors?.flatMap(type => (type.getSymbol()?.declarations ?? []).filter(ts.isClassLike).map(classId)) ?? [],
  })
  return {
    fichier: relative(root, file.fileName).replaceAll("\\", "/"),
    ligne: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1,
    classe: node.name?.text ?? "(anonyme)",
    methodesInstance: methodBodies.length,
    champsInstance: fields.length,
    pairesSansChampCommun: disjointPairs,
    pairesAvecChampCommun: sharedPairs,
    dit: hasExtends && !ancestors?.length ? null : (ancestors?.length ?? null),
    lcom: methodBodies.length >= 2 && usage.some(used => used.size > 0)
      ? Math.max(0, disjointPairs - sharedPairs)
      : null,
  }
}

for (const component of components) {
  const folder = resolve(root, component)
  const configFile = resolve(folder, component === "frontend-main" ? "tsconfig.app.json" : "tsconfig.json")
  const config = ts.readConfigFile(configFile, ts.sys.readFile)
  if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, "\n"))
  const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, folder)
  const files = ts.sys.readDirectory(resolve(folder, "src"), [".ts", ".tsx"], ["**/*.d.ts"]).sort()
  const program = ts.createProgram(files, options)
  const checker = program.getTypeChecker()

  for (const path of files) {
    const file = program.getSourceFile(path)
    function visit(node) {
      if (ts.isClassLike(node) && !(ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Ambient)) {
        classes.push(classMetrics(node, file, checker))
      }
      ts.forEachChild(node, visit)
    }
    visit(file)
  }
}

const report = {
  commit: sha,
  typescript: ts.version,
  totalClasses: classes.length,
  ...lcomSummary(classes),
  pf: polymorphismFactor(),
  resume: Object.fromEntries(components.map(component => {
    const rows = classes.filter(row => row.fichier.startsWith(component + "/"))
    return [component, {
      classes: rows.length,
      methodesInstance: rows.reduce((sum, row) => sum + row.methodesInstance, 0),
      ditNonResolus: rows.filter(row => row.dit === null).length,
      ditMax: rows.reduce((max, row) => Math.max(max, row.dit ?? 0), 0),
      ...lcomSummary(rows),
      lcomPositifs: rows.filter(row => row.lcom > 0).length,
    }]
  })),
  classes,
}

mkdirSync(output, { recursive: true })
writeFileSync(resolve(output, "metriques-objet.json"), JSON.stringify(report, null, 2) + "\n")
console.log(JSON.stringify({
  totalClasses: report.totalClasses,
  lcomApplicables: report.lcomApplicables,
  lcomMoyen: report.lcomMoyen,
  pf: report.pf,
  resume: report.resume,
}, null, 2))
