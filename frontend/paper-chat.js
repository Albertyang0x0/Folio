/* One conversation per PDF. Only questions, excerpts and answers are persisted. */
"use strict";
const PaperChat = (() => {
  let followLatest = true;
  const storageKey = doc => "paper-reader-chat-v1:" + doc.id;
  const isVisible = doc => cur() === doc && doc?.inspector === "chat" && !$("app").classList.contains("hidden");
  const el = (tag, cls, text) => {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (text) item.textContent = text;
    return item;
  };

  function session(doc) {
    if (!doc.chat) {
      let turns = [];
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey(doc)) || "[]");
        turns = saved.filter(t => typeof t?.question === "string" && typeof t.answer === "string" &&
          Number.isInteger(t.page) && (!t.selection || typeof t.selection.text === "string")).slice(-20);
      } catch (_) { toast("无法读取这篇论文的对话记录。"); }
      doc.chat = { turns, draft: "", selection: null, request: null };
    }
    return doc.chat;
  }

  function save(doc) {
    const turns = doc.chat.turns;
    try {
      if (turns.length) localStorage.setItem(storageKey(doc), JSON.stringify(turns));
      else localStorage.removeItem(storageKey(doc));
    } catch (_) { toast("对话未能保存到本机，请检查可用空间。"); }
  }

  // Build a small, inert subset of Markdown. Model text never enters innerHTML.
  function inline(parent, text, doc, emphasis = true) {
    const tokens = /\[(\d+):(\d+)\]|\*\*([^*\n]+)\*\*|`([^`\n]+)`/g;
    let start = 0;
    for (const match of text.matchAll(tokens)) {
      parent.append(text.slice(start, match.index));
      start = match.index + match[0].length;
      if (match[1]) {
        const page = Number(match[1]), block = Number(match[2]);
        const source = doc.pagesMeta[page - 1]?.blocks.find(item => item.id === block);
        if (!source?.text?.trim()) {
          parent.append(el("small", "chat-missing", "出处未匹配"));
          continue;
        }
        const link = el("button", "chat-source", "第 " + page + " 页");
        link.title = source.text.slice(0, 320);
        link.setAttribute("aria-label", "定位第 " + page + " 页原文");
        link.onclick = () => {
          if (matchMedia("(max-width: 760px)").matches) close();
          readOverviewSource(doc, { page, block });
        };
        parent.append(link);
      } else if (match[3] && emphasis) {
        const bold = el("strong");
        inline(bold, match[3], doc, false);
        parent.append(bold);
      } else parent.append(el("code", "", match[4] || match[0]));
    }
    parent.append(text.slice(start));
  }

  function renderAnswer(body, turn, doc) {
    const fragment = document.createDocumentFragment();
    for (const line of turn.answer.split(/\n+/)) {
      if (!line.trim()) continue;
      const title = /^#{1,5}\s+/.test(line);
      const row = el(title ? "h4" : "p");
      inline(row, line.replace(/^#{1,5}\s+/, "").replace(/^\s*[-*]\s+/, "• "), doc);
      fragment.append(row);
    }
    if (turn.sampled) fragment.append(el("small", "chat-caption", "论文较长，回答依据相关片段生成。"));
    if (turn.error) {
      const error = el("div", "chat-error", turn.error);
      const retry = el("button", "btn small", "重试");
      retry.disabled = !!doc.chat.request;
      retry.onclick = () => ask(turn.question, turn);
      error.append(retry);
      fragment.append(error);
    } else if (!turn.answer) fragment.append(el("span", "chat-wait", "正在阅读论文…"));
    body.replaceChildren(fragment);
  }

  function paint(doc, scroll = true) {
    if (!isVisible(doc)) return;
    const chat = session(doc);
    const log = $("chatMessages"), viewport = $("chatScroll"), top = viewport.scrollTop;
    const fragment = document.createDocumentFragment();
    for (const turn of chat.turns) {
      const request = el("div", "chat-question");
      if (turn.selection) request.append(el("blockquote", "", turn.selection.text));
      request.append(turn.question);
      const body = el("div", "chat-answer");
      renderAnswer(body, turn, doc);
      fragment.append(request, body);
    }
    log.replaceChildren(fragment);
    $("chatWelcome").classList.toggle("hidden", !!chat.turns.length);
    $("btnClearChat").disabled = !chat.turns.length || !!chat.request;
    $("btnChatSend").classList.toggle("hidden", !!chat.request);
    $("btnChatStop").classList.toggle("hidden", !chat.request);
    $("chatPage").disabled = !!chat.request;
    $("chatStatus").textContent = chat.request ? "正在回答" : chat.turns.at(-1)?.error || (chat.turns.length ? "回答已完成" : "");
    followLatest = scroll;
    viewport.scrollTop = !chat.turns.length ? 0 : scroll ? viewport.scrollHeight : top;
  }

  function updateInput(doc) {
    const chat = session(doc), input = $("chatInput");
    input.value = chat.draft;
    input.placeholder = chat.selection ? "想了解这段话的哪一点？" : "向这篇论文提问…";
    const selection = $("chatSelection");
    selection.classList.toggle("hidden", !chat.selection);
    selection.firstElementChild.textContent = chat.selection ? "第 " + chat.selection.page + " 页 · " + chat.selection.text : "";
    selection.title = chat.selection?.text || "";
    fitInput();
  }

  function fitInput() {
    const input = $("chatInput");
    input.style.height = "auto";
    input.style.height = Math.min(144, input.scrollHeight + 2) + "px";
    $("btnChatSend").disabled = !input.value.trim() && !cur()?.chat?.selection;
  }

  function refreshSettings() {
    if (!isVisible(cur())) return;
    const settings = loadSettings();
    $("chatModel").textContent = settings.model;
    $("chatSetup").classList.toggle("hidden", !!settings.api_key?.trim());
  }

  function sync(doc) {
    const panel = doc?.inspector;
    const inspector = $("inspector");
    inspector.inert = !panel;
    if (panel) inspector.dataset.panel = panel;
    inspector.classList.toggle("open", !!panel);
    syncSidebarLayout();
    $("chatSidebar").inert = panel !== "chat";
    $("notesSidebar").inert = panel !== "notes";
    $("btnPaperChat").setAttribute("aria-expanded", String(panel === "chat"));
    $("btnNotes").setAttribute("aria-expanded", String(panel === "notes"));
    if (panel !== "chat") return;
    const paper = PaperLibrary.get(doc.id);
    $("chatTitle").textContent = paper?.display_title || paper?.title || doc.name;
    refreshSettings();
    updateInput(doc);
    paint(doc);
  }

  function close() {
    if (cur()) cur().inspector = null;
    sync(cur());
    $("btnPaperChat").focus({ preventScroll: true });
  }

  function toggle(selection) {
    const doc = cur();
    if (!doc) return;
    if (!selection && doc.inspector === "chat") return close();
    if (selection?.text.length > 8000) return toast("请选择不超过 8000 个字符的片段。");
    if (selection) session(doc).selection = selection;
    readerNotes.clearSelection();
    doc.inspector = "chat";
    sync(doc);
    $("chatInput").focus({ preventScroll: true });
  }

  async function readStream(response, onText) {
    if (!response.ok || !response.body) throw new Error("request");
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let buffer = "";
    try {
      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = done ? "" : lines.pop();
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.type === "error" || event.type === "done") return event;
          if (event.type === "delta" && typeof event.text === "string") onText(event.text);
        }
        if (done) throw new Error("incomplete");
      }
    } finally { reader.cancel().catch(() => {}); }
  }

  async function ask(question, retry = null) {
    const doc = cur();
    if (!doc || !isVisible(doc)) return;
    const chat = session(doc);
    if (chat.request) return;
    const selection = retry ? retry.selection : chat.selection;
    question = question.trim() || (selection ? "请结合上下文，用通俗的话解释选中的内容。" : "");
    if (!question) return;
    const { api_key, base_url, model } = loadSettings();
    if (!api_key?.trim()) {
      if (!chat.draft) chat.draft = question;
      updateInput(doc);
      openSettings();
      return;
    }
    if (retry) chat.turns.splice(chat.turns.indexOf(retry), 1);
    const history = chat.turns.filter(t => t.answer && !t.error).slice(-4).flatMap(t => [
      { role: "user", content: t.question + "\n（第 " + t.page + " 页）" + (t.selection ? "\n第 " + t.selection.page + " 页选文：" + t.selection.text : "") },
      { role: "assistant", content: t.answer },
    ]);
    const turn = { question, page: retry?.page || doc.currentPage, selection, answer: "" };
    chat.turns.push(turn);
    chat.turns = chat.turns.slice(-20);
    const request = chat.request = new AbortController();
    if (!retry) {
      chat.draft = "";
      chat.selection = null;
      updateInput(doc);
    }
    paint(doc);
    $("chatMessages").lastElementChild?.previousElementSibling?.classList.add("new-question");
    $("chatInput").focus({ preventScroll: true });
    let frame = 0;
    const viewport = $("chatScroll");
    const atBottom = () => viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop < 52;
    const render = () => {
      frame = 0;
      if (!isVisible(doc) || chat.request !== request) return;
      const follow = atBottom();
      renderAnswer($("chatMessages").lastElementChild, turn, doc);
      if (follow) viewport.scrollTop = viewport.scrollHeight;
    };
    try {
      const response = await fetch("/api/paper_chat", {
        method: "POST", signal: request.signal, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hash: doc.id, question, page: turn.page, selection, history,
          settings: { api_key, base_url, model } }),
      });
      const event = await readStream(response, text => {
        turn.answer += text;
        if (!frame && isVisible(doc)) frame = requestAnimationFrame(render);
      });
      if (event.type === "error") turn.error = event.message || "未能生成回答。";
      else if (!turn.answer.trim()) turn.error = "模型没有返回内容。";
      else turn.sampled = !!event.sampled;
    } catch (_) {
      turn.error = request.signal.aborted ? "已停止生成。" : "回答中断，请检查连接后重试。";
    } finally {
      cancelAnimationFrame(frame);
      if (chat.request === request) {
        chat.request = null;
        save(doc);
        if (isVisible(doc)) paint(doc, atBottom());
      }
    }
  }

  function detach(doc) {
    const chat = doc?.chat;
    if (!chat?.request) return;
    chat.request.abort();
    chat.request = null;
    chat.turns.at(-1).error = "已停止生成。";
    save(doc);
  }

  function init() {
    const log = $("chatScroll");
    let width = 0, height = 0;
    log.addEventListener("scroll", () => {
      // WebKit may dispatch a scroll before the resize callback. Only take
      // this as user intent when the viewport itself has not changed.
      if (width !== log.clientWidth || height !== log.clientHeight || !isVisible(cur())) return;
      followLatest = log.scrollHeight - log.scrollTop - height < 52;
    }, { passive: true });
    new ResizeObserver(() => {
      width = log.clientWidth;
      height = log.clientHeight;
      if (isVisible(cur()) && followLatest && cur().chat?.turns.length) log.scrollTop = log.scrollHeight;
    }).observe(log);
    window.addEventListener("pagehide", () => state.tabs.forEach(detach));
    $("btnPaperChat").title = "AI 阅读（" + shortcutModifier + "+J）";
    $("btnPaperChat").onclick = () => toggle();
    $("btnCloseChat").onclick = close;
    $("btnChatSetup").onclick = $("chatModel").onclick = openSettings;
    $("btnChatStop").onclick = () => cur()?.chat?.request?.abort();
    $("btnRemoveSelection").onclick = () => {
      session(cur()).selection = null;
      updateInput(cur());
      $("chatInput").focus();
    };
    $("btnClearChat").onclick = () => {
      const doc = cur();
      if (doc.chat.request || !confirm("清空这篇论文在本机的 AI 对话记录？")) return;
      doc.chat.turns = [];
      save(doc);
      paint(doc);
    };
    $("chatInput").oninput = e => {
      session(cur()).draft = e.target.value;
      fitInput();
    };
    $("chatInput").onkeydown = e => {
      if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229 && !e.shiftKey) {
        e.preventDefault();
        ask(e.target.value);
      }
    };
    $("chatForm").onsubmit = e => {
      e.preventDefault();
      ask($("chatInput").value);
    };
    function suggest(question) {
      if (!session(cur()).draft.trim()) return ask(question);
      $("chatInput").focus();
      toast("输入框中还有草稿，请先发送或清空。");
    }
    $("chatPage").onclick = () => suggest("请讲解第 " + cur().currentPage + " 页的关键内容，以及它在全文中的作用。");
    for (const button of $("chatSuggestions").children) button.onclick = () => suggest(button.textContent.trim());
  }
  return { init, toggle, sync, refreshSettings, detach };
})();
