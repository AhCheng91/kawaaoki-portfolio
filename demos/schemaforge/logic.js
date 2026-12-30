(function (host, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else host.SchemaForge = factory();
})(typeof window === "undefined" ? globalThis : window, function () {
  "use strict";

  const draft = "https://json-schema.org/draft/2020-12/schema";
  const quote = JSON.stringify;
  const upperFirst = word => word.charAt(0).toUpperCase() + word.slice(1);
  const words = name => String(name).replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2").match(/[\p{L}\p{N}]+/gu) || [];

  function titleCase(name) {
    return words(name).map(upperFirst).join(" ") || String(name) || "Value";
  }

  function identifier(name) {
    const label = words(name).map(upperFirst).join("") || "Value";
    return /^\p{ID_Start}/u.test(label) ? label : "_" + label;
  }

  function isDate(value) {
    if (!/^\d{4}-\d\d-\d\d$/.test(value)) return false;
    const [y, m, d] = value.split("-").map(Number);
    const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    return d > 0 && d <= [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m];
  }

  const time = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
  const patterns = {
    "date-time": s => s[10] === "T" && isDate(s.slice(0, 10)) && time.test(s.slice(11)),
    date: isDate,
    time: s => time.test(s),
    email: s => /^(?!.*\.\.)[a-z0-9_+-](?:[a-z0-9._+-]*[a-z0-9_+-])?@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(s),
    uri: s => /^(?:https?|ftp):\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d{1,4})?(?:[/?#][^\s<>"\\]*)?$/i.test(s),
    uuid: s => /^[\da-f]{8}-(?:[\da-f]{4}-)[1-5][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(s),
    ipv4: s => s.split(".").length === 4 && s.split(".").every(part => /^(?:0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255)
  };

  function stringHints(values, enums) {
    for (const [format, matches] of Object.entries(patterns)) {
      if (values.every(matches)) return { format };
    }
    if (!enums || values.length < 4) return {};
    const counts = new Map();
    for (const value of values) {
      if (!value.trim() || value.length > 32) return {};
      counts.set(value, (counts.get(value) || 0) + 1);
      if (counts.size > 6) return {};
    }
    if (counts.size > 1 && [...counts.values()].every(n => n >= 2)) return { enum: [...counts.keys()] };
    return {};
  }

  function kindOf(value) {
    if (value === null) return "null";
    if (Array.isArray(value)) return "array";
    if (typeof value === "number" && !Number.isFinite(value)) throw new Error("Number outside the supported range");
    if (!["number", "object", "string", "boolean"].includes(typeof value)) throw new Error("Expected a JSON value");
    return typeof value;
  }

  // Group observations by type before descending. Only objects at the current
  // path contribute to the denominator for their children's required flags.
  function infer(samples, { enums = true, bounds = false } = {}) {
    if (!Array.isArray(samples) || !samples.length) throw new Error("Provide at least one JSON sample");
    function merge(values) {
      if (!values.length) return { kind: "unknown", note: "No array items observed" };
      const groups = new Map();
      for (const value of values) {
        const kind = kindOf(value);
        if (!groups.has(kind)) groups.set(kind, []);
        groups.get(kind).push(value);
      }
      const nodes = Array.from(groups, ([kind, group]) => {
        if (kind === "object") {
          const fields = new Map();
          for (const object of group) {
            for (const [key, value] of Object.entries(object)) {
              if (!fields.has(key)) fields.set(key, []);
              fields.get(key).push(value);
            }
          }
          return { kind, fields: Array.from(fields, ([key, seen]) => ({
            key, required: seen.length === group.length, node: merge(seen)
          })) };
        }
        if (kind === "array") return { kind, items: merge(group.flat()) };
        const node = { kind, example: group[0] };
        if (kind === "number" && group.every(Number.isInteger)) node.kind = "integer";
        if (kind === "string") Object.assign(node, stringHints(group, enums));
        if (bounds && (kind === "string" || kind === "number")) {
          let min = Infinity, max = -Infinity;
          for (const entry of group) {
            const size = kind === "string" ? [...entry].length : entry;
            min = Math.min(min, size);
            max = Math.max(max, size);
          }
          Object.assign(node, { min, max });
        }
        return node;
      });
      return nodes.length === 1 ? nodes[0] : { kind: "union", branches: nodes };
    }
    return merge(samples);
  }

  function toJSONSchema(tree, { title = "Root", strict = false, id } = {}) {
    function schema(node, label) {
      const result = label ? { title: label } : {};
      if (node.kind === "unknown") return {};
      if (node.kind === "union") return { ...result, anyOf: node.branches.map(item => schema(item)) };
      result.type = node.kind;
      if (node.fields) {
        result.properties = Object.fromEntries(node.fields.map(f => [f.key, schema(f.node, titleCase(f.key))]));
        result.required = node.fields.filter(f => f.required).map(f => f.key);
        if (strict) result.additionalProperties = false;
      }
      if (node.items) result.items = schema(node.items);
      if (node.enum) result.enum = node.enum;
      if (node.format) result.format = node.format;
      if (node.min !== undefined) {
        result[node.kind === "string" ? "minLength" : "minimum"] = node.min;
        result[node.kind === "string" ? "maxLength" : "maximum"] = node.max;
      }
      if ("example" in node) result.examples = [node.example];
      return result;
    }
    return { $schema: draft, ...(id ? { $id: id } : {}), ...schema(tree, title) };
  }

  function rootName(root) {
    const name = identifier(root);
    return name === "Record" ? "RecordValue" : name;
  }

  function toTypeScript(tree, { root = "Root" } = {}) {
    const declarations = [];
    const used = new Set();
    function unique(base) {
      let name = base;
      for (let i = 2; used.has(name); i++) name = base + i;
      used.add(name);
      return name;
    }
    function render(node, path, assigned) {
      if (node.fields) {
        if (!node.fields.length) return "Record<string, unknown>";
        const name = assigned || unique(path);
        const index = declarations.push("") - 1;
        const fields = node.fields.map(f => {
          const key = /^[$A-Z_a-z][$\w]*$/.test(f.key) ? f.key : quote(f.key);
          return "  " + key + (f.required ? "" : "?") + ": " + render(f.node, name + identifier(f.key)) + ";";
        });
        declarations[index] = "export interface " + name + " {\n" + fields.join("\n") + "\n}";
        return name;
      }
      if (node.items) {
        const itemName = path.endsWith("Items") ? path.slice(0, -1) : path + "Item";
        const type = render(node.items, itemName);
        return (node.items.branches || node.items.enum ? "(" + type + ")" : type) + "[]";
      }
      if (node.branches) return node.branches.map(branch => render(branch, path)).join(" | ");
      if (node.enum) return node.enum.map(value => quote(value)).join(" | ");
      return node.kind === "integer" ? "number" : node.kind;
    }
    const name = unique(rootName(root));
    if (tree.fields?.length) render(tree, name, name);
    else {
      const type = render(tree, tree.branches ? name + "Object" : name);
      declarations.unshift("export type " + name + " = " + type + ";");
    }
    return declarations.join("\n\n") + "\n";
  }

  function toZod(tree, { root = "Root", strict = false } = {}) {
    const name = rootName(root);
    const formats = {
      "date-time": ".datetime({ offset: true })", date: ".date()", time: ".regex(" + time + ")",
      email: ".email()", uri: ".url()", uuid: ".uuid()", ipv4: '.ip({ version: "v4" })'
    };
    function render(node, depth = 0) {
      if (node.fields) {
        const pad = "  ".repeat(depth);
        const entries = node.fields.map(f => {
          const key = f.key === "__proto__" ? '["__proto__"]' : quote(f.key);
          return pad + "  " + key + ": " + render(f.node, depth + 1) + (f.required ? "" : ".optional()") + ",";
        });
        return "z.object({" + (entries.length ? "\n" + entries.join("\n") + "\n" + pad : "") + "})" + (strict ? ".strict()" : "");
      }
      if (node.items) return "z.array(" + render(node.items, depth) + ")";
      if (node.branches) {
        const types = node.branches.filter(b => b.kind !== "null").map(b => render(b, depth));
        const union = types.length === 1 ? types[0] : "z.union([" + types.join(", ") + "])";
        return union + (types.length < node.branches.length ? ".nullable()" : "");
      }
      if (node.enum) return "z.enum([" + node.enum.map(v => quote(v)).join(", ") + "])";
      let result = node.kind === "integer" ? "z.number().int()" : "z." + node.kind + "()";
      if (node.format) result += formats[node.format];
      if (node.min !== undefined) result += ".min(" + node.min + ").max(" + node.max + ")";
      return result;
    }
    return 'import { z } from "zod";\n\nexport const ' + name + "Schema = " + render(tree) +
      ";\n\nexport type " + name + " = z.infer<typeof " + name + "Schema>;\n";
  }

  function summarize(tree) {
    const stats = { fields: 0, required: 0, optional: 0, depth: 0, types: [], notes: [] };
    function visit(node, depth, path) {
      stats.depth = Math.max(stats.depth, depth);
      if (node.branches) {
        for (const branch of node.branches) visit(branch, depth, path);
        return;
      }
      if (!stats.types.includes(node.kind)) stats.types.push(node.kind);
      if (node.note) stats.notes.push(path + ": " + node.note);
      if (node.items) visit(node.items, depth + 1, path + "[]");
      for (const field of node.fields || []) {
        stats.fields++;
        stats[field.required ? "required" : "optional"]++;
        visit(field.node, depth + 1, path + "." + field.key);
      }
    }
    visit(tree, 0, "$");
    return stats;
  }

  function generate(samples, options = {}) {
    const tree = infer(samples, options);
    return {
      schema: quote(toJSONSchema(tree, options), null, 2) + "\n",
      ts: toTypeScript(tree, options), zod: toZod(tree, options), stats: summarize(tree)
    };
  }

  // Some engines omit offsets for unexpected characters. Walk the valid
  // prefix only on that error path, skipping escaped quotes inside strings.
  function errorOffset(text) {
    let at = 0;
    const scalar = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y;
    function peek() {
      while (at < text.length && /[ \t\n\r]/.test(text[at])) at++;
      return text[at];
    }
    function read() {
      const start = peek();
      if (start !== "[" && start !== "{") {
        scalar.lastIndex = at;
        if (!scalar.test(text)) return false;
        at = scalar.lastIndex;
        return true;
      }
      const end = start === "[" ? "]" : "}";
      at++;
      if (peek() !== end) {
        while (true) {
          if (start === "{") {
            if (peek() !== '"' || !read() || peek() !== ":") return false;
            at++;
          }
          if (!read()) return false;
          if (peek() !== ",") break;
          at++;
        }
      }
      if (peek() !== end) return false;
      at++;
      return true;
    }
    try { if (read()) peek(); } catch { return at; }
    return at;
  }

  function parseSample(text) {
    try {
      return { value: JSON.parse(text) };
    } catch (error) {
      const message = error.message;
      const position = Number(message.match(/position (\d+)/)?.[1] ?? errorOffset(text));
      const lines = text.slice(0, position).split(/\r\n?|\n/);
      return {
        error: message.split(" at position ")[0].split(', "')[0],
        line: Number(message.match(/line (\d+)/)?.[1] || lines.length),
        column: Number(message.match(/column (\d+)/)?.[1] || lines.at(-1).length + 1)
      };
    }
  }

  return { parseSample, rootName, infer, toJSONSchema, toTypeScript, toZod, generate, summarize, titleCase, identifier };
});
