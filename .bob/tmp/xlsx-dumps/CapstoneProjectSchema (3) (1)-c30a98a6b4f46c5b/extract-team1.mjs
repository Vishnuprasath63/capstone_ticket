import { readFileSync } from "fs";
const DUMP_DIR = ".bob/tmp/xlsx-dumps/CapstoneProjectSchema (3) (1)-c30a98a6b4f46c5b";
const sheet = JSON.parse(readFileSync(`${DUMP_DIR}/Team1.json`, "utf-8"));
const base  = JSON.parse(readFileSync(`${DUMP_DIR}/baseFields.json`, "utf-8"));

const team1Code = sheet.rows.map(r => r[0] ?? "").join("\n");
const baseCode  = base.rows.map(r => r[0] ?? "").join("\n");

console.log("===== baseFields =====");
console.log(baseCode);
console.log("\n===== Team1 =====");
console.log(team1Code);
