/** @odoo-module */
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { Component, useState, useRef, onMounted } from "@odoo/owl";

export class Designer extends Component {
  static template = "zyra_pos_receipt_designer.Designer";

  setup() {
    this.orm = useService("orm");
    this.notification = useService("notification");
    this.codeEditorRef = useRef("codeEditor");
    this.codeHighlightRef = useRef("codeHighlight");
    this.previewRef = useRef("previewContent");
    this.previewPaneRef = useRef("previewPane");
    this.lineNumbersRef = useRef("lineNumbers");

    this.state = useState({
      code: `<div class="pos-receipt">\n  <div style="text-align: center;">\n    <h2>Store Name</h2>\n  </div>\n</div>`,
      lineCount: 1,
      zoom: 0.9,
      templates: [],
      openTabs: [],
      logos: [],
      activeTabId: null,
      templateName: "untitled.xml",
      sidebarView: "explorer",
      aiPrompt: "",
      isAiGenerating: false,
      groqApiKey: null,
    });

    onMounted(async () => {
      await this.loadTemplates();
      await this.loadLogos();
      await this.loadAiConfig();
      this.processCode(this.state.code);
    });
  }

  // --- THE SCROLL FIX ---
  syncScroll(ev) {
    const textarea = ev.target;
    // Sync the highlight layer
    if (this.codeHighlightRef.el) {
      this.codeHighlightRef.el.scrollTop = textarea.scrollTop;
      this.codeHighlightRef.el.scrollLeft = textarea.scrollLeft;
    }
    // Sync line numbers
    if (this.lineNumbersRef.el) {
      this.lineNumbersRef.el.scrollTop = textarea.scrollTop;
    }
  }

  processCode(code) {
    this.state.code = code;
    const lines = code.split("\n");
    this.state.lineCount = lines.length;

    if (this.codeHighlightRef.el) {
      // We add a space at the end to prevent the "last line jump" bug
      this.codeHighlightRef.el.innerHTML = this.highlightXML(code) + "\n ";
    }
    if (this.lineNumbersRef.el) {
      this.lineNumbersRef.el.innerHTML = lines
        .map((_, i) => `<div>${i + 1}</div>`)
        .join("");
    }

    clearTimeout(this.previewTimer);
    this.previewTimer = setTimeout(() => {
      if (this.previewRef.el) this.previewRef.el.innerHTML = code;
    }, 100);
  }

  highlightXML(code) {
    const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
    let esc = code.replace(/[&<>]/g, (s) => map[s]);
    return esc.replace(
      /(&lt;!--[\s\S]*?--&gt;)|(&lt;\/?[a-z0-9-]+|[:\w-]+(?==)|&quot;.*?&quot;)|(t-[a-z]+)/gi,
      (m, comment, tag, odoo) => {
        if (comment) return `<span class="syntax-comment">${m}</span>`;
        if (odoo) return `<span class="syntax-odoo">${m}</span>`;
        if (m.startsWith("&lt;")) return `<span class="syntax-tag">${m}</span>`;
        if (m.includes("=")) return `<span class="syntax-attr">${m}</span>`;
        if (m.startsWith("&quot;"))
          return `<span class="syntax-string">${m}</span>`;
        return m;
      },
    );
  }

  updateCode(newCode) {
    this.state.code = newCode;
    if (this.codeEditorRef.el) this.codeEditorRef.el.value = newCode;
    this.processCode(newCode);
  }

