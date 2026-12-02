# GhLy-Home

莱茵档案终端风格的情侣共同网站，部署于 GitHub Pages。

## 当前功能

- 2 秒奶白启动动画，可跳过
- 首页主标题：**Through hardships, deep and profound.**
- 双人账户：左侧当前用户，右侧绑定对象
- 当前账户天蓝色，只读账户淡紫色
- 个人空间：日历日记、心情、录音、24 小时正弦时间线、头像裁剪、签名、基本信息、壁纸
- 共同空间：相册合集、银河纪念日、小事件、双人留言板、黑胶一起听、观剧收藏
- 相册支持拖入、多选和批量删除
- 鼠标侧键 / 右键拖动 / Alt + ← → 历史导航
- 返回终端直接回首页

## 演示账户

```text
GH：GH-2049
LY：LY-1024
```

登录 GH 后绑定 `LY-1024`；登录 LY 后绑定 `GH-2049`。

## 重要限制

当前仍是**前端本地演示**：

- 数据保存在浏览器 `localStorage`
- 不跨设备同步
- 清除浏览器数据会丢失
- 图片与录音会占用本地存储
- 两个人在不同设备上无法共享日记、相册、留言和绑定关系
- 不能作为真实密码系统

要真正给两个人使用，下一步需要接 **Supabase / Firebase** 或自建后端。

## 音乐 API

`site.config.js`：

```js
musicApis: {
  qq: "",
  netease: "",
}
```

填入你自己的 QQ 音乐 / 网易云音乐代理接口。接口需要解决登录、版权、CORS 和密钥问题，前端不能直接调用官方接口。

## 部署

推送到 `main` 后由 `.github/workflows/deploy-pages.yml` 自动部署。  
GitHub Pages 的 Source 必须为 **GitHub Actions**。

## 变更日志

见 [CHANGELOG.md](CHANGELOG.md)。
