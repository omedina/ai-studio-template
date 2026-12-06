import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STUDIO_CONFIG = JSON.parse(readFileSync(path.join(REPO_ROOT, "studio.config.json"), "utf8"));
const SCOPE = STUDIO_CONFIG.scope || "@studio";

const WORKSPACES = {
  core: { dir: "packages/core", allowed: [], pure: true },
  web: { dir: "apps/web", allowed: ["core"], pure: false },
};

const FRAMEWORK_MODULES_FORBIDDEN_IN_PURE = ["next", "react", "react-dom"];

function workspaceForFile(absPath) {
  const rel = path.relative(REPO_ROOT, absPath).split(path.sep).join("/");
  for (const [name, ws] of Object.entries(WORKSPACES)) {
    if (rel === ws.dir || rel.startsWith(`${ws.dir}/`)) return name;
  }
  return undefined;
}

function bareModuleName(specifier) {
  if (specifier.startsWith("@")) {
    const parts = specifier.split("/");
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : specifier;
  }
  return specifier.split("/")[0] ?? specifier;
}

function checkSpecifier(context, node, specifier) {
  const filename = context.filename ?? context.getFilename();
  const from = workspaceForFile(filename);
  if (!from || typeof specifier !== "string") return;
  const { allowed, pure } = WORKSPACES[from];

  if (specifier.startsWith(".")) {
    const target = workspaceForFile(path.resolve(path.dirname(filename), specifier));
    if (target && target !== from) {
      context.report({
        node,
        messageId: "relativeCrossPackage",
        data: { from, target, scope: SCOPE },
      });
    }
    return;
  }

  if (specifier.startsWith(`${SCOPE}/`)) {
    const target = specifier.slice(SCOPE.length + 1).split("/")[0];
    if (target && target !== from && !allowed.includes(target)) {
      context.report({
        node,
        messageId: "forbiddenWorkspace",
        data: { from, target, allowed: allowed.length ? allowed.join(", ") : "none" },
      });
    }
    return;
  }

  if (pure) {
    const bare = bareModuleName(specifier);
    if (FRAMEWORK_MODULES_FORBIDDEN_IN_PURE.includes(bare)) {
      context.report({ node, messageId: "frameworkInPure", data: { from, module: bare } });
    }
  }
}

/** @type {import("eslint").Rule.RuleModule} */
const enforceDag = {
  meta: {
    type: "problem",
    docs: { description: "Enforce workspace package dependency boundaries (pure core vs. web app)." },
    schema: [],
    messages: {
      forbiddenWorkspace: "'{{from}}' may not depend on '{{target}}'. Allowed: {{allowed}}.",
      relativeCrossPackage:
        "'{{from}}' reaches into '{{target}}' via a relative path. Import '{{scope}}/{{target}}' instead.",
      frameworkInPure:
        "'{{from}}' is a pure domain package and may not import framework module '{{module}}'.",
    },
  },
  create(context) {
    const visitSource = (node) => {
      if (node.source && node.source.type === "Literal") checkSpecifier(context, node, node.source.value);
    };
    return {
      ImportDeclaration: visitSource,
      ExportNamedDeclaration: visitSource,
      ExportAllDeclaration: visitSource,
      ImportExpression(node) {
        if (node.source && node.source.type === "Literal") checkSpecifier(context, node, node.source.value);
      },
    };
  },
};

export default {
  meta: { name: "studio-boundaries" },
  rules: { "enforce-dag": enforceDag },
};
