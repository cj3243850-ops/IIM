import fs from "fs";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const root = process.cwd();
const svgPath = path.join(root, "assets/imms-logo.svg");
const pngPath = path.join(root, "assets/imms-logo.png");
const appJsonPath = path.join(root, "app.json");
const stringsXmlPath = path.join(root, "android/app/src/main/res/values/strings.xml");

if (!fs.existsSync(svgPath)) {
  throw new Error("assets/imms-logo.svg not found in apps/mobile");
}

let renderedPng = false;
try {
  const { Resvg } = require("@resvg/resvg-js");
  const svg = fs.readFileSync(svgPath, "utf8");
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 1024 },
    background: "#F7F6FA",
  });
  fs.writeFileSync(pngPath, resvg.render().asPng());
  renderedPng = true;
} catch {}

if (!renderedPng && !fs.existsSync(pngPath)) {
  if (fs.existsSync(path.join(root, "assets/icon.png"))) {
    fs.copyFileSync(path.join(root, "assets/icon.png"), pngPath);
  }
}

if (fs.existsSync(appJsonPath)) {
  const raw = JSON.parse(fs.readFileSync(appJsonPath, "utf8"));
  raw.expo = raw.expo || {};
  raw.expo.name = "IMMS";
  raw.expo.icon = "./assets/imms-logo.png";
  raw.expo.splash = {
    ...(raw.expo.splash || {}),
    image: "./assets/imms-logo.png",
    resizeMode: "contain",
    backgroundColor: "#F7F6FA",
  };
  raw.expo.android = {
    ...(raw.expo.android || {}),
    adaptiveIcon: {
      ...(raw.expo.android?.adaptiveIcon || {}),
      foregroundImage: "./assets/imms-logo.png",
      backgroundColor: "#ECE2FB",
    },
  };
  fs.writeFileSync(appJsonPath, JSON.stringify(raw, null, 2) + "\n");
}

if (fs.existsSync(stringsXmlPath)) {
  const xml = `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <string name="app_name">IMMS</string>\n</resources>\n`;
  fs.writeFileSync(stringsXmlPath, xml, "utf8");
}

console.log("Synced imms-logo.png, app.json, and strings.xml");
