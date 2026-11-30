const cfg = window.ESTOQUE_CONFIG || {};

const estado = window.estado = {
  itens: [],
  busca: "",
  status: "TODOS"
};

// Dados de exemplo caso o link da planilha ainda não tenha sido colado no config.js
const DADOS_EXEMPLO = [
  { item: "COLETE M", qtd: 20, ultimaSaida: "-", ultimaEntrada: "26/11/2026", status: "OK" },
  { item: "SOCIAL M P", qtd: 4, ultimaSaida: "-", ultimaEntrada: "26/11/2026", status: "ESTOQUE BAIXO" },
  { item: "SOCIAL F P", qtd: 0, ultimaSaida: "-", ultimaEntrada: "26/11/2026", status: "ZERADO / CRÍTICO" }
];

function montarLinkWhatsApp(mensagem) {
  const numero = (cfg.WHATSAPP_NUMERO || "").replace(/\D/g, "");
  const texto = encodeURIComponent(mensagem || "Olá!");
  return numero ? `https://wa.me/${numero}?text=${texto}` : "#";
}

function renderizarCabecalho() {
  const btnZapGeral = document.getElementById("btnWhatsappGeral");
  btnZapGeral.href = montarLinkWhatsApp(cfg.WHATSAPP_MENSAGEM_PADRAO);

  const containerLinks = document.getElementById("linksUteis");
  containerLinks.innerHTML = "";
  (cfg.LINKS_UTEIS || []).forEach((itemLink) => {
    const a = document.createElement("a");
    a.className = "link-util";
    a.href = itemLink.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = itemLink.label;
    containerLinks.appendChild(a);
  });
}

function normalizarStatus(statusTexto, qtd) {
  const s = (statusTexto || "").toUpperCase();
  if (s.includes("ZERADO") || s.includes("CRÍTICO") || s.includes("CRITICO") || qtd <= 0) {
    return "ZERADO";
  }
  const limite = Number(cfg.LIMITE_ESTOQUE_BAIXO ?? 5);
  if (s.includes("BAIXO") || qtd <= limite) {
    return "BAIXO";
  }
  return "OK";
}

function parseCSV(textoCSV) {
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

  const cabecalhos = separarLinha(linhas[0]).map((c) => c.toUpperCase());
  const idxItem = cabecalhos.indexOf("ITEM");
  const idxQtd = cabecalhos.indexOf("QTD");
  const idxUltSaida = cabecalhos.findIndex((c) => c.includes("ULTIMA SAIDA"));
  const idxUltEntrada = cabecalhos.findIndex((c) => c.includes("ULTIMA ENTRADA"));
  const idxStatus = cabecalhos.indexOf("STATUS");

  return linhas
    .slice(1)
    .map(separarLinha)
    .filter((col) => col[idxItem])
    .map((col) => {
      const qtdNum = Number(String(col[idxQtd] || "0").replace(",", "."));
      const statusBruto = idxStatus >= 0 ? col[idxStatus] : "";
      return {
        item: col[idxItem],
        qtd: Number.isNaN(qtdNum) ? 0 : qtdNum,
        ultimaSaida: idxUltSaida >= 0 && col[idxUltSaida] ? col[idxUltSaida] : "-",
        ultimaEntrada: idxUltEntrada >= 0 && col[idxUltEntrada] ? col[idxUltEntrada] : "-",
        statusRaw: statusBruto || normalizarStatus("", qtdNum),
        statusCategoria: normalizarStatus(statusBruto, qtdNum)
      };
    });
}

async function carregarEstoque() {
  if (!cfg.SHEET_CSV_URL) {
    estado.itens = DADOS_EXEMPLO.map((d) => ({
      ...d,
      statusRaw: d.status,
      statusCategoria: normalizarStatus(d.status, d.qtd)
    }));
    renderizarTudo();
    return;
  }

  try {
    const urlSemCache = `${cfg.SHEET_CSV_URL}${cfg.SHEET_CSV_URL.includes("?") ? "&" : "?"}_t=${Date.now()}`;
    const resp = await fetch(urlSemCache);
    const csv = await resp.text();
    estado.itens = parseCSV(csv);
    renderizarTudo();
  } catch (erro) {
    console.error("Erro ao carregar planilha:", erro);
  }
}

