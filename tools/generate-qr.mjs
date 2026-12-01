import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = path.join(ROOT, "assets");

function usage() {
  console.log(`
生成指向网站的高清二维码

用法:
  npm run qr -- https://你的用户名.github.io/仓库名/
  SITE_URL=https://你的地址/ npm run qr

输出:
  assets/qr-code.png   1600 × 1600，适合屏幕分享
  assets/qr-code.svg   矢量，适合印刷
  assets/qr-card.svg   带标题与网址的打印卡片
`);
}

function normalizeUrl(input) {
  if (!input) return "";

  let raw = input.trim();
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;

  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    url.hash = "";
    url.search = "";
    if (url.pathname.endsWith("/index.html")) {
      url.pathname = url.pathname.slice(0, -"index.html".length);
    }
    if (!url.pathname.endsWith("/")) url.pathname += "/";
    return url.href;
  } catch {
    return "";
  }
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function splitUrl(value, max = 52) {
  const chunks = [];
  let rest = value;
  while (rest.length > max) {
    let index = rest.lastIndexOf("/", max);
    if (index < max * 0.55) index = max;
    chunks.push(rest.slice(0, index + 1));
    rest = rest.slice(index + 1);
  }
  if (rest) chunks.push(rest);
  return chunks.slice(0, 3);
}

async function makePoster(targetUrl, qrSvg) {
  const viewBox = qrSvg.match(/viewBox="([^"]+)"/)?.[1] || "0 0 37 37";
  const [, , widthUnits, heightUnits] = viewBox.split(/\s+/).map(Number);
  const inner = qrSvg
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "");

  const cardX = 120;
  const cardY = 250;
  const cardSize = 960;
  const qrInset = 32;
  const qrSize = cardSize - qrInset * 2;
  const scale = qrSize / widthUnits;

  const urlLines = splitUrl(targetUrl);
  const urlText = urlLines
    .map((line, index) => {
      const y = 1420 + index * 30;
      return `<text x="120" y="${y}" fill="#5f5a51" font-family="'SFMono-Regular', Consolas, monospace" font-size="19">${escapeXml(line)}</text>`;
    })
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600" viewBox="0 0 1200 1600">
  <rect width="1200" height="1600" fill="#f2efe6"/>
  <circle cx="1112" cy="100" r="8" fill="#ff5a36"/>
  <text x="120" y="112" fill="#6f6a60" font-family="'Helvetica Neue', Arial, sans-serif" font-size="18" letter-spacing="4">A SMALL PORTAL</text>
  <text x="1080" y="112" text-anchor="end" fill="#141311" font-family="'Helvetica Neue', Arial, sans-serif" font-size="18" letter-spacing="3">SCAN TO ENTER</text>
  <line x1="120" y1="142" x2="1080" y2="142" stroke="#141311" stroke-opacity=".18"/>
  <rect x="${cardX}" y="${cardY}" width="${cardSize}" height="${cardSize}" fill="#ffffff" stroke="#141311" stroke-opacity=".14"/>
  <g transform="translate(${cardX + qrInset} ${cardY + qrInset}) scale(${scale})" shape-rendering="crispEdges">
    ${inner}
  </g>
  <text x="120" y="1310" fill="#141311" font-family="'Songti SC','Noto Serif SC','STSong',serif" font-size="60" letter-spacing="-2">扫码进入网站</text>
  <text x="120" y="1352" fill="#6f6a60" font-family="'Helvetica Neue', Arial, sans-serif" font-size="18" letter-spacing="3">KEEP THIS QR · IT STAYS WITH YOU</text>
  <line x1="120" y1="1388" x2="1080" y2="1388" stroke="#141311" stroke-opacity=".18"/>
  ${urlText}
  <text x="1080" y="1510" text-anchor="end" fill="#ff5a36" font-family="'Helvetica Neue', Arial, sans-serif" font-size="17" letter-spacing="3">OPEN FOR GOOD IDEAS · 2026</text>
  <path d="M120 1540h26M120 1540v-26M1080 1540h-26M1080 1540v-26" stroke="#141311" stroke-opacity=".3" fill="none"/>
</svg>
`;
}

async function generate(targetUrl) {
  const normalized = normalizeUrl(targetUrl);
  if (!normalized) {
    throw new Error("请提供一个有效的 http(s) 网址。");
  }

  await fs.mkdir(ASSETS, { recursive: true });

  const color = {
    dark: "#141311",
    light: "#ffffff",
  };

  const [pngPath, svgPath, cardPath, jsonPath] = [
    path.join(ASSETS, "qr-code.png"),
    path.join(ASSETS, "qr-code.svg"),
    path.join(ASSETS, "qr-card.svg"),
    path.join(ASSETS, "qr-code.json"),
  ];

  await QRCode.toFile(pngPath, normalized, {
    type: "png",
    errorCorrectionLevel: "H",
    margin: 4,
    width: 1600,
    color,
  });

  const svg = await QRCode.toString(normalized, {
    type: "svg",
    errorCorrectionLevel: "H",
    margin: 4,
    width: 1600,
    color,
  });

  await fs.writeFile(svgPath, svg, "utf8");
  await fs.writeFile(cardPath, await makePoster(normalized, svg), "utf8");
  await fs.writeFile(
    jsonPath,
    JSON.stringify(
      {
        url: normalized,
        errorCorrectionLevel: "H",
        generatedAt: new Date().toISOString(),
        files: ["qr-code.png", "qr-code.svg", "qr-card.svg"],
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  if (/localhost|127\.0\.0\.1|example\.com/i.test(normalized)) {
    console.warn("\n⚠️  当前网址看起来像本地地址或示例地址，这枚二维码无法公开访问。");
    console.warn("   部署后请用正式网址重新生成。\n");
  }

  console.log(`\n二维码已生成：${normalized}`);
  console.log("  assets/qr-code.png   1600 × 1600");
  console.log("  assets/qr-code.svg   矢量");
  console.log("  assets/qr-card.svg   打印卡片\n");
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const cliUrl =
    process.argv.slice(2).find((argument) => !argument.startsWith("--")) ||
    process.env.SITE_URL ||
    "";

  if (!cliUrl) {
    usage();
    console.error("缺少网址参数。");
    process.exit(1);
  }

  generate(cliUrl).catch((error) => {
    console.error("\n生成失败：" + error.message + "\n");
    process.exit(1);
  });
}

export { generate, normalizeUrl };
