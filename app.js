(function () {
  const cfg = window.ESTOQUE_CONFIG || {};

  const estado = {
    itens: [],
    umfs: [],
    busca: "",
    categoria: "TODOS",
    status: "TODOS",
    carregando: false,
    erro: ""
  };

  function configurarLogo(idImg) {
    const img = document.getElementById(idImg);
    if (!img) return;
    if (img.complete && img.naturalWidth > 0) {
      img.classList.remove("oculto");
    }
    img.addEventListener("load", () => img.classList.remove("oculto"));
    img.addEventListener("error", () => img.classList.add("oculto"));
  }
  configurarLogo("logoEsquerda");
  configurarLogo("logoDireita");

  const btnZap = document.getElementById("btnWhatsappGeral");
  if (btnZap && cfg.WHATSAPP_NUMERO) {
    const msg = encodeURIComponent(cfg.MENSAGEM_WHATSAPP_PADRAO || "Olá! Gostaria de falar sobre o estoque.");
    btnZap.href = `https://wa.me/${cfg.WHATSAPP_NUMERO}?text=${msg}`;
  }

  const avisoEl = document.getElementById("textoAvisoOperacao");
  if (avisoEl && cfg.TEXTO_AVISO_OPERACAO) {
    avisoEl.textContent = cfg.TEXTO_AVISO_OPERACAO;
  }

  function parseCSV(texto) {
    const linhas = [];
    let atual = [];
    let valor = "";
    let entreAspas = false;

    for (let i = 0; i < texto.length; i++) {
      const ch = texto[i];
      const prox = texto[i + 1];

      if (ch === '"') {
        if (entreAspas && prox === '"') {
          valor += '"';
          i++;
        } else {
          entreAspas = !entreAspas;
        }
      } else if (ch === "," && !entreAspas) {
        atual.push(valor.trim());
        valor = "";
      } else if ((ch === "\n" || ch === "\r") && !entreAspas) {
        if (ch === "\r" && prox === "\n") i++;
        atual.push(valor.trim());
        if (atual.some((c) => c !== "")) linhas.push(atual);
        atual = [];
        valor = "";
      } else {
        valor += ch;
      }
    }

    if (valor.length > 0 || atual.length > 0) {
      atual.push(valor.trim());
      if (atual.some((c) => c !== "")) linhas.push(atual);
    }

    if (!linhas.length) return [];
    const cabecalhos = linhas[0].map((h) => h.toLowerCase().trim());

    return linhas.slice(1).map((linha) => {
      const obj = {};
      cabecalhos.forEach((col, idx) => {
        obj[col] = linha[idx] !== undefined ? linha[idx] : "";
      });
      return obj;
    });
  }

  // Tudo que começa com "UNIFORME" na frente é UNIFORME; o restante é EPI
  function detectarCategoriaPorNome(nomeItem) {
    const limpo = String(nomeItem || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .trim();

    if (/^UNIFORME(\s|[-_]|$)/.test(limpo)) {
      return "UNIFORME";
    }
    return "EPI";
  }

  function calcularStatus(qtd, minAlerta) {
    if (qtd <= 0) return "ZERADO";
    if (qtd <= minAlerta) return "BAIXO";
    return "OK";
  }

  function formatarStatus(status) {
    if (status === "ZERADO") return { texto: "ZERADO", classe: "status-zerado", cardClasse: "card-status-zerado" };
    if (status === "BAIXO") return { texto: "BAIXO", classe: "status-baixo", cardClasse: "card-status-baixo" };
    return { texto: "OK", classe: "status-ok", cardClasse: "card-status-ok" };
  }

  async function carregarDados() {
    estado.carregando = true;
    estado.erro = "";
    renderizarTudo();

    try {
      const sepEstoque = cfg.SHEET_CSV_URL.includes("?") ? "&" : "?";
      const urlEstoque = `${cfg.SHEET_CSV_URL}${sepEstoque}_t=${Date.now()}`;
      const respEstoque = await fetch(urlEstoque);
      if (!respEstoque.ok) throw new Error("Falha ao carregar planilha de estoque.");
      const csvEstoque = await respEstoque.text();
      const linhasEstoque = parseCSV(csvEstoque);

      const limiteBaixo = Number(cfg.ESTOQUE_BAIXO_LIMITE ?? 5);

      estado.itens = linhasEstoque
        .map((row) => {
          const nome = String(row.item || row.nome || row.produto || "").trim();
          if (!nome) return null;
          const qtdNum = Number(String(row.quantidade ?? row.qtd ?? 0).replace(",", "."));
          const quantidade = Number.isFinite(qtdNum) ? Math.max(0, Math.floor(qtdNum)) : 0;
          const minRaw = Number(String(row.minimo ?? row.min ?? limiteBaixo).replace(",", "."));
          const minimo = Number.isFinite(minRaw) && minRaw > 0 ? minRaw : limiteBaixo;
          const categoria = detectarCategoriaPorNome(nome);
          const status = calcularStatus(quantidade, minimo);

          return {
            nome,
            quantidade,
            categoria,
            status
          };
        })
        .filter(Boolean);

      window.ESTOQUE_DADOS = {
        itens: estado.itens,
        umfs: estado.umfs
      };

      if (cfg.UMF_CSV_URL) {
        try {
          const sepUmf = cfg.UMF_CSV_URL.includes("?") ? "&" : "?";
          const urlUmf = `${cfg.UMF_CSV_URL}${sepUmf}_t=${Date.now()}`;
          const respUmf = await fetch(urlUmf);
          if (respUmf.ok) {
            const csvUmf = await respUmf.text();
            const linhasUmf = parseCSV(csvUmf);
            estado.umfs = linhasUmf
              .map((r) => String(r.umf || r.unidade || r.nome || Object.values(r)[0] || "").trim())
              .filter(Boolean);
            window.ESTOQUE_DADOS.umfs = estado.umfs;
            popularDatalistUmfs(estado.umfs);
          }
        } catch (_) {
          // Mantém lista atual se falhar
        }
      }

      const atualEl = document.getElementById("ultimaAtualizacao");
      if (atualEl) {
        atualEl.textContent = new Date().toLocaleString("pt-BR");
      }
    } catch (err) {
      estado.erro = err.message || "Erro ao carregar dados.";
    } finally {
      estado.carregando = false;
      renderizarTudo();
    }
  }

  function popularDatalistUmfs(umfs) {
    const datalist = document.getElementById("listaUmfs");
    if (!datalist) return;
    datalist.innerHTML = "";
    umfs.forEach((u) => {
      const opt = document.createElement("option");
      opt.value = u;
      datalist.appendChild(opt);
    });
  }

  function atualizarResumo() {
    const total = estado.itens.length;
    const ok = estado.itens.filter((i) => i.status === "OK").length;
    const baixo = estado.itens.filter((i) => i.status === "BAIXO").length;
    const zerado = estado.itens.filter((i) => i.status === "ZERADO").length;

    const elTotal = document.getElementById("kpiTotal");
    const elOk = document.getElementById("kpiOk");
    const elBaixo = document.getElementById("kpiBaixo");
    const elZerado = document.getElementById("kpiZerado");

    if (elTotal) elTotal.textContent = total;
    if (elOk) elOk.textContent = ok;
    if (elBaixo) elBaixo.textContent = baixo;
    if (elZerado) elZerado.textContent = zerado;

    document.querySelectorAll(".kpi-card").forEach((card) => {
      const alvo = card.dataset.filtroRapido;
      card.classList.toggle("ativo", estado.status === alvo);
    });
  }

  function obterItensFiltrados() {
    return estado.itens.filter((item) => {
      const bateBusca = !estado.busca || item.nome.toUpperCase().includes(estado.busca);
      const bateCat = estado.categoria === "TODOS" || item.categoria === estado.categoria;
      const bateStatus = estado.status === "TODOS" || item.status === estado.status;
      return bateBusca && bateCat && bateStatus;
    });
  }

  function atualizarContador(filtradosCount) {
    const total = estado.itens.length;
    const contadorEl = document.getElementById("contadorResultados");
    const btnLimpar = document.getElementById("btnLimparFiltros");

    if (contadorEl) {
      contadorEl.textContent = `Exibindo ${filtradosCount} de ${total} ${total === 1 ? "item" : "itens"}`;
    }

    const temFiltroAtivo = Boolean(estado.busca) || estado.categoria !== "TODOS" || estado.status !== "TODOS";
    if (btnLimpar) {
      btnLimpar.classList.toggle("oculto", !temFiltroAtivo);
    }
  }

  function abrirModalMidia(item) {
    const modal = document.getElementById("modalMidia");
    const titulo = document.getElementById("modalTitulo");
    const conteudo = document.getElementById("modalConteudo");
    if (!modal || !titulo || !conteudo) return;

    titulo.textContent = `${item.nome} — Qtd: ${item.quantidade}`;
    conteudo.innerHTML = "";

    const midiaMap = cfg.MIDIA_POR_ITEM || {};
    const midia = midiaMap[item.nome] || midiaMap[item.nome.toUpperCase()] || {};

    if (midia.imagem) {
      const img = document.createElement("img");
      img.src = midia.imagem;
      img.alt = item.nome;
      conteudo.appendChild(img);
    } else {
      const p = document.createElement("p");
      p.textContent = "Nenhuma foto cadastrada para este item ainda.";
      conteudo.appendChild(p);
    }

    if (midia.link) {
      const a = document.createElement("a");
      a.href = midia.link;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "Abrir referência externa";
      a.className = "btn-secundario";
      conteudo.appendChild(a);
    }

    modal.classList.remove("oculto");
    modal.setAttribute("aria-hidden", "false");
  }

  function renderizarGrade() {
    const grade = document.getElementById("gradeItens");
    if (!grade) return;

    if (estado.carregando && !estado.itens.length) {
      grade.innerHTML = `<div class="estado-vazio"><strong>Carregando estoque...</strong>Buscando dados da planilha.</div>`;
      atualizarContador(0);
      return;
    }

    if (estado.erro && !estado.itens.length) {
      grade.innerHTML = `<div class="estado-vazio"><strong>Não foi possível carregar o estoque</strong>${estado.erro}</div>`;
      atualizarContador(0);
      return;
    }

    const filtrados = obterItensFiltrados();
    atualizarContador(filtrados.length);

    if (!filtrados.length) {
      grade.innerHTML = `<div class="estado-vazio"><strong>Nenhum item encontrado</strong>Tente ajustar a busca ou limpar os filtros selecionados.</div>`;
      return;
    }

    grade.innerHTML = "";
    filtrados.forEach((item) => {
      const st = formatarStatus(item.status);
      const card = document.createElement("article");
      card.className = `card-item ${st.cardClasse}`;

      card.innerHTML = `
        <div class="card-topo">
          <span class="badge-cat">${item.categoria}</span>
          <span class="badge-status ${st.classe}">${st.texto}</span>
        </div>
        <h3 class="card-titulo">${item.nome}</h3>
        <div class="card-qtd-box">
          <span class="card-qtd-rotulo">Quantidade</span>
          <strong class="card-qtd-numero">${item.quantidade}</strong>
        </div>
        <div class="card-acoes">
          <button type="button" class="btn-foto-card">Ver Foto</button>
        </div>
      `;

      card.querySelector(".btn-foto-card").addEventListener("click", () => abrirModalMidia(item));
      grade.appendChild(card);
    });
  }

  function renderizarTudo() {
    atualizarResumo();
    renderizarGrade();
  }

  function sincronizarBotoesStatus() {
    document.querySelectorAll("#filtrosStatus .filtro-btn").forEach((btn) => {
      btn.classList.toggle("ativo", btn.dataset.status === estado.status);
    });
  }

  document.getElementById("campoBusca")?.addEventListener("input", (e) => {
    estado.busca = e.target.value.trim().toUpperCase();
    renderizarGrade();
  });

  document.querySelectorAll("#filtrosCategoria .filtro-cat-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#filtrosCategoria .filtro-cat-btn").forEach((b) => b.classList.remove("ativo"));
      btn.classList.add("ativo");
      estado.categoria = btn.dataset.categoria;
      renderizarGrade();
    });
  });

  document.querySelectorAll("#filtrosStatus .filtro-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      estado.status = btn.dataset.status;
      sincronizarBotoesStatus();
      renderizarTudo();
    });
  });

  document.querySelectorAll(".kpi-card").forEach((card) => {
    card.addEventListener("click", () => {
      estado.status = card.dataset.filtroRapido || "TODOS";
      sincronizarBotoesStatus();
      renderizarTudo();
    });
  });

  document.getElementById("btnLimparFiltros")?.addEventListener("click", () => {
    estado.busca = "";
    estado.categoria = "TODOS";
    estado.status = "TODOS";

    const campoBusca = document.getElementById("campoBusca");
    if (campoBusca) campoBusca.value = "";

    document.querySelectorAll("#filtrosCategoria .filtro-cat-btn").forEach((b) => {
      b.classList.toggle("ativo", b.dataset.categoria === "TODOS");
    });
    sincronizarBotoesStatus();
    renderizarTudo();
  });

  document.getElementById("btnAtualizar")?.addEventListener("click", carregarDados);

  const modalMidia = document.getElementById("modalMidia");
  document.getElementById("fecharModal")?.addEventListener("click", () => {
    modalMidia?.classList.add("oculto");
    modalMidia?.setAttribute("aria-hidden", "true");
  });

  modalMidia?.addEventListener("click", (e) => {
    if (e.target === modalMidia) {
      modalMidia.classList.add("oculto");
      modalMidia.setAttribute("aria-hidden", "true");
    }
  });

  carregarDados();
  if (cfg.INTERVALO_ATUALIZACAO_MS && cfg.INTERVALO_ATUALIZACAO_MS > 0) {
    setInterval(carregarDados, cfg.INTERVALO_ATUALIZACAO_MS);
  }
})();