function renderizarResumo() {
  const totalItens = estado.itens.length;
  const totalUnidades = estado.itens.reduce((acc, i) => acc + i.qtd, 0);
  const baixos = estado.itens.filter((i) => i.statusCategoria === "BAIXO").length;
  const zerados = estado.itens.filter((i) => i.statusCategoria === "ZERADO").length;

  document.getElementById("resumoCards").innerHTML = `
    <div class="resumo-card">
      <div class="resumo-label">Itens Cadastrados</div>
      <div class="resumo-valor">${totalItens}</div>
    </div>
    <div class="resumo-card">
      <div class="resumo-label">Unidades em Estoque</div>
      <div class="resumo-valor">${totalUnidades}</div>
    </div>
    <div class="resumo-card">
      <div class="resumo-label">Estoque Baixo</div>
      <div class="resumo-valor">${baixos}</div>
    </div>
    <div class="resumo-card">
      <div class="resumo-label">Zerados / Críticos</div>
      <div class="resumo-valor">${zerados}</div>
    </div>
  `;
}

function abrirModal(titulo, htmlInterno) {
  document.getElementById("modalTitulo").textContent = titulo;
  document.getElementById("modalConteudo").innerHTML = htmlInterno;
  document.getElementById("modalMidia").classList.remove("oculto");
}

function renderizarItens() {
  const grade = document.getElementById("gradeItens");
  const filtrados = estado.itens.filter((item) => {
    const bateBusca = item.item.toLowerCase().includes(estado.busca.toLowerCase());
    const bateStatus = estado.status === "TODOS" || item.statusCategoria === estado.status;
    return bateBusca && bateStatus;
  });

  if (!filtrados.length) {
    grade.innerHTML = `<p>Nenhum item encontrado com esses filtros.</p>`;
    return;
  }

  grade.innerHTML = "";
  const mapaMidia = cfg.MIDIA_POR_ITEM || {};

  filtrados.forEach((item) => {
    const midia = mapaMidia[item.item.toUpperCase()] || mapaMidia[item.item] || {};
    const classeBadge =
      item.statusCategoria === "ZERADO"
        ? "zerado"
        : item.statusCategoria === "BAIXO"
        ? "baixo"
        : "ok";

    const msgItem = `Olá! Preciso abrir um chamado sobre o item: ${item.item} (Saldo atual: ${item.qtd}).`;
    const linkZapItem = montarLinkWhatsApp(msgItem);

    const card = document.createElement("article");
    card.className = "card-item";
    card.innerHTML = `
      <div>
        <div class="card-topo">
          <h3 class="item-nome">${item.item}</h3>
          <span class="badge ${classeBadge}">${item.statusRaw}</span>
        </div>
        <div class="qtd-destaque">${item.qtd}</div>
        <div class="qtd-legenda">unidades disponíveis</div>
      </div>

      <div class="datas-info">
        <div>Última entrada: <strong>${item.ultimaEntrada}</strong></div>
        <div>Última saída: <strong>${item.ultimaSaida}</strong></div>
      </div>

      <div class="card-acoes">
        ${midia.imagem ? `<button class="btn-mini btn-foto" type="button">Foto</button>` : ""}
        ${midia.video ? `<button class="btn-mini btn-video" type="button">Vídeo</button>` : ""}
        ${midia.link ? `<a class="btn-mini" href="${midia.link}" target="_blank" rel="noopener">Link</a>` : ""}
        <a class="btn-mini zap" href="${linkZapItem}" target="_blank" rel="noopener">Chamado</a>
      </div>
    `;

    if (midia.imagem) {
      card.querySelector(".btn-foto").addEventListener("click", () => {
        abrirModal(item.item, `<img src="${midia.imagem}" alt="${item.item}" />`);
      });
    }

    if (midia.video) {
      card.querySelector(".btn-video").addEventListener("click", () => {
        abrirModal(
          `${item.item} — Vídeo`,
          `<video src="${midia.video}" controls autoplay playsinline></video>`
        );
      });
    }

    grade.appendChild(card);
  });
}

function renderizarTudo() {
  renderizarResumo();
  renderizarItens();
}

function configurarEventos() {
  document.getElementById("campoBusca").addEventListener("input", (e) => {
    estado.busca = e.target.value;
    renderizarItens();
  });

  document.querySelectorAll(".filtro-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filtro-btn").forEach((b) => b.classList.remove("ativo"));
      btn.classList.add("ativo");
      estado.status = btn.dataset.status;
      renderizarItens();
    });
  });

  document.getElementById("btnAtualizar").addEventListener("click", carregarEstoque);

  document.getElementById("fecharModal").addEventListener("click", () => {
    document.getElementById("modalMidia").classList.add("oculto");
    document.getElementById("modalConteudo").innerHTML = "";
  });
}

renderizarCabecalho();
configurarEventos();
carregarEstoque();
