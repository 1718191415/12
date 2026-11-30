(function () {
  const cfg = window.ESTOQUE_CONFIG || {};

  const logoImg = document.getElementById("logoEmpresa");
  if (logoImg) {
    logoImg.addEventListener("load", () => logoImg.classList.remove("oculto"));
    logoImg.addEventListener("error", () => logoImg.classList.add("oculto"));
  }
  
  const estado = (window.estado = {
    itens: [],
    busca: "",
    categoria: "TODOS",
    status: "TODOS",
    erroCarregamento: ""
  });

  const textoAviso = document.getElementById("textoAvisoOperacao");
  if (textoAviso && cfg.AVISO_OPERACAO) {
    textoAviso.textContent = cfg.AVISO_OPERACAO;
  }

  const btnZapGeral = document.getElementById("btnWhatsappGeral");
  if (btnZapGeral) {
    const num = (cfg.WHATSAPP_NUMERO || "").replace(/\D/g, "");
    const msg = encodeURIComponent(
      cfg.WHATSAPP_MENSAGEM_PADRAO || "Olá! Gostaria de falar sobre o estoque."
    );
    btnZapGeral.href = `https://wa.me/${num}?text=${msg}`;
  }

  function atualizarDataHoraPainel() {
    const el = document.getElementById("ultimaAtualizacao");
    if (!el) return;
    el.textContent = new Date().toLocaleString("pt-BR");
  }

  function resetarBotoesFiltroVisuais() {
    document.querySelectorAll("#filtrosCategoria .filtro-cat-btn").forEach((b) => {
      b.classList.toggle("ativo", b.dataset.categoria === estado.categoria);
    });
    document.querySelectorAll("#filtrosStatus .filtro-btn").forEach((b) => {
      b.classList.toggle("ativo", b.dataset.status === estado.status);
    });
  }

  function detectarSeparador(linha) {
    const virgulas = (linha.match(/,/g) || []).length;
    const pontoVirgula = (linha.match(/;/g) || []).length;
    return pontoVirgula > virgulas ? ";" : ",";
  }

  function separarLinhaCSV(linha, sep) {
    const res = [];
    let atual = "";
    let aspas = false;
    for (let i = 0; i < linha.length; i++) {
      const ch = linha[i];
      if (ch === '"') {
        if (aspas && linha[i + 1] === '"') {
          atual += '"';
          i++;
        } else {
          aspas = !aspas;
        }
      } else if (ch === sep && !aspas) {
        res.push(atual.trim());
        atual = "";
      } else {
        atual += ch;
      }
    }
    res.push(atual.trim());
    return res;
  }

  function parseCSV(textoCSV) {
    if (!textoCSV) return [];
    const limpo = String(textoCSV).replace(/^\uFEFF/, "").trim();
    if (!limpo || limpo.startsWith("<!DOCTYPE") || limpo.startsWith("<html")) return [];

    const linhas = limpo.split(/\r?\n/).filter((l) => l.trim() !== "");
    if (linhas.length < 2) return [];

    const sep = detectarSeparador(linhas[0]);
    const cabecalho = separarLinhaCSV(linhas[0], sep).map((c) => c.toUpperCase());

    let idxItem = cabecalho.findIndex((c) =>
      ["ITEM", "MATERIAL", "PRODUTO", "DESCRICAO", "DESCRIÇÃO", "NOME"].includes(c)
    );
    let idxQtd = cabecalho.findIndex((c) =>
      ["QTD", "QUANTIDADE", "SALDO", "QTDE", "ESTOQUE", "TOTAL"].includes(c)
    );

    if (idxItem === -1) idxItem = 0;
    if (idxQtd === -1) idxQtd = cabecalho.length > 1 ? 1 : 0;

    const limiteBaixo = Number(cfg.LIMITE_ESTOQUE_BAIXO ?? 5);

    return linhas
      .slice(1)
      .map((colsRaw) => {
        const cols = separarLinhaCSV(colsRaw, sep);
        const item = (cols[idxItem] || "").trim();
        if (!item) return null;

        const cabUpper = item.toUpperCase();
        if (["ITEM", "MATERIAL", "PRODUTO", "DESCRICAO", "DESCRIÇÃO"].includes(cabUpper)) {
          return null;
        }

        const qtdTexto = String(cols[idxQtd] ?? "0")
          .replace(/\s+/g, "")
          .replace(/[^\d,.-]/g, "")
          .replace(",", ".");
        const qtdNum = Number(qtdTexto);
        const saldo = Number.isFinite(qtdNum) ? qtdNum : 0;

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

        return { item, qtd: saldo, status, categoria, ehEpi, ehUni };
      })
      .filter(Boolean);
  }

  function buscarMidiaDoItem(nomeItem) {
    const mapa = cfg.MIDIA_POR_ITEM || {};
    if (mapa[nomeItem]) return mapa[nomeItem];
    const chaveUpper = Object.keys(mapa).find(
      (k) => k.toUpperCase() === nomeItem.toUpperCase()
    );
    return chaveUpper ? mapa[chaveUpper] : null;
  }

  function abrirModalFoto(itemObj) {
    const midia = buscarMidiaDoItem(itemObj.item);
    const modal = document.getElementById("modalMidia");
    const titulo = document.getElementById("modalTitulo");
    const conteudo = document.getElementById("modalConteudo");

    if (!modal || !titulo || !conteudo) return;
    titulo.textContent = `${itemObj.item} — Qtd: ${itemObj.qtd}`;

    let html = "";
    if (midia && midia.imagem) {
      html += `<img src="${midia.imagem}" alt="${itemObj.item}" style="max-width:100%;border-radius:10px;margin-bottom:10px;" />`;
    }
    if (midia && midia.video) {
      html += `<video src="${midia.video}" controls style="max-width:100%;border-radius:10px;margin-bottom:10px;"></video>`;
    }
    if (midia && midia.link) {
      html += `<p><a href="${midia.link}" target="_blank" rel="noopener">Abrir foto/referência</a></p>`;
    }
    if (!html) {
      html = `<p style="color:var(--texto-suave);">Nenhuma foto cadastrada para este item ainda.</p>`;
    }

    conteudo.innerHTML = html;
    modal.classList.remove("oculto");
  }

  function renderizarGrade() {
    const grade = document.getElementById("gradeItens");
    if (!grade) return;

    if (!estado.itens.length && estado.erroCarregamento) {
      grade.innerHTML = `<p style="color:#991b1b;font-weight:600;">${estado.erroCarregamento}</p>`;
      return;
    }

    const filtrados = estado.itens.filter((it) => {
      const bateBusca = !estado.busca || it.item.toUpperCase().includes(estado.busca);
      const bateStatus = estado.status === "TODOS" || it.status === estado.status;

      let bateCat = true;
      if (estado.categoria === "EPI") {
        bateCat = it.ehEpi;
      } else if (estado.categoria === "UNIFORME") {
        bateCat = it.ehUni;
      }

      return bateBusca && bateStatus && bateCat;
    });

    if (!filtrados.length) {
      grade.innerHTML = `<p style="color:var(--texto-suave);">Nenhum item encontrado com os filtros selecionados.</p>`;
      return;
    }

    grade.innerHTML = "";

    filtrados.forEach((it) => {
      const badgeTexto =
        it.status === "ZERADO" ? "ZERADO" : it.status === "BAIXO" ? "BAIXO" : "OK";
      const catLabel =
        it.categoria === "EPI" ? "EPI" : it.categoria === "UNIFORME" ? "UNIFORME" : "ITEM";

      const card = document.createElement("article");
      card.className = "card-item";
      card.innerHTML = `
        <div class="card-topo">
          <span class="badge-cat">${catLabel}</span>
          <span class="badge-status status-${it.status.toLowerCase()}">${badgeTexto}</span>
        </div>
        <h3 class="card-titulo">${it.item}</h3>
        <div class="card-qtd">Quantidade: <strong>${it.qtd}</strong></div>
        <div class="card-acoes">
          <button type="button" class="btn-foto-card">Foto</button>
        </div>
      `;

      card.querySelector(".btn-foto-card").addEventListener("click", () => abrirModalFoto(it));
      grade.appendChild(card);
    });
  }

  async function buscarCSVComTentativa(urlBase) {
    const urlComCache = `${urlBase}${urlBase.includes("?") ? "&" : "?"}_t=${Date.now()}`;
    try {
      const r1 = await fetch(urlComCache, { cache: "no-store" });
      if (r1.ok) {
        const txt1 = await r1.text();
        if (txt1 && !txt1.trim().startsWith("<!DOCTYPE")) return txt1;
      }
    } catch (_) {}

    const r2 = await fetch(urlBase);
    if (!r2.ok) {
      throw new Error(`HTTP ${r2.status}`);
    }
    return await r2.text();
  }

  async function carregarEstoque() {
    estado.erroCarregamento = "";
    if (!cfg.SHEET_CSV_URL) {
      estado.erroCarregamento = "Link da planilha de estoque não configurado em config.js.";
      atualizarDataHoraPainel();
      renderizarGrade();
      return;
    }

    try {
      const csv = await buscarCSVComTentativa(cfg.SHEET_CSV_URL);
      const parsed = parseCSV(csv);
      if (parsed.length > 0) {
        estado.itens = parsed;
      } else if (!estado.itens.length) {
        estado.erroCarregamento =
          "Não foi possível ler itens da planilha CSV. Verifique se a aba ESTOQUE está publicada como CSV.";
      }
      atualizarDataHoraPainel();
      renderizarGrade();
    } catch (err) {
      console.error("Erro ao carregar estoque:", err);
      if (!estado.itens.length) {
        estado.erroCarregamento =
          "Erro ao buscar dados da planilha de estoque. Tente clicar em 'Atualizar agora'.";
      }
      atualizarDataHoraPainel();
      renderizarGrade();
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
      estado.categoria = btn.dataset.categoria || "TODOS";
      resetarBotoesFiltroVisuais();
      renderizarGrade();
    });
  });

  document.querySelectorAll("#filtrosStatus .filtro-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      estado.status = btn.dataset.status || "TODOS";
      resetarBotoesFiltroVisuais();
      renderizarGrade();
    });
  });

  document.getElementById("btnAtualizar")?.addEventListener("click", carregarEstoque);

  resetarBotoesFiltroVisuais();
  atualizarDataHoraPainel();
  carregarEstoque();
})();