  formatCode() {
    let code = this.state.code.replace(/>\s+</g, "><").trim();
    let formatted = "";
    let indent = 0;
    code.split(/(?=<)|(?<=>)/).forEach((node) => {
      if (node.match(/^<\/\w/)) indent--;
      formatted += "  ".repeat(Math.max(0, indent)) + node + "\n";
      if (node.match(/^<\w[^>]*[^\/]>$/) && !node.startsWith("</")) indent++;
    });
    this.updateCode(formatted.trim());
  }
  async generateWithAI() {
    if (!this.state.aiPrompt) return;
    if (!this.state.groqApiKey) {
      await this.loadAiConfig();
    }
    if (!this.state.groqApiKey) {
      this.notification.add("Please set Groq API Key in Settings.", {
        type: "warning",
      });
      return;
    }
    this.state.isAiGenerating = true;
    try {
      const response = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.state.groqApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: [
              {
                role: "system",
                content: `You are an expert Odoo QWeb Developer specializing in Point of Sale (POS) receipts.
                RULES:
                1. ONLY output valid XML wrapped in a <div class="pos-receipt"> tag.
                2. Use Odoo QWeb directives: t-if, t-else, t-foreach, t-as, t-esc, t-out, t-set.
                3. Use POS-specific receipt tags and classes: "receipt-total", "receipt-line", "receipt-orderlines".
                4. For dynamic data, use placeholder variables like: t-esc="line.product_name", t-esc="order.name", t-esc="receipt.total_with_tax".
                5. Use inline CSS for styling (text-align, font-weight, border-bottom).
                6. DO NOT include <html>, <body>, or <script> tags.
                7. DO NOT provide any introductory text or explanations. Output ONLY the code.`,
              },
              {
                role: "user",
                content: `Generate a receipt template for: ${this.state.aiPrompt}`,
              },
            ],
            temperature: 0.2, // Lower temperature makes it more focused and less "creative" with non-Odoo code
          }),
        },
      );
      const data = await response.json();
      let aiCode = data.choices[0]?.message?.content || "";

      // Clean up the code in case the AI includes markdown backticks
      aiCode = aiCode.replace(/```xml|```html|```/g, "").trim();

      if (aiCode) {
        this.updateCode(aiCode);
      }
    } catch (e) {
      this.notification.add("AI Generation failed", { type: "danger" });
      console.error(e);
    } finally {
      this.state.isAiGenerating = false;
    }
  }

  insertLogo(logo) {
    const logoXml = `\n<div style="text-align:center;">\n  <img src="/web/image/zyra.receipt.logo/${logo.id}/image" style="width:100px;"/>\n</div>\n`;
    const editor = this.codeEditorRef.el;
    const start = editor.selectionStart;
    this.updateCode(
      editor.value.substring(0, start) +
        logoXml +
        editor.value.substring(start),
    );
  }

  async loadLogos() {
    this.state.logos = await this.orm.searchRead(
      "zyra.receipt.logo",
      [],
      ["id", "name"],
    );
  }
  async loadAiConfig() {
    this.state.groqApiKey = await this.orm.call(
      "zyra.receipt.template",
      "get_groq_api_key",
      [],
    );
  }
  async loadTemplates() {
    this.state.templates = await this.orm.searchRead(
      "zyra.receipt.template",
      [],
      ["id", "name", "code"],
    );
  }
  openTemplate(tpl) {
    if (!this.state.openTabs.includes(tpl.id)) this.state.openTabs.push(tpl.id);
    this.selectTab(tpl.id);
  }
  selectTab(id) {
    const tpl = this.state.templates.find((t) => t.id === id);
    if (tpl) {
      this.state.activeTabId = id;
      this.state.templateName = tpl.name;
      this.updateCode(tpl.code);
    }
  }
  closeTab(id, ev) {
    ev.stopPropagation();
    this.state.openTabs = this.state.openTabs.filter((tid) => tid !== id);
    if (this.state.activeTabId === id) {
      this.state.activeTabId = this.state.openTabs[0] || null;
      if (this.state.activeTabId) this.selectTab(this.state.activeTabId);
    }
  }
  async saveTemplate() {
    const data = { name: this.state.templateName, code: this.state.code };
    if (this.state.activeTabId)
      await this.orm.write(
        "zyra.receipt.template",
        [this.state.activeTabId],
        data,
      );
    else {
      const newId = await this.orm.create("zyra.receipt.template", [data]);
      this.state.activeTabId = newId[0];
      this.state.openTabs.push(newId[0]);
    }
    this.notification.add("File Saved", { type: "success" });
    await this.loadTemplates();
  }
  onCodeInput(ev) {
    this.processCode(ev.target.value);
  }
}

registry
  .category("actions")
  .add("zyra_pos_receipt_designer.Designer", Designer);
