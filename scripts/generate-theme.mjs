// Gives the Keycloak theme the app's colors, font and icon, so that they are defined only once.
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";

const RESOURCES = "keycloak-theme/bureauflow/login/resources";
const FONT = "node_modules/@fontsource-variable/public-sans";

const styles = await readFile("src/app/globals.css", "utf8");
const tokens = styles.match(/^:root \{[^}]*\}/m)?.[0];
const fontFamily = styles.match(/--font-sans: ([^;]+);/)?.[1];
if (!tokens || !fontFamily) throw new Error("src/app/globals.css has no :root tokens or no --font-sans");

await rm(`${RESOURCES}/generated`, { recursive: true, force: true });
await mkdir(`${RESOURCES}/generated/files`, { recursive: true });
await writeFile(
  `${RESOURCES}/generated/tokens.css`,
  `/* Generated from src/app/globals.css by "pnpm generate". Do not edit. */\n${tokens}\n\n:root {\n  --font-sans: ${fontFamily};\n}\n`,
);

const font = await readFile(`${FONT}/index.css`, "utf8");
await writeFile(`${RESOURCES}/generated/font.css`, font);
const files = [...font.matchAll(/url\(\.\/(files\/[\w-]+\.woff2)\)/g)].map((match) => match[1]);
await Promise.all(files.map((file) => cp(`${FONT}/${file}`, `${RESOURCES}/generated/${file}`)));
await cp(`${FONT}/LICENSE`, `${RESOURCES}/generated/files/LICENSE`);
await cp("src/app/icon.svg", `${RESOURCES}/generated/icon.svg`);
