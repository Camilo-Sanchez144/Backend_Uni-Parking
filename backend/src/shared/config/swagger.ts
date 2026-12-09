import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";

export const swaggerSpec = parse(
  fs.readFileSync(path.resolve(process.cwd(), "openapi.yaml"), "utf8"),
);