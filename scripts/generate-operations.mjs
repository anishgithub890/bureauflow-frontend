// Lists every operation in the API contract. The proxy forwards only these.
import { readFile, writeFile } from "node:fs/promises";
import { parse } from "yaml";

const METHODS = ["get", "post", "put", "patch", "delete"];

const contract = parse(await readFile("api/openapi.yaml", "utf8"));
const operations = Object.entries(contract.paths).flatMap(([path, item]) =>
  METHODS.filter((method) => item[method]).map((method) => ({ method: method.toUpperCase(), path })),
);

const rows = operations.map(({ method, path }) => `  { method: "${method}", path: "${path}" },`);
await writeFile(
  "src/generated/operations.ts",
  `// Generated from api/openapi.yaml by "pnpm generate". Do not edit.\nexport const operations = [\n${rows.join("\n")}\n] as const;\n`,
);
