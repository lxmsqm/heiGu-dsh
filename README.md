# heiGu-dsh

[dsh (DeepSeek Harness)](https://github.com/deepseek-ai) Web profile 插件（`dsh.bundle`）：

1. **工作区文件浏览器右键删除** — 单文件 / 文件夹 / 多选批量 / 全选 / 清空文件夹
2. **浏览器语音输入转写** — 用自己的麦克风说话，云端 STT 转文字填进聊天输入框（VAD 断句 + 按住说话 + 快捷键）
3. **设置页「语音转写」** — 服务商 / API Key / 模型 / 输入设备 / 断句容忍 / 快捷键

> LAN / IPv6 远程访问都可用（host 走 dsh webServer HTTP 路由 + 同源 fetch，不依赖 typert gateway）。

---

## 1. 文件删除

右键文件或文件夹 → 菜单里多出：

| 菜单项 | 行为 |
|---|---|
| 多选 / 取消多选 | 进入多选模式（之后**普通点击**文件行即可切换选中，不用 Ctrl）；多选态第一项变「取消多选」 |
| 全选 | 把当前目录所有条目加入选中并进入多选模式 |
| 删除 | 删除右键的这个文件（文件夹也可，递归删） |
| 删除文件夹 | 目录菜单项：递归删除整个目录 |
| 清空文件夹内全部文件 | 目录菜单项：删掉目录内全部内容，保留目录本身 |
| 删除选中 N 项 | 多选后右键任意条目自动追加，批量删除（带 confirm） |

实现要点：

- **越界拦截**：只允许 Session 授权的 workspace 根目录（`scope.roots[].rootDir`）以内的路径，`../` 或 `/etc/passwd` 会被拒
- **为什么不用 workspaceFiles.stat**：`stat` 是文件专用，对目录会抛 `"... is a directory"` → 改用 `scopeOf` 拿根目录做包含性校验后直接用绝对路径
- 删除动作走 `node:fs`（`unlink` / `rm -rf`），因为 `workspaceFiles` 没有 delete 方法

## 2. 语音输入

聊天输入框「+」旁边多一个 🎤 按钮：

- **按住说话（默认）**：按住 🎤 说 → 松开转写 → 文字插入输入框；把鼠标移出按钮区域（灰色态）→ 松开取消
- **点击切换**（设置里可换）：点一下开始连续听写，再点停止
- **断句容忍**：音量 VAD（自适应噪底）检测停顿，超过「断句容忍」（默认 1.2s，可调 0.4–8s）就自动切句 → 转写 → 插入 → 继续听下一句
- **快捷键**：默认 `Ctrl+Shift+H`（设置里可以录制任意组合），`Esc` 停止/取消，`Alt+V` 备用
- **输入设备**：设置里可选麦克风（`enumerateDevices`），录音用所选设备
- 录音在**访问者浏览器本地**完成（`getUserMedia`，PC 访问就用 PC 的麦克风，手机就用手机的），音频经 dsh host 转发到云端 STT

> ⚠️ 浏览器要求安全上下文（HTTPS 或 localhost）才给 `navigator.mediaDevices`。
> 纯 HTTP 的局域网地址上点麦克风会报 `Cannot read properties of undefined (reading 'getUserMedia')`。
> 给 dsh 加 TLS（`--tls-cert / --tls-key`）或套一层 HTTPS 反代即可。

## 3. 设置页「语音转写」

dsh 设置 → 语音转写，可配置：

- **服务商**：阿里云百炼 `qwen3-asr-flash`（OpenAI 兼容） / SiliconFlow（OpenAI 兼容 `/audio/transcriptions`） / 腾讯云一句话识别（TC3 签名） / 自定义 OpenAI 兼容
- **API 地址 / 模型 / API Key**（保存后只回显尾号）
- **识别语言**：中文 / English / 日本語 / 自动
- **输入设备**（麦克风）
- **PC 交互方式**：按住说话 ⇄ 点击切换（切换按钮）
- **断句容忍**（秒）
- **快捷键**（点击后按组合键录制，可恢复默认）
- **测试转写**：用 0.6s 合成音调把当前配置走一遍，显示耗时与结果

配置文件在插件根目录 `stt-config.json`（运行期生成，**不要提交**，已在 `.gitignore` 里）。

## 部署

```bash
# 母本目录 symlink 到 web profile 的 node_modules
ln -s /path/to/HeiGu-dsh ~/.dsh/profiles/web/node_modules/heiGu-dsh

# 改完 lib 之后重启 dsh 才会重新加载
systemctl restart dsh
```

或按 dsh 的包管理方式装进 profile。

要点：

- `package.json` 的 `dsh.bundle.patch` 指向 `cordis.patch.yml`（必须是**顶层 YAML 数组**）
- 客户端是编译好的 `lib/client.js`（`window.__ModuleLoader__.load()`），不能直接给 TS
- `src/*.ts` 与 `lib/*.js` 同构镜像（同一份逻辑）

## HTTP 路由（host 端，client 用同源 fetch 调）

| 路由 | 说明 |
|---|---|
| `POST /heiGu-dsh/delete` | `{ sessionId, path, hostId? }` 删单文件/目录（递归） |
| `POST /heiGu-dsh/delete-batch` | `{ sessionId, paths[] }` 批量删，返回 `{ deleted, failed[] }` |
| `POST /heiGu-dsh/clear-folder` | `{ sessionId, path }` 清空目录内容，保留目录 |
| `POST /heiGu-dsh/stt` | `{ audio: base64, format? }` → `{ ok, text, sttTime, source }` |
| `POST /heiGu-dsh/stt-config` | `{ action: 'get' | 'save' | 'test' }` 读/存/测 STT 配置 |

## 目录结构

```
heiGu-dsh/
├── package.json        # dsh.bundle.patch / dsh.client
├── cordis.patch.yml    # dsh bundle patch（顶层数组）
├── lib/
│   ├── index.js        # host：webServer 路由（删除 + STT）
│   └── client.js       # client：右键菜单 / 多选 / 语音输入 / 设置页
├── src/
│   ├── index.ts        # lib 的 TS 镜像
│   └── client.ts
└── locale/{zh,en}.json # 插件元信息（标题/描述）
```

## 已知限制

- Windows 的 `Win+H` 是系统语音输入保留键，浏览器收不到 → 默认快捷键用 `Ctrl+Shift+H`
- 语音单句最长 60s（VAD 强制切断）
- 多选高亮按文件名匹配（同一目录内同名文件会一起亮）
- 每段音频先转 16k 单声道 wav 再送 STT（多 ~0.1–0.2s）
