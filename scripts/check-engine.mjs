import { readdirSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import ts from "typescript";

const root = resolve("packages/engine/src");
const files = new Set();
// Only regular files are eligible. Do not follow symlinks or package trees.
function collect(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory() && entry.name !== "node_modules") collect(path);
    if (entry.isFile() && path.endsWith(".ts")) files.add(path);
  }
}
collect(root);

for (const file of files) {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest);

  function fail(position, reason) {
    const { line, character } = source.getLineAndCharacterOfPosition(position);
    console.error(`${relative(root, file)}:${line + 1}:${character + 1} ${reason}`);
    process.exitCode = 1;
  }

  for (const ref of [
    ...source.typeReferenceDirectives,
    ...source.libReferenceDirectives,
    ...source.referencedFiles,
  ]) {
    fail(ref.pos, "Triple-slash references are forbidden in the engine.");
  }

  function checkImport(node, specifier) {
    if (specifier && ts.isStringLiteralLike(specifier)) {
      const path = specifier.text;
      // Resolve NodeNext .js specifiers to their .ts sources.
      if (path.startsWith("./") || path.startsWith("../")) {
        const target = resolve(dirname(file), path.replace(/\.js$/, ".ts"));
        if (files.has(target)) return;
      }
    }
    fail(node.getStart(source), "Use a relative literal import of an engine source file.");
  }

  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) checkImport(node, node.moduleSpecifier);
    } else if (ts.isImportTypeNode(node)) {
      checkImport(node, node.argument.literal);
    } else if (ts.isExternalModuleReference(node)) {
      checkImport(node, node.expression);
    } else if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        checkImport(node, node.arguments[0]);
      } else if (ts.isIdentifier(node.expression) && node.expression.text === "require") {
        fail(node.getStart(source), "CommonJS require is forbidden in the engine.");
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
