import fs from "fs";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const root = process.cwd();
const assetsDir = path.join(root, "assets");
const svgPath = path.join(assetsDir, "imms-logo.svg");
const pngPath = path.join(assetsDir, "imms-logo.png");
const appJsonPath = path.join(root, "app.json");
const stringsXmlPath = path.join(root, "android/app/src/main/res/values/strings.xml");

// Remove extra / duplicate asset files
const extraFiles = ["imms-logo copy.svg", "LOGO.png", "new.png"];
for (const file of extraFiles) {
  const full = path.join(assetsDir, file);
  if (fs.existsSync(full)) {
    fs.rmSync(full, { force: true });
  }
}

// Render imms-logo.svg -> imms-logo.png if @resvg/resvg-js is available
if (fs.existsSync(svgPath)) {
  try {
    const { Resvg } = require("@resvg/resvg-js");
    const svg = fs.readFileSync(svgPath, "utf8");
    const resvg = new Resvg(svg, {
      fitTo: { mode: "width", value: 1024 },
      background: "#F7F6FA",
    });
    fs.writeFileSync(pngPath, resvg.render().asPng());
  } catch {}
}

// Sync imms-logo.png into standard Expo icon/splash files
if (fs.existsSync(pngPath)) {
  for (const target of [
    "icon.png",
    "splash-icon.png",
    "android-icon-foreground.png",
  ]) {
    fs.copyFileSync(pngPath, path.join(assetsDir, target));
  }
}

if (fs.existsSync(appJsonPath)) {
  const raw = JSON.parse(fs.readFileSync(appJsonPath, "utf8"));
  raw.expo = raw.expo || {};
  raw.expo.name = "IMMS";
  raw.expo.slug = "iim";
  raw.expo.icon = "./assets/imms-logo.png";
  raw.expo.userInterfaceStyle = "light";
  raw.expo.splash = {
    ...(raw.expo.splash || {}),
    image: "./assets/imms-logo.png",
    resizeMode: "contain",
    backgroundColor: "#F7F6FA",
  };
  raw.expo.android = {
    ...(raw.expo.android || {}),
    package: "com.techno.imms",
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

console.log("Cleaned extra assets, synced IMMS logo, and fixed app.json slug (iim).");
