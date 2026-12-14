<p align="center">
  <img src="frontend/assets/yueyu-glacier.png" width="88" alt="">
</p>
<h1 align="center">Folio · 阅屿</h1>
<p align="center">Skim a paper, read it in translation, and follow the evidence back to the original PDF.</p>
<p align="center">
  <a href="https://github.com/Albertyang0x0/Folio/releases/download/v0.3.0/Folio-0.3.0-macOS-arm64.dmg"><strong>Download for macOS · Apple Silicon</strong></a>
  · <a href="https://github.com/Albertyang0x0/Folio/releases/tag/v0.3.0">v0.3.0</a>
  · <a href="README.md">简体中文</a>
</p>

Folio is a desktop PDF reader for research papers. Start with the motivation, method and findings, then jump to the passages you want to study. Select a sentence in the original or the translation to ask a follow-up question beside the page.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/folio-ai-dark.png">
  <img src="docs/images/folio-ai.png" width="100%" alt="Folio showing page thumbnails, the original PDF and a sidebar for questions about the paper">
</picture>

## Download and install

| Platform | Download | Version |
| --- | --- | --- |
| macOS · Apple Silicon (M series) | [DMG](https://github.com/Albertyang0x0/Folio/releases/download/v0.3.0/Folio-0.3.0-macOS-arm64.dmg) · [ZIP](https://github.com/Albertyang0x0/Folio/releases/download/v0.3.0/Folio-0.3.0-macOS-arm64.zip) · [SHA-256](https://github.com/Albertyang0x0/Folio/releases/download/v0.3.0/SHA256SUMS.txt) | v0.3.0 · Choose either format |
| Windows · x64 | [Portable ZIP](https://github.com/Albertyang0x0/Folio/releases/download/v0.1.0/Folio-Portable-x64.zip) | Earlier v0.1.0 build with a different feature set |

**On macOS**, open the DMG and drag Folio into Applications. If you chose the ZIP, unzip it first and move the app to Applications. To upgrade, quit Folio, replace the existing app and launch it from Applications. This build uses manual updates from [GitHub Releases](https://github.com/Albertyang0x0/Folio/releases).

> The Mac app has an ad hoc signature. It has no Apple Developer ID signature or Apple notarization. macOS may block the first launch. You can also run Folio from source using the instructions below.

## Read your first paper

The interface is in Simplified Chinese. The labels below match the Mac app.

1. **Add a PDF.** Click **添加论文** in the library or press `⌘ O`. Files can be up to 80 MB. Reading the original, searching, bookmarking and taking notes work without an API key.
2. **Connect your model.** Press `⌘ ,` to open settings. Enter your [DeepSeek API key](https://platform.deepseek.com/), test the connection with **测试连接**, then click **保存**. Translation, overviews and chat share these settings. You can change the target language, edit the translation prompt or restore the default.
3. **Decide what to read closely.** Click **速览** for an overview of the research question, method and experimental findings. Follow the source links to check the authors’ wording.
4. **Compare passages.** Switch between the original (**原文**), side-by-side view (**对照**) and translation (**译文**). Linked scrolling follows corresponding paragraphs. Folio tries to keep figures, equations and references in their original positions.
5. **Ask about the paper.** Press `⌘ J` to open **AI 阅读** or select a passage and click **问 AI**. Press `Enter` to send or `Shift Enter` for a new line. Stop a streaming answer, ask a follow-up or click a valid citation to return to the passage.

For example, try selecting the authors’ discussion of an ablation study and asking a question you can check against the PDF.

> Which metric changed the most when the authors removed this module? Give the baseline, the change and the page number. If the text omits the numbers, which table should I check? Answer in English.

**Check the evidence.** The model receives extracted text and cannot see figures. Scans need OCR first. Multi-column layouts, multiline equations and complex tables may yield incomplete text. A citation helps locate the passage, but you should verify claims and numbers in the original.

## Pick up where you left off

The library remembers your reading position. Press `⌘ F` to search titles and filenames in the library or text in an open paper. Highlights and notes take you back to marked passages and leave the original PDF unchanged.

![Library with a resume shortcut, unread and archived filters, and progress by paper](docs/images/folio-home.png)

## Data and privacy

| Activity | Data handling |
| --- | --- |
| Importing and reading | On macOS, PDF copies, parsed layouts, reading positions, cached translations and overviews live in `~/Library/Application Support/Folio/` by default. |
| Settings and notes | The WebView stores the API key, notes, bookmarks and up to 20 recent exchanges per paper in local storage. You can clear a conversation from the sidebar. Backing up the folder above alone will miss this data. |
| Translation and overview | Folio authenticates with your API key and sends passages for translation or extracted paper text for an overview to the configured provider. |
| Asking questions | Each request includes the question, page number, any selection, paper text and up to four recent completed exchanges. The text can cover the whole paper. For longer papers, Folio prioritizes the current page, selected passages and pages named in the question. |

These AI features send text. The original PDF file and page images stay on your device. Check that you have permission to share the text with the provider before using these features. Your provider may charge for API usage.

## Run from source

These commands use macOS and Python 3.12. Folio displays the reader in WKWebView and runs a local service on `127.0.0.1:17865` by default. Quit any installed instance before starting a development copy.

```bash
git clone https://github.com/Albertyang0x0/Folio.git
cd Folio
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements-desktop.txt
python backend/desktop.py
```

After quitting the app, run the offline tests and build for your Mac’s architecture in the same virtual environment.

```bash
python -m unittest discover -s tests -v
./build_macos.sh
```

Builds appear in `dist/`. See the [macOS release guide](docs/macos-release.md) for signing, notarization and optional Sparkle updates. On Windows, use `start.bat` to initialize the environment and `build_portable.bat` to build the portable app.

[Report an issue](https://github.com/Albertyang0x0/Folio/issues) · [MIT License](LICENSE)
