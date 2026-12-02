# Supabase 配置

GhLy-Home 已接入 Supabase（邮箱 + 密码登录、双人绑定、云端数据同步）。

## 1. 创建项目

1. 打开 <https://supabase.com>，注册/登录
2. New project
3. 选择区域（建议 Singapore 或 Tokyo）
4. 等待数据库初始化

## 2. 建表与权限

进入 **SQL Editor**，把本目录的 `schema.sql` 全部粘贴并运行一次。

如果之前已经执行过旧版 `schema.sql`，请再次完整执行一次，以创建新的 `get_home_state()` 函数。重复执行是安全的。

执行后会创建：

| 表 | 用途 |
|---|---|
| `profiles` | 显示名、绑定码、头像、签名、壁纸、伙伴关系 |
| `private_profiles` | 快递地址，仅本人可读 |
| `spaces` | 个人日记、时间线 |
| `couples` | 共同空间数据 |

同时创建：

- 新用户自动建档触发器
- `bind_partner(code)` 绑定函数
- `reveal_partner_address(code)` 地址验证函数
- RLS 行级权限

## 3. 开启邮箱登录

进入：

```text
Authentication → Providers → Email
```

确保 Email 启用。

测试阶段可以在：

```text
Authentication → Sign In / Providers → Email
```

关闭 **Confirm email**，这样注册后可以直接登录。正式使用建议开启邮箱验证。

## 4. 获取 URL 和 anon key

进入：

```text
Project Settings → API
```

复制：

```text
Project URL
anon public key
```

填入 `site.config.js`：

```js
supabase: {
  url: "https://xxxx.supabase.co",
  anonKey: "eyJhbGciOi...",
},
```

`anonKey` 是公开密钥，可以出现在前端；真正的安全由 RLS 保证。

**不要把 `service_role` key 写进前端或 GitHub。**

## 5. 使用

1. 刷新网站
2. 登录弹窗 → 使用 Supabase 云端账户
3. 第一个用户注册
4. 登录后首页会显示 `MY BIND CODE`
5. 第二个用户注册，在自己的账号里输入第一个用户的绑定码
6. 绑定后，右侧栏和共同空间解锁

## 限制

当前版本：

- 云端同步在保存后异步写入
- 另一台设备刷新页面后读取最新数据
- 图片、头像、录音暂时以 Data URL 存在 JSONB 中
- 数据量较大时建议迁移到 Supabase Storage
- 尚未实现实时订阅推送；表已加入 realtime publication，下一步可接

## 安全说明

- 个人空间：RLS 允许绑定对象只读
- 日记/时间线：只有本人能写
- 共同空间：绑定双方都能写
- 快递地址：存在 `private_profiles`，只有本人可读；对方需要调用验证函数并输入绑定码
- 绑定码同时作为地址验证码，请不要公开发布
