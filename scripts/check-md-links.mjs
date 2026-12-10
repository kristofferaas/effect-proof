import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".md")) out.push(full);
  }
  return out;
}

function stripCode(markdown) {
  return markdown.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
}

function destinations(markdown) {
  const found = [];
  const inline = /!?\[[^\]]*\]\(([^)]+)\)/g;
  for (const match of markdown.matchAll(inline)) {
    found.push(match[1].trim());
  }
  const reference = /^\s*\[[^\]]+\]:\s+(\S+)/gm;
  for (const match of markdown.matchAll(reference)) {
    found.push(match[1].trim());
  }
  return found;
}

function isExternal(target) {
  return (
    target.startsWith("http://") ||
    target.startsWith("https://") ||
    target.startsWith("mailto:") ||
    target.startsWith("#")
  );
}

const files = walk(root);
const errors = [];

for (const file of files) {
  const text = stripCode(fs.readFileSync(file, "utf8"));
  for (const raw of destinations(text)) {
    const withoutAngles =
      raw.startsWith("<") && raw.endsWith(">") ? raw.slice(1, -1) : raw;
    const target = withoutAngles.split(/\s+/)[0] ?? "";
    const pathOnly = target.split("#")[0] ?? "";
    if (pathOnly.length === 0 || isExternal(pathOnly)) continue;
    const absolute = path.resolve(path.dirname(file), pathOnly);
    if (!fs.existsSync(absolute)) {
      errors.push(`${path.relative(root, file)} -> ${target}`);
    }
  }
}

if (errors.length > 0) {
  console.error("Broken relative markdown links:");
  for (const error of errors) console.error(`  ${error}`);
  process.exit(1);
}

console.log(`Checked relative links in ${files.length} markdown files.`);
