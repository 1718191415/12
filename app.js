(function () {
  const cfg = window.ESTOQUE_CONFIG || {};

  const estado = (window.estado = {
    itens: [],
    busca: "",
    categoria: "TODOS",
    status: "TODOS"
  });

  const textoAviso = document.getElementById("textoAvisoOperacao");
  if (textoAviso) {
    textoAviso.textContent =
      cfg.AVISO_OPERACAO ||
      "Confira o saldo disponível antes de abrir o chamado e guarde o número do protocolo.";
  }

  const btnZapGeral = document.getElementById("btnWhatsappGeral");
  if (btnZapGeral) {
    const num = (cfg.WHATSAPP_NUMERO || "").replace(/\D/g, "");
    const msg = encodeURIComponent(
      cfg.WHATSAPP_MENSAGEM_PADRAO || "Olá! Gostaria de falar sobre o estoque."
    );
    btnZapGeral.href = `https://wa.me/${num}?text=${msg}`;
  }

  function pareceInvalido(texto) {
    const t = String(texto || "").trim();
    if (!t) return true;
    return (
      t.startsWith("<") ||
      t.startsWith("{") ||
      t.includes("function ") ||
      t.includes("var ") ||
      t.includes("Object.defineProperty") ||
      t.includes("__defineGetter__")
    );
  }

  function parseCSV(textoCSV) {
    if (!textoCSV || pareceInvalido(textoCSV)) return [];

    const linhas = textoCSV.trim().split(/\r?\n/);
    if (linhas.length < 2) return [];

    const separarLinha = (linha) => {
      const res = [];
      let atual = "";
      let aspas = false;
      for (let i = 0; i < linha.length; i++) {
        const ch = linha[i];
        if (ch === '"') {
          aspas = !aspas;
        } else if (ch === "," && !aspas) {
          res.push(atual.trim());
          atual = "";
        } else {
          atual += ch;
        }
      }
      res.push(atual.trim());
      return res;
    };

    const cabecalho = separarLinha(linhas[0]).map((c) => c.toUpperCase());
    let idxItem = cabecalho.findIndex((c) =>
      ["ITEM", "MATERIAL", "PRODUTO", "DESCRICAO", "DESCRIÇÃO"].includes(c)
    );
    let idxQtd = cabecalho.findIndex((c) =>
      ["QTD", "QUANTIDADE", "SALDO", "QTDE"].includes(c)
    );
    if (idxItem === -1) idxItem = 0;
    if (idxQtd === -1) idxQtd = 1;

    const idxObs = cabecalho.findIndex((c) =>
      ["OBS", "OBSERVACAO", "OBSERVAÇÃO", "STATUS"].includes(c)
    );
    const limiteBaixo = Number(cfg.LIMITE_ESTOQUE_BAIXO ?? 5);

    return linhas
      .slice(1)
      .map((colsRaw) => {
        const cols = separarLinha(colsRaw);
        const item = (cols[idxItem] || "").trim();
        if (!item || pareceInvalido(item) || item.length > 140) return null;

        const qtdRaw = String(cols[idxQtd] || "0")
          .replace(/[^\d,.-]/g, "")
          .replace(",", ".");
        const qtdNum = Number(qtdRaw);
        const saldo = Number.isFinite(qtdNum) ? qtdNum : 0;
        const obs = idxObs >= 0 ? (cols[idxObs] || "").trim() : "";

        let status = "OK";
        if (saldo <= 0) status = "ZERADO";
        else if (saldo <= limiteBaixo) status = "BAIXO";

        const nomeUpper = item.toUpperCase();
        const ehUni = (cfg.PALAVRAS_UNIFORME || []).some((p) =>
          nomeUpper.includes(String(p).toUpperCase())
        );
        const ehEpi = (cfg.PALAVRAS_EPI || []).some((p) =>
          nomeUpper.includes(String(p).toUpperCase())
        );

        let categoria = "OUTROS";
        if (ehEpi) categoria = "EPI";
        else if (ehUni) categoria = "UNIFORME";

        return { item, qtd: saldo, obs, status, categoria, ehEpi, ehUni };
      })
      .filter(Boolean);
  }

  function renderizarResumo() {
    const total = estado.itens.length;
    const ok = estado.itens.filter((i) => i.status === "OK").length;
    const baixo = estado.itens.filter((i) => i.status === "BAIXO").length;
    const zerado = estado.itens.filter((i) => i.status === "ZERADO").length;

    const el = document.getElementById("resumoCards");
    if (!el) return;
    el.innerHTML = `
      <div class="card-resumo"><span>TOTAL DE ITENS</span><strong>${total}</strong></div>
      <div class="card-resumo"><span>ESTOQUE OK</span><strong>${ok}</strong></div>
      <div class="card-resumo"><span>ESTOQUE BAIXO</span><strong>${baixo}</strong></div>
      <div class="card-resumo"><span>ZERADO / CRÍTICO</span><strong>${zerado}</strong></div>
    `;
  }

  function abrirModalMidia(itemObj) {
    const midia =
      (cfg.MIDIA_POR_ITEM || {})[itemObj.item.toUpperCase()] ||
      (cfg.MIDIA_POR_ITEM || {})[itemObj.item];
    const modal = document.getElementById("modalMidia");
    const titulo = document.getElementById("modalTitulo");
    const conteudo = document.getElementById("modalConteudo");

    titulo.textContent = itemObj.item;
    let html = "";
    if (midia && midia.imagem) {
      html += `<img src="${midia.imagem}" alt="${itemObj.item}" style="max-width:100%;border-radius:10px;margin-bottom:10px;" />`;
    }
    if (midia && midia.video) {
      html += `<video src="${midia.video}" controls style="max-width:100%;border-radius:10px;margin-bottom:10px;"></video>`;
    }
    if (midia && midia.link) {
      html += `<p><a href="${midia.link}" target="_blank" rel="noopener">Abrir referência externa</a></p>`;
    }
    if (!html) {
      html = `<p>Nenhuma mídia cadastrada para este item no momento.</p>`;
    }

    conteudo.innerHTML = html;
    modal.classList.remove("oculto");
  }

  function renderizarGrade() {
    const grade = document.getElementById("gradeItens");
    if (!grade) return;

    const filtrados = estado.itens.filter((it) => {
      const bateBusca = !estado.busca || it.item.toUpperCase().includes(estado.busca);
      const bateStatus = estado.status === "TODOS" || it.status === estado.status;

      let bateCat = true;
      if (estado.categoria === "EPI") {
        bateCat = it.ehEpi || (!it.ehEpi && !it.ehUni);
      } else if (estado.categoria === "UNIFORME") {
        bateCat = it.ehUni || (!it.ehEpi && !it.ehUni);
      }

      return bateBusca && bateStatus && bateCat;
    });

    if (!filtrados.length) {
      grade.innerHTML = `<p style="color:var(--texto-suave);">Nenhum item encontrado com os filtros selecionados.</p>`;
      return;
    }

    const meta = Math.max(1, Number(cfg.META_ESTOQUE_NORMAL || 25));
    grade.innerHTML = "";

    filtrados.forEach((it) => {
      const pct = Math.min(100, Math.max(0, Math.round((it.qtd / meta) * 100)));
      const corBarra =
        it.status === "ZERADO" ? "#dc2626" : it.status === "BAIXO" ? "#d97706" : "#16a34a";
      const badgeTexto =
        it.status === "ZERADO" ? "ZERADO" : it.status === "BAIXO" ? "BAIXO" : "OK";
      const catLabel =
        it.categoria === "EPI" ? "EPI" : it.categoria === "UNIFORME" ? "UNIFORME" : "MATERIAL";
      const temMidia = Boolean(
        (cfg.MIDIA_POR_ITEM || {})[it.item.toUpperCase()] || (cfg.MIDIA_POR_ITEM || {})[it.item]
      );

      const card = document.createElement("article");
      card.className = "card-item";
      card.innerHTML = `
        <div class="card-topo">
          <span class="badge-cat">${catLabel}</span>
          <span class="badge-status status-${it.status.toLowerCase()}">${badgeTexto}</span>
        </div>
        <h3 class="card-titulo">${it.item}</h3>
        <div class="card-qtd">Saldo: <strong>${it.qtd}</strong></div>
        <div class="barra-estoque">
          <div class="barra-estoque-preenchido" style="width:${pct}%;background:${corBarra};"></div>
        </div>
        ${it.obs ? `<p class="card-obs">${it.obs}</p>` : ""}
        <div class="card-acoes">
          ${temMidia ? `<button type="button" class="btn-secundario btn-ver-midia">Ver Foto/Mídia</button>` : ""}
          <button type="button" class="btn-solicitar-card">Solicitar item</button>
        </div>
      `;

      const btnMidia = card.querySelector(".btn-ver-midia");
      if (btnMidia) {
        btnMidia.addEventListener("click", () => abrirModalMidia(it));
      }

      card.querySelector(".btn-solicitar-card").addEventListener("click", () => {
        if (typeof window.abrirChamadoComItem === "function") {
          window.abrirChamadoComItem(it);
        }
      });

      grade.appendChild(card);
    });
  }

  async function carregarEstoque() {
    if (!cfg.SHEET_CSV_URL) return;
    try {
      const url = `${cfg.SHEET_CSV_URL}${cfg.SHEET_CSV_URL.includes("?") ? "&" : "?"}_t=${Date.now()}`;
      const resp = await fetch(url);
      const csv = await resp.text();
      estado.itens = parseCSV(csv);
      renderizarResumo();
      renderizarGrade();
    } catch (err) {
      console.error("Erro ao carregar estoque:", err);
    }
  }

  document.getElementById("fecharModal")?.addEventListener("click", () => {
    document.getElementById("modalMidia")?.classList.add("oculto");
  });

  document.getElementById("campoBusca")?.addEventListener("input", (e) => {
    estado.busca = e.target.value.trim().toUpperCase();
    renderizarGrade();
  });

  document.querySelectorAll("#filtrosCategoria .filtro-cat-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("#filtrosCategoria .filtro-cat-btn")
        .forEach((b) => b.classList.remove("ativo"));
      btn.classList.add("ativo");
      estado.categoria = btn.dataset.categoria;
      renderizarGrade();
    });
  });

  document.querySelectorAll("#filtrosStatus .filtro-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("#filtrosStatus .filtro-btn")
        .forEach((b) => b.classList.remove("ativo"));
      btn.classList.add("ativo");
      estado.status = btn.dataset.status;
      renderizarGrade();
    });
  });

  document.getElementById("btnAtualizar")?.addEventListener("click", carregarEstoque);

  carregarEstoque();
})();
