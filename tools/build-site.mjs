import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generate, normalizeUrl } from "./generate-qr.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "_site");
const FILES = ["index.html", "qr.html", "404.html", "site.config.js", ".nojekyll", "favicon.ico"];

async function readConfiguredUrl() {
  try {
    const config = await fs.readFile(path.join(ROOT, "site.config.js"), "utf8");
    const match = config.match(/siteUrl\s*:\s*["']([^"']*)["']/);
    return match ? match[1].trim() : "";
  } catch {
    return "";
  }
}

async function build() {
  const rawUrl =
    process.argv.slice(2).find((argument) => !argument.startsWith("--")) ||
    process.env.SITE_URL ||
    (await readConfiguredUrl());

  if (rawUrl) {
    const url = normalizeUrl(rawUrl);
    if (!url) {
      throw new Error("SITE_URL 不是有效的 http(s) 地址：" + rawUrl);
    }
    await generate(url);
  } else {
    console.warn("⚠️  未提供 SITE_URL，本次构建不会生成二维码。");
  }

  await fs.rm(OUT, { recursive: true, force: true });
  await fs.mkdir(OUT, { recursive: true });

  for (const file of FILES) {
    await fs.copyFile(path.join(ROOT, file), path.join(OUT, file));
  }

  await fs.cp(path.join(ROOT, "assets"), path.join(OUT, "assets"), {
    recursive: true,
  });

  const cname = path.join(ROOT, "CNAME");
  try {
    await fs.access(cname);
    await fs.copyFile(cname, path.join(OUT, "CNAME"));
  } catch {
    // CNAME is optional.
  }

  let qrReady = false;
  try {
    await fs.access(path.join(OUT, "assets", "qr-code.png"));
    await fs.access(path.join(OUT, "assets", "qr-code.svg"));
    qrReady = true;
  } catch {
    console.warn("⚠️  _site 中没有二维码文件，二维码页面会显示部署提示。");
  }

  console.log(`\n站点已构建到 ${OUT}`);
  console.log(qrReady ? "二维码文件已包含在构建结果中。\n" : "");
}

build().catch((error) => {
  console.error("\n构建失败：" + error.message + "\n");
  process.exit(1);
});
