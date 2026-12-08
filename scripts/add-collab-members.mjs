import { randomBytes, createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const [accessDirectory, ...names] = process.argv.slice(2);
if (!accessDirectory || !names.length || names.some((name) => !/^[a-z]+\.[a-z]+$/u.test(name)) ||
    new Set(names).size !== names.length) throw new Error("Usage: node scripts/add-collab-members.mjs ACCESS_DIRECTORY name.surname ...");
const pepper = (await readFile(join(accessDirectory, "code-pepper.txt"), "utf8")).trim();
if (!/^[a-f0-9]{64}$/u.test(pepper)) throw new Error("Invalid pepper file");
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const members = names.map((name) => {
  const code = [...randomBytes(20)].map((byte) => alphabet[byte & 31]).join("").match(/.{1,5}/gu).join("-");
  const hash = createHash("sha256").update(`${pepper}:${code.replaceAll("-", "")}`).digest("hex");
  return { name, code, hash };
});
const stamp = new Date().toISOString().slice(0, 10);
await writeFile(join(accessDirectory, `new-member-codes-${stamp}.txt`),
  members.map(({ name, code }) => `${name}: ${code}`).join("\n") + "\n", { flag: "wx", mode: 0o600 });
await writeFile(join(accessDirectory, `new-members-${stamp}.sql`),
  members.map(({ name, hash }) => `INSERT INTO members(id, code_hash, active) VALUES ('${name}', '${hash}', 1);`).join("\n") + "\n", { flag: "wx", mode: 0o600 });
console.log(`Prepared ${members.length} member codes in ${accessDirectory}`);
