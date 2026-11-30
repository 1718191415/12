window.ESTOQUE_CONFIG = {
  // 1. Link CSV publicado da aba ESTOQUE
  SHEET_CSV_URL: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTy8HjRxBDPh7Z-83N7ZoQx-4sh2iohgacCKYv_XfhUD1rfx2Nt93ZHQjIqY8JIMfwXH7GWQ_aHxnh4/pub?gid=0&single=true&output=csv",

  // 2. Link CSV publicado da aba UMF (onde a coluna G tem as UMFs)
  UMF_CSV_URL: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTy8HjRxBDPh7Z-83N7ZoQx-4sh2iohgacCKYv_XfhUD1rfx2Nt93ZHQjIqY8JIMfwXH7GWQ_aHxnh4/pub?gid=833030700&single=true&output=csv",

  // 3. URL do Apps Script (/exec)
  CHAMADOS_API_URL: "https://script.google.com/macros/s/AKfycbyKsp6u5pGK2T_YiBowuuLZPigkRiJKU2yKa3GKQ-8sz7QcrQ7lesxmT-MbJluX40C03g/exec",

  // 4. WhatsApp corporativo
  WHATSAPP_NUMERO: "5591999999999",
  WHATSAPP_MENSAGEM_PADRAO: "Olá! Gostaria de falar sobre o estoque.",

  // 5. Link de convite do grupo CHAMADOS no WhatsApp
  WHATSAPP_GRUPO_CHAMADOS_URL: "https://chat.whatsapp.com/D4SPuBeKLsAI75zZtQvQ9D",

  // Aviso rápido exibido na tela inicial para os usuários
  AVISO_OPERACAO: "Confira o saldo e a numeração/tamanho antes de abrir o chamado. Guarde o número do protocolo para acompanhar o andamento.",

  // Limite para estoque baixo e referência de barra cheia nos cards
  LIMITE_ESTOQUE_BAIXO: 5,
  META_ESTOQUE_NORMAL: 25,

  // Palavras-chave para separar os itens do estoque entre EPI e UNIFORME
  PALAVRAS_UNIFORME: ["CAMISA", "CALCA", "CALÇA", "SOCIAL", "UNI ", "UNIFORME", "JALEC", "FARD"],
  PALAVRAS_EPI: ["COLETE", "BOTA", "PERNEIRA", "LUVA", "OCULOS", "ÓCULOS", "CAPACETE", "PROTETOR", "MASCARA", "MÁSCARA", "KIT REPARO", "ANTENA"],

  // Mídia opcional por item
  MIDIA_POR_ITEM: {
    "COLETE M": {
      imagem: "midia/colete-m.jpg",
      video: "",
      link: ""
    }
  }
};
