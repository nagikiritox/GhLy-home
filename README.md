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

## Supabase 云端

配置步骤见 [supabase/README.md](supabase/README.md)。  
SQL 建表文件：[supabase/schema.sql](supabase/schema.sql)。

配置后可使用邮箱 + 密码登录、跨设备绑定与云端数据。

## 本地演示限制

未配置 Supabase 时，页面仍使用浏览器 `localStorage`：

- 数据仅保存在当前浏览器
- 不跨设备同步
- 清除浏览器数据会丢失
- 图片与录音会占用本地存储
- 不能作为真实密码系统

即使启用 Supabase，正式使用前也建议把图片/录音迁移到 Supabase Storage。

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

- [完整变更日志](CHANGELOG.md)
- [GhLy-5.0 修改日志](logs/GhLy-5.0.md)
