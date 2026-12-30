(() => {
  "use strict";

  const core = window.SchemaForge;
  const byId = id => document.getElementById(id);
  const editor = byId("sample-input");
  const output = byId("output-code");
  const tabs = byId("sample-tabs");
  const panel = byId("input-panel");
  const menu = byId("examples");
  const loadButton = byId("load-example");
  const dialog = byId("preferences");
  const form = byId("options");
  const params = new URLSearchParams(location.search);
  const icon = name => '<svg aria-hidden="true" class="icon"><use href="#i-' + name + '"/></svg>';
  const examples = {
    "order": {
      "title": "Order",
      "root": "Order",
      "samples": [
        {
          "orderId": "ORD-1042",
          "status": "shipped",
          "createdAt": "2026-04-18T10:30:00Z",
          "customer": {
            "name": "Avery Lane",
            "email": "avery@example.com",
            "member": true
          },
          "items": [
            {
              "sku": "KB-01",
              "name": "Studio Keyboard",
              "quantity": 1,
              "price": 129.99,
              "color": "Graphite"
            },
            {
              "sku": "MP-02",
              "name": "Felt Desk Mat",
              "quantity": 2,
              "price": 24.5
            }
          ],
          "total": 178.99,
          "currency": "USD",
          "paid": true
        },
        {
          "orderId": "ORD-1043",
          "status": "processing",
          "createdAt": "2026-04-19T14:25:00Z",
          "customer": {
            "name": "Riley Moss",
            "email": "riley@example.com"
          },
          "items": [
            {
              "sku": "ST-03",
              "name": "Laptop Stand",
              "quantity": 1,
              "price": 64.5
            }
          ],
          "total": 64.5,
          "currency": "USD",
          "paid": false,
          "note": "Gift wrap"
        }
      ]
    },
    "user": {
      "title": "User profile",
      "root": "User",
      "samples": [
        {
          "id": 1042,
          "name": "Avery Lane",
          "email": "avery@example.com",
          "active": true,
          "joined": "2026-02-14",
          "roles": [
            "editor",
            "reviewer"
          ],
          "bio": "Building a tiny garden."
        },
        {
          "id": 1043,
          "name": "Riley Moss",
          "email": "riley@example.com",
          "active": false,
          "joined": "2026-02-15",
          "roles": [
            "reviewer",
            "editor"
          ],
          "bio": null,
          "timezone": "UTC"
        }
      ]
    },
    "webhook": {
      "title": "Webhook event",
      "root": "WebhookEvent",
      "samples": [
        {
          "event": "delivery.updated",
          "version": 2,
          "sentAt": "2026-04-18T12:00:00Z",
          "data": {
            "parcel": "BOX-42",
            "delivered": true,
            "weight": 1.25,
            "updates": [
              {
                "stage": "packed",
                "city": "Lakebay"
              },
              {
                "stage": "arrived",
                "signed": false
              }
            ]
          },
          "retry": null
        }
      ]
    },
    "analytics": {
      "title": "Analytics event",
      "root": "AnalyticsEvent",
      "samples": [
        {
          "event": "view",
          "page": "/gallery",
          "at": "12:15:30Z",
          "duration": 20,
          "mobile": true
        },
        {
          "event": "click",
          "page": "/gallery",
          "at": "12:15:33Z",
          "target": "info",
          "mobile": true
        },
        {
          "event": "view",
          "page": "/about",
          "at": "12:16:04Z",
          "duration": 12.5,
          "mobile": false
        },
        {
          "event": "click",
          "page": "/about",
          "at": "12:16:17Z",
          "target": "home",
          "mobile": false
        }
      ]
    }
  };
  const defaults = { enums: true, strict: false, bounds: false };
  let options = { ...defaults }, example, samples, current, outputData, messageTimer;
  let mode = ["ts", "zod"].includes(params.get("tab")) ? params.get("tab") : "schema";

  function setTheme(dark, persist) {
    const theme = dark ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    byId("theme-toggle").setAttribute("aria-pressed", String(dark));
    byId("theme-icon").setAttribute("href", dark ? "#i-sun" : "#i-moon");
    if (persist) {
      try { localStorage.setItem("schemaforge.theme", theme); } catch { /* Storage may be disabled for local pages. */ }
    }
  }
  let stored;
  try { stored = localStorage.getItem("schemaforge.theme"); } catch { stored = "light"; }
  setTheme((params.get("theme") || stored) === "dark");
  byId("theme-toggle").onclick = () => setTheme(document.documentElement.dataset.theme !== "dark", true);

  function notify(message) {
    clearTimeout(messageTimer);
    byId("status").textContent = message;
    messageTimer = setTimeout(() => { byId("status").textContent = ""; }, 2000);
  }

  const escape = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  function paint(text, format) {
    const pattern = /"(?:[^"\\\n]|\\.)*"?|-?\b\d+(?:\.\d+)?(?:[eE][-+]?\d+)?\b|[A-Za-z_$][\w$]*/g;
    let html = "", start = 0;
    for (const match of text.matchAll(pattern)) {
      html += escape(text.slice(start, match.index));
      const word = match[0];
      start = match.index + word.length;
      let color = "";
      if (word[0] === '"') color = /^\s*:/.test(text.slice(start)) ? "property" : "string";
      else if (/^[-\d]/.test(word)) color = "number";
      else if (/^(true|false|null)$/.test(word)) color = "literal";
      else if (format !== "schema") {
        if (/^(export|interface|type|const|import|from|typeof)$/.test(word)) color = "keyword";
        else if (/^(string|boolean|number|unknown|Record)$/.test(word)) color = "type";
        else if (/^[A-Z]/.test(word) || word === "z") color = "class";
        else if (format === "zod") color = "type";
      }
      html += color ? '<span class="' + color + '">' + escape(word) + "</span>" : escape(word);
    }
    return html + escape(text.slice(start));
  }

  const lineLabel = count => count + (count === 1 ? " line" : " lines");
  function numberLines(element, code) {
    const count = code.split("\n").length;
    element.textContent = Array.from({ length: count }, (_, i) => i + 1).join("\n");
    return lineLabel(count);
  }
  function syncInput() {
    byId("highlight").style.transform = "translate(" + (-editor.scrollLeft) + "px," + (-editor.scrollTop) + "px)";
    byId("input-lines").style.transform = "translateY(" + (-editor.scrollTop) + "px)";
  }
  function syncOutput() {
    byId("output-lines").style.transform = "translateY(" + (-output.scrollTop) + "px)";
  }
  editor.onscroll = syncInput;
  output.onscroll = syncOutput;

  function selectTab(tab, active) {
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  function filename() {
    const stem = core.rootName(options.root).replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
    return stem + { schema: ".schema.json", ts: ".ts", zod: ".zod.ts" }[mode];
  }
  function showOutput(reset) {
    for (const tab of byId("output-tabs").children) selectTab(tab, mode === tab.dataset.mode);
    byId("output-panel").setAttribute("aria-labelledby", "tab-" + mode);
    const code = outputData?.[mode]?.trimEnd() || "";
    output.innerHTML = paint(code, mode);
    byId("output-count").textContent = code ? numberLines(byId("output-lines"), code) : "";
    if (!code) byId("output-lines").textContent = "";
    byId("filename").textContent = code ? filename() : "Waiting for valid JSON";
    byId("copy").disabled = byId("download").disabled = !code;
    if (reset) output.scrollTo(0, 0);
    syncOutput();
  }
  function showStats(stats) {
    for (const key of ["fields", "required", "optional", "depth"]) byId(key).textContent = stats?.[key] ?? "–";
    const types = byId("types");
    types.replaceChildren();
    for (const name of stats?.types || []) {
      const tag = document.createElement("span");
      tag.className = "tag " + name;
      tag.textContent = name;
      types.append(tag);
    }
    byId("notes").textContent = stats?.notes.join(" · ") || "";
    byId("notes").hidden = !stats?.notes.length;
  }

  function update(reset = false) {
    const text = editor.value;
    samples[current] = text;
    byId("highlight").innerHTML = paint(text, "schema");
    byId("line-count").textContent = numberLines(byId("input-lines"), text);
    syncInput();
    const parsed = samples.map(sample => sample.trim() ? core.parseSample(sample) : null);
    const invalid = parsed.findIndex(entry => entry?.error);
    const values = parsed.filter(Boolean).map(entry => entry.value);
    const error = byId("error");
    const active = parsed[current];
    byId("format").disabled = !active || Boolean(active.error);
    byId("clear").disabled = !text;
    editor.setAttribute("aria-invalid", String(Boolean(active?.error)));
    const validity = byId("validity");
    validity.classList.toggle("invalid", Boolean(active?.error));
    validity.innerHTML = !active ? "Empty sample" : active.error ? icon("alert") + "Invalid JSON" : icon("ok") + "Valid JSON";
    outputData = null;
    error.replaceChildren();
    if (invalid >= 0) {
      const problem = parsed[invalid];
      error.textContent = "Sample " + (invalid + 1) + " · Line " + problem.line + ", column " + problem.column + " — " + problem.error;
      if (invalid !== current) {
        const button = document.createElement("button");
        button.textContent = "View";
        button.onclick = () => openSample(invalid);
        error.append(button);
      }
    } else if (values.length) {
      try { outputData = core.generate(values, options); }
      catch (failure) { error.textContent = failure.message; }
    }
    error.hidden = !error.textContent;
    showOutput(reset);
    showStats(outputData?.stats);
  }

  function openSample(index, focus = true) {
    current = index;
    tabs.replaceChildren();
    samples.forEach((_, i) => {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.id = "sample-" + i;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", "input-panel");
      tab.textContent = "Sample " + (i + 1);
      selectTab(tab, i === index);
      tab.onclick = () => openSample(i);
      if (samples.length > 1) {
        tab.setAttribute("aria-keyshortcuts", "Delete");
        const close = document.createElement("span");
        close.title = "Remove sample " + (i + 1) + " (Delete)";
        close.className = "remove";
        close.innerHTML = icon("close");
        close.onclick = event => {
          event.stopPropagation();
          removeSample(i);
        };
        tab.append(close);
      }
      tabs.append(tab);
    });
    panel.setAttribute("aria-labelledby", "sample-" + index);
    byId("sample-count").textContent = samples.length;
    editor.value = samples[index];
    editor.scrollTo(0, 0);
    const tab = tabs.children[index];
    if (focus) tab.focus({ preventScroll: true });
    const scroll = tabs;
    if (tab.offsetLeft < scroll.scrollLeft || tab.offsetLeft + tab.offsetWidth > scroll.scrollLeft + scroll.clientWidth) {
      scroll.scrollLeft = tab.offsetLeft - 6;
    }
    update();
  }
  function removeSample(index) {
    if (samples.length === 1) return;
    samples.splice(index, 1);
    openSample(Math.min(current - Number(index < current), samples.length - 1));
    notify("Sample removed");
  }
  byId("add-sample").onclick = () => {
    samples.push("");
    openSample(samples.length - 1);
    editor.focus();
  };
  editor.oninput = () => update();
  byId("format").onclick = () => {
    editor.value = JSON.stringify(JSON.parse(editor.value), null, 2);
    update();
    editor.focus();
  };
  byId("clear").onclick = () => {
    editor.focus();
    editor.select();
    if (!document.execCommand("delete")) editor.value = "";
    update();
  };
  for (const tab of byId("output-tabs").children) {
    tab.onclick = () => {
      mode = tab.dataset.mode;
      showOutput(true);
    };
  }
  for (const list of [tabs, byId("output-tabs")]) {
    list.onkeydown = event => {
      if (list === tabs && event.key === "Delete") return removeSample(current);
      const buttons = Array.from(list.children);
      const now = buttons.indexOf(event.target);
      const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: buttons.length - 1 }[event.key];
      if (typeof next !== "number") return;
      event.preventDefault();
      const target = buttons[(next + buttons.length) % buttons.length];
      target.focus();
      target.click();
    };
  }

  function toggleMenu(show) {
    menu.hidden = !show;
    loadButton.setAttribute("aria-expanded", String(show));
  }
  function loadExample(name) {
    example = examples[name];
    samples = example.samples.map(value => JSON.stringify(value, null, 2));
    Object.assign(options, { root: example.root, title: example.title });
    for (const button of menu.children) {
      if (button.dataset.example === name) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    }
    toggleMenu(false);
    openSample(0, false);
    output.scrollTo(0, 0);
  }
  loadButton.onclick = () => toggleMenu(menu.hidden);
  for (const button of menu.children) {
    button.onclick = () => {
      loadExample(button.dataset.example);
      loadButton.focus();
      notify(button.textContent + " loaded");
    };
  }
  document.addEventListener("click", event => {
    if (!event.target.closest(".presets")) toggleMenu(false);
  });
  document.addEventListener("focusin", event => {
    if (!event.target.closest(".presets")) toggleMenu(false);
  });

  byId("copy").onclick = async () => {
    const code = outputData[mode];
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(output);
      if (!document.execCommand("copy")) return notify("Code selected. Use your copy shortcut.");
      selection.removeAllRanges();
    }
    notify("Copied to clipboard");
  };
  byId("download").onclick = () => {
    const blob = new Blob([outputData[mode]], { type: mode === "schema" ? "application/json" : "text/plain" });
    const link = document.createElement("a");
    link.download = filename();
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    notify("Downloaded " + link.download);
  };

  function fillOptions(values) {
    for (const [key, value] of Object.entries(values)) {
      const field = form.elements.namedItem(key);
      if (field.type === "checkbox") field.checked = value;
      else field.value = value;
    }
  }
  byId("settings").onclick = () => {
    fillOptions(options);
    dialog.showModal();
  };
  byId("defaults").onclick = () => fillOptions({ ...defaults, root: example.root, title: example.title });
  byId("close").onclick = () => dialog.close();
  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    for (const key of ["root", "title"]) options[key] = data.get(key).trim() || example[key];
    for (const key of Object.keys(defaults)) options[key] = data.has(key);
    dialog.close();
    update();
    notify("Settings applied");
  };
  for (const button of document.querySelectorAll(".expand")) {
    button.onclick = () => {
      const pane = button.closest(".pane");
      const opened = pane.classList.toggle("open");
      byId("workspace").classList.toggle("expanded", opened);
      button.setAttribute("aria-pressed", String(opened));
      button.setAttribute("aria-label", button.title = (opened ? "Restore " : "Expand ") + pane.id);
      button.innerHTML = icon(opened ? "shrink" : "expand");
    };
  }
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || dialog.open) return;
    if (!menu.hidden) {
      toggleMenu(false);
      loadButton.focus();
    } else document.querySelector(".open .expand")?.click();
  });
  loadExample(Object.hasOwn(examples, params.get("example")) ? params.get("example") : "order");
})();
