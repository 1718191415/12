window.ESTOQUE_CONFIG = {
  // Opção A: Cole aqui o link CSV publicado da aba ESTOQUE do Google Sheets
  // Exemplo: "https://docs.google.com/spreadsheets/d/e/SEU_ID/pub?gid=0&single=true&output=csv"
  SHEET_CSV_URL: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTy8HjRxBDPh7Z-83N7ZqoX-4sh2iohgacCKYv_XfhUD1rfx2Nt93ZHQjIqY8jIMfWXH7GWQ_aHxnh4/pub?gid=0&single=true&output=csv",

  // Dados do WhatsApp corporativo para abertura de chamado
  WHATSAPP_NUMERO: "5591999999999", // Apenas DDI + DDD + número
  WHATSAPP_MENSAGEM_PADRAO: "Olá! Gostaria de abrir um chamado referente ao estoque.",

  // Limite padrão para alerta de estoque baixo (se não vier da planilha)
  LIMITE_ESTOQUE_BAIXO: 5,

  // Links rápidos úteis no topo da página
  LINKS_UTEIS: [
    { label: "Abrir Planilha Base", url: "#" },
    { label: "Manual de Chamados", url: "#" }
  ],

  // Mídia opcional por nome exato do ITEM na planilha:
  // imagem: caminho/URL da foto | video: caminho/URL do vídeo (.mp4 ou link) | link: link extra do item
  MIDIA_POR_ITEM: {
    "COLETE M": {
      imagem: "midia/colete-m.jpg",
      video: "",
      link: ""
    }
  }
};
