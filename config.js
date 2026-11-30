window.ESTOQUE_CONFIG = {
  // 1. Link CSV publicado da aba ESTOQUE (o mesmo que você já está usando)
  SHEET_CSV_URL: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTy8HjRxBDPh7Z-83N7ZqoX-4sh2iohgacCKYv_XfhUD1rfx2Nt93ZHQjIqY8jIMfWXH7GWQ_aHxnh4/pub?gid=0&single=true&output=csv",

  // 2. Link CSV publicado da aba UMF (onde a coluna G tem as UMFs)
  UMF_CSV_URL: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTy8HjRxBDPh7Z-83N7ZqoX-4sh2iohgacCKYv_XfhUD1rfx2Nt93ZHQjIqY8jIMfWXH7GWQ_aHxnh4/pub?gid=833030700&single=true&output=csv",

  // 3. URL do Apps Script (/exec) que você acabou de implantar na Etapa 1
  CHAMADOS_API_URL: "https://script.google.com/macros/s/AKfycbyKsp6u5pGK2T_YiBowuuLZPigkRiJKU2yKa3GKQ-8sz7QcrQ7lesxmT-MbJluX40CO3g/exec",

  // 4. WhatsApp corporativo (para chamados diretos dos cards)
  WHATSAPP_NUMERO: "5591999999999",
  WHATSAPP_MENSAGEM_PADRAO: "Olá! Gostaria de falar sobre o estoque.",

  // 5. Link de convite do seu grupo CHAMADOS no WhatsApp (ex: https://chat.whatsapp.com/...)
  WHATSAPP_GRUPO_CHAMADOS_URL: "https://chat.whatsapp.com/D4SPuBeKLsAI75zZtQvQ9D",

  // Limite padrão para alerta de estoque baixo
  LIMITE_ESTOQUE_BAIXO: 5,

  // Palavras-chave para separar automaticamente os itens do estoque entre EPI e UNIFORME
  // (Se um item não bater com nenhuma palavra, ele aparece em ambas as listas para não faltar nada)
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
