<p align="center">
  <img src="frontend/assets/yueyu-glacier.png" width="88" alt="">
</p>
<h1 align="center">阅屿 · Folio</h1>
<p align="center">先读懂论文在解决什么，再对照原文，逐段追问。</p>
<p align="center">
  <a href="https://github.com/Albertyang0x0/Folio/releases/download/v0.3.0/Folio-0.3.0-macOS-arm64.dmg"><strong>下载 macOS 版 · Apple Silicon</strong></a>
  · <a href="https://github.com/Albertyang0x0/Folio/releases/tag/v0.3.0">v0.3.0</a>
  · <a href="README_EN.md">English</a>
</p>

阅屿是一款面向科研阅读的桌面 PDF 阅读器。打开一篇论文，可以先看研究动机、核心方法和实验发现，再跳回感兴趣的段落。读到难懂的地方，选中原文或译文就能在侧栏提问。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/folio-ai-dark.png">
  <img src="docs/images/folio-ai.png" width="100%" alt="阅屿阅读器，左侧为页面缩略图，中间为论文原文，右侧为 AI 阅读和提问框">
</picture>

## 下载与安装

| 平台 | 下载 | 说明 |
| --- | --- | --- |
| macOS · Apple Silicon（M 系列） | [DMG 安装包](https://github.com/Albertyang0x0/Folio/releases/download/v0.3.0/Folio-0.3.0-macOS-arm64.dmg) · [ZIP 压缩包](https://github.com/Albertyang0x0/Folio/releases/download/v0.3.0/Folio-0.3.0-macOS-arm64.zip) · [SHA-256](https://github.com/Albertyang0x0/Folio/releases/download/v0.3.0/SHA256SUMS.txt) | v0.3.0，两种格式任选其一 |
| Windows · x64 | [便携版 ZIP](https://github.com/Albertyang0x0/Folio/releases/download/v0.1.0/Folio-Portable-x64.zip) | 历史版本 v0.1.0，功能与下文有差异 |

**Mac 安装**　打开 DMG，将 Folio 拖入「应用程序」。如果使用 ZIP，先解压再拖入同一目录。升级时先退出旧版，替换原来的 Folio，之后从「应用程序」启动。这个版本通过 [GitHub Releases](https://github.com/Albertyang0x0/Folio/releases) 手动更新。

> 该 Mac 安装包使用临时签名，未使用 Apple Developer ID 签名，也未经过 Apple 公证。macOS 可能阻止首次启动。你也可以按下方说明从源码运行。

## 读第一篇论文

1. **添加论文。** 在论文库点「添加论文」，或按 `⌘ O` 打开 PDF。单个文件最大 80 MB。阅读原文、搜索、书签和笔记无需 API Key。
2. **配置模型。** 按 `⌘ ,` 打开设置，填入自己的 [DeepSeek API Key](https://platform.deepseek.com/)，点「测试连接」后保存。翻译、速览和 AI 阅读共用这套连接。可以修改译文语言和翻译提示词，也能一键恢复默认提示词。
3. **先找值得精读的部分。** 点「速览」查看研究动机、核心方法和实验发现。点击带出处的内容，回到原文核对作者的表述。
4. **逐段对照。** 在「原文」「对照」「译文」之间切换。对照模式可以按段落同步滚动，方便核对术语。阅屿会尽量保留原页上的图表、公式和引用位置。
5. **带着问题读。** 按 `⌘ J` 打开「AI 阅读」，也可以选中一段话点「问 AI」。按 `Enter` 发送，`Shift Enter` 换行。回答会逐步显示，可以停止、继续追问，或点击有效引用定位到原文。

读到消融实验时，试着选中作者解释结果的段落，问一个可以回到原文核实的问题。

> 去掉这个模块后，哪项指标变化最大？请给出基线、变化量和对应页码。如果正文没有给出数字，请说明还需要看哪张表。

**核对证据时**，请留意模型只能读到从 PDF 提取的文字，无法直接看图。扫描件需要先做 OCR，多栏、跨行公式和复杂表格也可能提取不完整。引用可以帮你定位原文，关键数字和结论仍需自行核对。

## 下次从哪里继续

论文库会保留上次阅读的位置。按 `⌘ F` 可以在库里找标题或文件名，打开论文后则可以查找正文。原文中的高亮与笔记可以带你回到标记处，原始 PDF 保持不变。

![论文库的继续阅读入口、未读与归档筛选，以及每篇论文的阅读进度](docs/images/folio-home.png)

## 论文和对话存在哪里

| 操作 | 数据去向 |
| --- | --- |
| 导入与阅读 | Mac 默认将 PDF 副本、解析结果、阅读位置、译文和速览缓存保存在 `~/Library/Application Support/Folio/`。 |
| 设置与标注 | API Key、笔记、书签和对话保存在当前 WebView 的本地存储中。每篇论文最多保留最近 20 轮问答，可在侧栏清空。只备份上述目录无法覆盖这些数据。 |
| 翻译与速览 | 应用向所配置的模型服务发送待译段落或提取的论文文本，并用 API Key 验证身份。 |
| AI 阅读 | 每次提问会发送问题、页码、选文、论文文本和最近最多 4 轮已完成的问答。文本可能覆盖整篇论文。长文会优先选取当前页、选文所在页和问题提到的页面等片段。 |

上述 AI 功能发送文本，不上传 PDF 文件或页面图片。使用前请确认论文允许交由该服务处理。模型调用可能产生费用，具体取决于你的服务商。

## 从源码运行

以下命令使用 macOS 和 Python 3.12。应用通过 WKWebView 显示阅读界面，本机服务默认监听 `127.0.0.1:17865`。运行前请退出已安装的 Folio，以免端口冲突。

```bash
git clone https://github.com/Albertyang0x0/Folio.git
cd Folio
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements-desktop.txt
python backend/desktop.py
```

退出应用后，可在同一虚拟环境中运行离线测试并构建本机架构的安装包。

```bash
python -m unittest discover -s tests -v
./build_macos.sh
```

构建结果在 `dist/`。签名、公证及可选的 Sparkle 更新源配置见 [macOS 发布说明](docs/macos-release.md)。Windows 开发环境可用 `start.bat` 初始化，运行 `build_portable.bat` 构建便携版。

[反馈问题](https://github.com/Albertyang0x0/Folio/issues) · [MIT 许可证](LICENSE)
