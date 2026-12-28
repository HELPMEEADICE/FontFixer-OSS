import sharp from "sharp";
import { writeFileSync, readFileSync } from "node:fs";
const packages = [
  "react",
  "react-dom",
  "scheduler",
  "zod",
  "lucide-react",
  "@fontsource/material-icons",
  "@material/material-color-utilities",
];
writeFileSync(
  "public/THIRD_PARTY.txt",
  packages
    .map(
      (name) =>
        name + "\n" + readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
    )
    .join("\n\n"),
);
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" rx="40" fill="#6545cd"/><path fill="white" d="M31 26H98L94 43H54L51 59H83L79 75H48L42 104H21Z"/><path fill="#dbfc85" d="M95 63Q97 84 117 86Q97 88 95 109Q93 88 73 86Q93 84 95 63"/></svg>';
writeFileSync("public/icon.svg", svg);
for (const n of [16, 32, 48, 128])
  await sharp(Buffer.from(svg))
    .resize(n)
    .png()
    .toFile("public/icon" + n + ".png");
