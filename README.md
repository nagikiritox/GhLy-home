# 一个入口 · QR Landing

一个可直接部署到 GitHub Pages 的静态网站，附带一枚**可下载、可打印、长期有效**的二维码。

二维码在部署时自动指向正式网址，不依赖第三方短链服务。

---

## 先本地看看

```powershell
cd qr-landing
npm install
npm run preview
```

打开 <http://127.0.0.1:4173/>。

想让二维码页也显示完整效果，可以先用一个临时地址生成：

```powershell
npm run qr -- https://your-name.github.io/your-repo/
npm run preview
```

> 此时生成的是临时地址的二维码，部署后会被正式地址覆盖。
> 本地生成的二维码文件已被 `.gitignore` 忽略，不会误提交。

---

## 上线前，替换这些内容

### 1. 个人信息：`site.config.js`

```js
window.SITE_CONFIG = {
  name: "你的名字",
  email: "你的邮箱",
  location: "城市 · 在线",
  siteUrl: "", // 一般留空，二维码页会自动读取当前网址
  socials: [
    { label: "GitHub", href: "https://github.com/你的用户名" },
  ],
};
```

### 2. 页面文案与项目：`index.html`

- 首屏标题、介绍、页脚
- `#about` 关于部分
- `#work` 三个项目占位卡片
- 社交链接和项目状态

目前项目卡片是通用占位内容，建议替换成真实项目；
没有内容的链接请删掉，避免上线后出现死链。

### 3. 页面标题与分享信息

搜索 `YOUR NAME` 和 `hello@example.com`，在 `index.html`、`qr.html`、`404.html` 中一并替换。
`site.config.js` 会在浏览器里自动更新大部分名字和邮箱。

---

## 部署到 GitHub Pages

### 推荐：使用内置 Actions

1. 在 GitHub 新建仓库，例如 `home`。
2. 把 **`qr-landing` 文件夹里的内容** 上传到仓库根目录（不要多套一层文件夹）。
3. 进入仓库 **Settings → Pages**，把 Source 设为 **GitHub Actions**。
4. 推送代码到 `main`（或 `master`）。
5. 等待 Actions 完成，网站地址通常是：

   ```text
   https://你的用户名.github.io/home/
   ```

6. 打开 `https://你的用户名.github.io/home/qr.html`，即可下载 PNG / SVG，或直接打印。

Actions 会自动读取 Pages 的正式地址，生成二维码再部署，
所以不需要手动填写网址，也不会把本地地址带到线上。

### 如果没有自动部署

检查：

- Settings → Pages → Source 是否选为 **GitHub Actions**
- Actions 页面中 `Deploy to GitHub Pages` 是否成功
- 仓库是否包含 `.github/workflows/deploy-pages.yml`

---

## 二维码说明：什么叫“持久”？

这枚二维码编码的是完整网址，例如：

```text
https://your-name.github.io/home/
```

因此：

| 操作 | 二维码是否失效 |
| --- | --- |
| 修改网页文字、图片、样式 | 不失效 |
| 更新项目内容 | 不失效 |
| 改 GitHub 用户名 | 会失效 |
| 改仓库名 | 会失效 |
| 换成新的自定义域名 | 会失效 |

**想长期使用，最重要的是：部署后不要改仓库名。**
如果未来一定要换域名，建议保留原来的 GitHub Pages 地址，
并在新站点或旧地址上做跳转。

这是静态二维码的正常特性：它没有服务器后台可以“改指向”。
好处是没有第三方依赖、不会过期、不会被短链服务停掉。

---

## 二维码文件

仓库里默认**不包含**演示二维码，因为它必须编码真正上线的网址。
使用内置 Actions 时，部署流程会自动生成下面这些文件并发布到网站。

`npm run qr -- <网址>` 会生成：

| 文件 | 用途 |
| --- | --- |
| `assets/qr-code.png` | 1600 × 1600，屏幕分享、社交发布 |
| `assets/qr-code.svg` | 矢量，海报、易拉宝、印刷 |
| `assets/qr-card.svg` | 带标题和网址的竖版打印卡片 |
| `assets/qr-code.json` | 二维码指向的网址与生成信息 |

印刷建议：

- 最小边长 **3.5–4 cm**，线下海报建议 **5 cm 以上**
- 保持四周留白，不要把二维码裁得太紧
- 深色码点、白色背景，避免反光材质
- 正式印刷前先实际扫一次

因此本地直接打开 `qr.html` 时，可能会看到“二维码将在部署时生成”的提示，这是正常的。
部署后该页面会自动出现二维码。

如果使用 GitHub Actions，以上文件会在部署时生成；
如果改为“从分支部署”，需要先在本地生成：

```powershell
npm run qr -- https://你的用户名.github.io/你的仓库/
```

然后移除 `.gitignore` 中二维码相关行，并把生成的文件提交到仓库。

---

## 大陆访问说明（重要）

GitHub Pages 使用境外 CDN，在大陆的访问质量不受本站控制，可能出现慢、超时或打不开。
本方案适合“零成本、少维护、能接受偶尔不稳定”的场景，**不能承诺大陆稳定访问**。

如果二维码主要给大陆用户使用，请在正式印刷前用手机实际扫码测试。
如果要求稳定，唯一的工程解法是改用大陆节点托管 + 已备案域名，
GitHub 只作为代码仓库和自动部署入口。

可选：绑定自定义域名有时能改善 `*.github.io` 的 DNS 访问问题，
但不能解决网络层封锁或 GitHub CDN 本身的不稳定。

## 可选：自定义域名

1. 在 GitHub Pages 设置里绑定你的域名。
2. 在仓库根目录新建 `CNAME` 文件，内容为你的域名，例如：

   ```text
   home.example.com
   ```

3. 重新运行 Actions。
4. 打开新的 `/qr.html` 下载新二维码，旧码需要替换。

`site.config.js` 里的 `siteUrl` 一般保持为空；
如果你手动构建、且希望二维码固定指向某个地址，也可以填入完整 URL。

---

## 项目结构

```text
qr-landing/
├─ index.html                 # 首页
├─ qr.html                    # 二维码下载/打印页
├─ 404.html
├─ site.config.js             # 个人信息
├─ favicon.ico
├─ assets/
│  ├─ styles.css
│  ├─ main.js
│  ├─ favicon.svg
│  └─ qr-code.* (部署时生成)
├─ tools/
│  ├─ generate-qr.mjs
│  ├─ build-site.mjs
│  └─ preview.mjs
├─ .github/workflows/deploy-pages.yml
├─ .nojekyll
└─ package.json
```

---

## 常用命令

```powershell
npm run preview                                  # 本地预览
npm run qr -- https://你的地址/                  # 只生成二维码
npm run build -- https://你的地址/               # 构建 _site
```

网站本身没有前端框架或外部字体依赖，断网也能正常打开；
唯一的构建依赖是生成二维码用的 `qrcode`。
