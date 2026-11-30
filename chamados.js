(function () {
  const cfg = window.ESTOQUE_CONFIG || {};
  let listaUmfs = [];
  let itensEstoqueCache = [];
  let itensSelecionados = [];
  let ultimoResumoWhatsApp = "";

  function parseCSVSimples(textoCSV) {
    if (!textoCSV || String(textoCSV).trim().startsWith("<")) return [];
    const linhas = textoCSV.trim().split(/\r?\n/);
    if (linhas.length < 2) return [];

    const separarLinha = (linha) => {
      const resultado = [];
      let atual = "";
      let entreAspas = false;
      for (let i = 0; i < linha.length; i++) {
        const ch = linha[i];
        if (ch === '"') {
          entreAspas = !entreAspas;
        } else if (ch === "," && !entreAspas) {
          resultado.push(atual.trim());
          atual = "";
        } else {
          atual += ch;
        }
      }
      resultado.push(atual.trim());
      return resultado;
    };

    return linhas.map(separarLinha);
  }

  async function carregarUmfs() {
    if (!cfg.UMF_CSV_URL) return;
    try {
      const url = `${cfg.UMF_CSV_URL}${cfg.UMF_CSV_URL.includes("?") ? "&" : "?"}_t=${Date.now()}`;
      const resp = await fetch(url);
      const csv = await resp.text();
      const tabela = parseCSVSimples(csv);
      if (tabela.length < 2) return;

      const cabecalho = tabela[0].map((c) => c.toUpperCase());
      let idxUmf = cabecalho.indexOf("UMF");
      if (idxUmf === -1) idxUmf = 6;

      listaUmfs = tabela
        .slice(1)
        .map((col) => col[idxUmf] || "")
        .filter((v) => v && v.toUpperCase() !== "UMF");

      const datalist = document.getElementById("listaUmfs");
      if (datalist) {
        datalist.innerHTML = "";
        listaUmfs.forEach((umf) => {
          const opt = document.createElement("option");
          opt.value = umf.toUpperCase();
          datalist.appendChild(opt);
        });
      }
    } catch (err) {
      console.error("Erro ao carregar UMFs:", err);
    }
  }

  async function carregarItensParaChamado() {
    if (window.estado && Array.isArray(window.estado.itens) && window.estado.itens.length > 0) {
      itensEstoqueCache = window.estado.itens;
      return itensEstoqueCache;
    }

    if (!cfg.SHEET_CSV_URL) return [];

    try {
      const url = `${cfg.SHEET_CSV_URL}${cfg.SHEET_CSV_URL.includes("?") ? "&" : "?"}_t=${Date.now()}`;
      const resp = await fetch(url);
      const csv = await resp.text();
      const tabela = parseCSVSimples(csv);
      if (tabela.length < 2) return [];

      const cabecalho = tabela[0].map((c) => c.toUpperCase());
      let idxItem = cabecalho.indexOf("ITEM");
      let idxQtd = cabecalho.indexOf("QTD");
      if (idxItem === -1) idxItem = 0;
      if (idxQtd === -1) idxQtd = 1;

      itensEstoqueCache = tabela
        .slice(1)
        .filter((col) => col[idxItem])
        .map((col) => ({
          item: col[idxItem],
          qtd: Number(String(col[idxQtd] || "0").replace(",", ".")) || 0
        }));

      return itensEstoqueCache;
    } catch (err) {
      console.error("Erro ao carregar itens do estoque:", err);
      return [];
    }
  }

  async function atualizarSelectItensPorTipo(tipo, itemPreSelecionado = "") {
    const select = document.getElementById("selectItemEstoque");
    if (!select) return;
    select.innerHTML = `<option value="">Carregando itens...</option>`;

    const todosItens = await carregarItensParaChamado();
    select.innerHTML = `<option value="">Escolha um item (${tipo})...</option>`;

    if (!todosItens.length) {
      select.innerHTML = `<option value="">Nenhum item encontrado na planilha</option>`;
      return;
    }

    const palavrasUni = (cfg.PALAVRAS_UNIFORME || []).map((p) => String(p).toUpperCase());
    const palavrasEpi = (cfg.PALAVRAS_EPI || []).map((p) => String(p).toUpperCase());

    const filtrados = todosItens.filter((it) => {
      const nome = it.item.toUpperCase();
      const ehUni = palavrasUni.some((p) => nome.includes(p));
      const ehEpi = palavrasEpi.some((p) => nome.includes(p));

      if (tipo === "UNIFORME") return ehUni || (!ehUni && !ehEpi);
      if (tipo === "EPI") return ehEpi || (!ehUni && !ehEpi);
      return true;
    });

    const listaFinal = filtrados.length > 0 ? filtrados : todosItens;

    listaFinal.forEach((it) => {
      const opt = document.createElement("option");
      opt.value = it.item;
      opt.textContent = `${it.item} (Saldo: ${it.qtd})`;
      if (itemPreSelecionado && it.item.toUpperCase() === itemPreSelecionado.toUpperCase()) {
        opt.selected = true;
      }
      select.appendChild(opt);
    });
  }

  function renderizarItensSelecionados() {
    const ul = document.getElementById("listaItensSelecionados");
    if (!ul) return;
    ul.innerHTML = "";
    itensSelecionados.forEach((entry, idx) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <span><strong>${entry.qtd}x</strong> ${entry.item}</span>
        <button type="button" class="btn-remover-item" data-idx="${idx}">Remover</button>
      `;
      li.querySelector("button").addEventListener("click", () => {
        itensSelecionados.splice(idx, 1);
        renderizarItensSelecionados();
      });
      ul.appendChild(li);
    });
  }

  function resetarFormularioChamado() {
    const form = document.getElementById("formChamado");
    if (form) form.reset();
    form?.classList.remove("oculto");
    document.getElementById("resultadoChamado")?.classList.add("oculto");
    document.getElementById("blocoItensChamado")?.classList.add("oculto");
    itensSelecionados = [];
    renderizarItensSelecionados();
  }

  window.abrirChamadoComItem = async function (itemObj) {
    document.getElementById("modalConsultarChamado")?.classList.add("oculto");
    resetarFormularioChamado();

    const tipoSugerido = itemObj.categoria === "UNIFORME" ? "UNIFORME" : "EPI";
    const selectTipo = document.getElementById("selectTipo");
    if (selectTipo) selectTipo.value = tipoSugerido;

    document.getElementById("blocoItensChamado")?.classList.remove("oculto");
    await atualizarSelectItensPorTipo(tipoSugerido, itemObj.item);

    document.getElementById("modalAbrirChamado")?.classList.remove("oculto");
  };

  async function carregarRadarRecentes() {
    const box = document.getElementById("radarLista");
    if (!box) return;
    if (!cfg.CHAMADOS_API_URL) {
      box.innerHTML = `<p class="radar-vazio">Use "Consultar Chamado" no topo para acompanhar seu protocolo.</p>`;
      return;
    }

    try {
      const url = `${cfg.CHAMADOS_API_URL}?acao=recentes&_t=${Date.now()}`;
      const resp = await fetch(url);
      const texto = await resp.text();
      if (!texto || texto.trim().startsWith("<")) {
        box.innerHTML = `<p class="radar-vazio">Use "Consultar Chamado" no topo para acompanhar qualquer protocolo.</p>`;
        return;
      }

      const dados = JSON.parse(texto);
      if (!dados.ok || !Array.isArray(dados.chamados) || !dados.chamados.length) {
        box.innerHTML = `<p class="radar-vazio">Use "Consultar Chamado" no topo para acompanhar qualquer protocolo.</p>`;
        return;
      }

      box.innerHTML = "";
      dados.chamados.slice(0, 6).forEach((c) => {
        const card = document.createElement("div");
        card.className = "radar-card";
        card.innerHTML = `
          <div class="radar-card-topo">
            <span class="radar-proto">${c.protocolo}</span>
            <span class="status-pill">${c.status || "PENDENTE"}</span>
          </div>
          <div class="radar-umf">${c.umf || "UMF"} • ${c.tipo || ""}</div>
          <div class="radar-meta">${c.dataHora || ""}</div>
        `;
        card.addEventListener("click", () => {
          document.getElementById("modalAbrirChamado")?.classList.add("oculto");
          const input = document.getElementById("inputProtocoloConsulta");
          if (input) input.value = c.protocolo;
          document.getElementById("modalConsultarChamado")?.classList.remove("oculto");
          document.getElementById("formConsultaProtocolo")?.dispatchEvent(new Event("submit"));
        });
        box.appendChild(card);
      });
    } catch (_) {
      box.innerHTML = `<p class="radar-vazio">Use "Consultar Chamado" no topo para acompanhar qualquer protocolo.</p>`;
    }
  }

  document.querySelectorAll(".texto-maiusculo").forEach((campo) => {
    campo.addEventListener("input", () => {
      campo.value = campo.value.toUpperCase();
    });
  });

  document.getElementById("btnAbrirChamado")?.addEventListener("click", () => {
    document.getElementById("modalConsultarChamado")?.classList.add("oculto");
    resetarFormularioChamado();
    carregarItensParaChamado();
    document.getElementById("modalAbrirChamado")?.classList.remove("oculto");
  });

  document.getElementById("fecharModalChamado")?.addEventListener("click", () => {
    document.getElementById("modalAbrirChamado")?.classList.add("oculto");
  });

  document.getElementById("btnConsultarChamado")?.addEventListener("click", () => {
    document.getElementById("modalAbrirChamado")?.classList.add("oculto");
    const res = document.getElementById("resultadoConsulta");
    if (res) res.innerHTML = "";
    const inp = document.getElementById("inputProtocoloConsulta");
    if (inp) inp.value = "";
    document.getElementById("modalConsultarChamado")?.classList.remove("oculto");
  });

  document.getElementById("fecharModalConsulta")?.addEventListener("click", () => {
    document.getElementById("modalConsultarChamado")?.classList.add("oculto");
  });

  document.getElementById("selectTipo")?.addEventListener("change", (e) => {
    const tipo = e.target.value;
    const bloco = document.getElementById("blocoItensChamado");
    if (!tipo) {
      bloco?.classList.add("oculto");
      return;
    }
    bloco?.classList.remove("oculto");
    atualizarSelectItensPorTipo(tipo);
  });

  document.getElementById("btnAdicionarItem")?.addEventListener("click", () => {
    const select = document.getElementById("selectItemEstoque");
    const qtdInput = document.getElementById("inputQtdItem");
    const item = select?.value || "";
    const qtd = Math.max(1, Number(qtdInput?.value || 1));

    if (!item) {
      alert("Selecione um item antes de adicionar.");
      return;
    }

    const existente = itensSelecionados.find((i) => i.item === item);
    if (existente) {
      existente.qtd += qtd;
    } else {
      itensSelecionados.push({ item, qtd });
    }

    if (select) select.value = "";
    if (qtdInput) qtdInput.value = 1;
    renderizarItensSelecionados();
  });

  document.getElementById("btnLimparChamado")?.addEventListener("click", resetarFormularioChamado);
  document.getElementById("btnNovoChamado")?.addEventListener("click", resetarFormularioChamado);

  document.getElementById("formChamado")?.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (!itensSelecionados.length) {
      alert("Adicione pelo menos 1 item ao chamado antes de finalizar.");
      return;
    }

    const btn = document.getElementById("btnFinalizarChamado");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Gerando protocolo...";
    }

    const umf = (document.getElementById("inputUmf")?.value || "").trim().toUpperCase();
    const solicitante = (document.getElementById("inputSolicitante")?.value || "")
      .trim()
      .toUpperCase();
    const tipo = (document.getElementById("selectTipo")?.value || "").trim().toUpperCase();
    const beneficiario = (document.getElementById("inputBeneficiario")?.value || "")
      .trim()
      .toUpperCase();
    const funcao = (document.getElementById("inputFuncao")?.value || "").trim().toUpperCase();
    const itensTexto = itensSelecionados.map((i) => `${i.qtd}x ${i.item}`).join(" | ");

    try {
      const resp = await fetch(cfg.CHAMADOS_API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          acao: "criar",
          umf,
          solicitante,
          tipo,
          beneficiario,
          funcao,
          itens: itensTexto
        })
      });

      const dados = await resp.json();
      if (!dados.ok) {
        throw new Error(dados.erro || "Falha ao registrar chamado.");
      }

      const protoEl = document.getElementById("numeroProtocoloGerado");
      if (protoEl) protoEl.textContent = dados.protocolo;

      ultimoResumoWhatsApp =
        `*CHAMADO SOLICITADO*\n` +
        `Protocolo: *${dados.protocolo}*\n` +
        `UMF: *${umf}*\n` +
        `Solicitante: *${solicitante}*\n` +
        `Tipo: *${tipo}*\n` +
        `Para quem: *${beneficiario}*\n` +
        `Função: *${funcao}*\n` +
        `Itens: *${itensTexto}*`;

      const btnZapPronto = document.getElementById("btnEnviarZapPronto");
      if (btnZapPronto) {
        const numDestino = (cfg.WHATSAPP_NUMERO || "").replace(/\D/g, "");
        btnZapPronto.href = `https://wa.me/${numDestino}?text=${encodeURIComponent(ultimoResumoWhatsApp)}`;
      }

      document.getElementById("formChamado")?.classList.add("oculto");
      document.getElementById("resultadoChamado")?.classList.remove("oculto");
      carregarRadarRecentes();
    } catch (err) {
      alert("Erro ao finalizar chamado: " + err.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Finalizar Chamado";
      }
    }
  });

  document.getElementById("btnFecharJanelaChamado")?.addEventListener("click", () => {
    document.getElementById("modalAbrirChamado")?.classList.add("oculto");
  });

  document.getElementById("formConsultaProtocolo")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const protocolo = (document.getElementById("inputProtocoloConsulta")?.value || "")
      .trim()
      .toUpperCase();
    const box = document.getElementById("resultadoConsulta");
    if (!box) return;

    box.innerHTML = `<p>Buscando protocolo <strong>${protocolo}</strong>...</p>`;

    try {
      const url = `${cfg.CHAMADOS_API_URL}?acao=consultar&protocolo=${encodeURIComponent(protocolo)}`;
      const resp = await fetch(url);
      const dados = await resp.json();

      if (!dados.ok) {
        box.innerHTML = `<p style="color:#991b1b;font-weight:600;">${dados.erro}</p>`;
        return;
      }

      const c = dados.chamado;
      box.innerHTML = `
        <div class="consulta-card">
          <div><span class="status-pill">STATUS: ${c.status}</span></div>
          <div><strong>Protocolo:</strong> ${c.protocolo} (${c.dataHora})</div>
          <div><strong>UMF:</strong> ${c.umf}</div>
          <div><strong>Solicitante:</strong> ${c.solicitante}</div>
          <div><strong>Para quem:</strong> ${c.beneficiario} (${c.funcao})</div>
          <div><strong>Tipo:</strong> ${c.tipo}</div>
          <div><strong>Itens:</strong> ${c.itens}</div>
          ${c.observacao ? `<div><strong>Observação:</strong> ${c.observacao}</div>` : ""}
        </div>
      `;
    } catch (err) {
      box.innerHTML = `<p style="color:#991b1b;">Erro ao consultar: ${err.message}</p>`;
    }
  });

  document.getElementById("btnAtualizarRadar")?.addEventListener("click", carregarRadarRecentes);

  carregarUmfs();
  carregarItensParaChamado();
  carregarRadarRecentes();
})();
