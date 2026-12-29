/**
 * Todo o texto do convite mora aqui. As fotos moram em fotos/ (veja o README).
 *
 * ✎ = ainda a confirmar por vocês.
 */
export type Momento = { hora: string; titulo: string; texto: string };

export type Lugar = {
  nome: string;
  endereco: string;
  cidade: string;
  /** link do Google Maps */
  mapa: string;
  /** link do Waze, opcional */
  waze?: string;
};

/** uma etapa do jantar: `foto` é o nome da imagem em src/assets/jantar/ */
export type Prato = { foto: 'entradas' | 'buffet' | 'sobremesa' | 'fondue'; titulo: string; texto: string; itens: string[] };

export const wedding = {
  /** `casal` é a forma padrão de escrever os dois juntos: sempre com & */
  noivos: { ele: 'Davi', ela: 'Nayara', casal: 'Davi & Nayara' },

  /** início da cerimônia, com fuso de Brasília */
  inicio: '2027-10-29T18:00:00-03:00',
  /** fim da festa, só para o lembrete na agenda. ✎ */
  fim: '2027-10-30T01:00:00-03:00',
  data: '29 de outubro de 2027',
  dataCurta: '29.10.2027',
  dataExtenso: 'Sexta-feira, 29 de outubro de 2027',

  /** ✎ uma música em public/ (ex.: './nossa-musica.mp3'). Com null, o convite é silencioso. */
  trilha: null as string | null,

  abertura: {
    para: 'Para',
    /** quando o link não traz ?para=Nome */
    destinatarioPadrao: 'você',
    toque: 'Toque no selo para abrir',
    clique: 'Clique no selo para abrir',
  },

  convite: {
    antes: 'Com a bênção de Deus e de nossas famílias, temos a alegria de convidar',
    depois: 'para a celebração do nosso casamento,',
    data: 'na sexta-feira, 29/10/2027',
    /** entra no texto quando programacao.provisorio for false */
    hora: 'às seis horas da tarde',
  },

  /** antes da noite do pedido */
  amor: { versiculo: 'As muitas águas não poderiam apagar este amor, nem\u00a0os\u00a0rios afogá-lo.', referencia: 'Cantares 8.7' },

  /** da noite do pedido ao calendário: a segunda frase muda no dia e depois dele */
  sim: { primeiro: 'O primeiro sim já foi dito.', proximo: 'O próximo tem data.', hoje: 'O próximo é hoje.', depois: 'O segundo foi diante de vocês.' },

  /** na travessia da ponte */
  manifesto: 'Duas vidas, um propósito e a mesma direção: construir juntos tudo o que Deus preparou para nós.',

  quando: {
    guardar: 'Salvar na agenda',
    hoje: 'É hoje.',
    depois: 'Casados.',
  },

  programacao: {
    titulo: 'Para o dia',
    /** true mostra o aviso embaixo dos horários e tira a hora do texto do convite */
    provisorio: false,
    aviso: 'Horários a confirmar',
    momentos: [
      { hora: '17h', titulo: 'Recepção', texto: 'Chegue com calma, a casa é sua.' },
      { hora: '18h', titulo: 'Cerimônia', texto: 'Diante de Deus e de vocês, o nosso sim.' },
      { hora: '20h', titulo: 'Buffet', texto: 'À mesa, com quem amamos.' },
      { hora: '22h', titulo: 'Festa', texto: 'No salão, com a pista acesa até tarde.' },
    ] satisfies Momento[],
  },

  local: {
    lugar: {
      nome: 'Sítio da Benção',
      endereco: 'Estrada do Triunfo, 1125, Morungava',
      cidade: 'Gravataí, Rio Grande do Sul',
      mapa: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Sítio da Benção, Estrada do Triunfo 1125, Morungava, Gravataí - RS'),
      waze: 'https://waze.com/ul?navigate=yes&q=' + encodeURIComponent('Estrada do Triunfo 1125, Gravataí RS'),
    } satisfies Lugar as Lugar,
    comoChegar: 'Como chegar',
    /** ✎ ex.: 'Esporte fino'; null esconde */
    traje: null as string | null,
    /** ✎ ex.: { texto: 'Sua presença é o que importa. Se quiser nos presentear...', link: 'https://...' }; null esconde */
    presentes: null as { texto: string; link: string } | null,
  },

  /** ✎ o cardápio é um exemplo até o buffet ser escolhido */
  jantar: {
    titulo: 'O jantar',
    /** true mostra o aviso de que o cardápio ainda pode mudar */
    provisorio: true,
    aviso: 'Cardápio ilustrativo, ainda em definição',
    pratos: [
      {
        foto: 'entradas',
        titulo: 'Entradas',
        texto: 'Para abrir o apetite e a conversa.',
        itens: ['Canapés de salmão com creme de ervas', 'Bruschettas de tomate e muçarela de búfala', 'Folhados de brie com damasco'],
      },
      {
        foto: 'buffet',
        titulo: 'Buffet livre',
        texto: 'Cada um se serve do que quiser, quantas vezes quiser.',
        itens: ['Filé mignon ao molho de vinho', 'Costela assada lentamente', 'Risoto de camarão', 'Arroz, batatas gratinadas e legumes', 'Saladas da estação'],
      },
      {
        foto: 'sobremesa',
        titulo: 'Sobremesa',
        texto: 'Servida na hora, ainda quente por dentro.',
        itens: ['Petit gâteau de chocolate', 'Sorvete de creme', 'Frutas vermelhas'],
      },
      {
        foto: 'fondue',
        titulo: 'Na festa',
        texto: 'Um carrinho de fondue da Cacau Show no salão, com alguém para servir vocês durante duas horas.',
        itens: ['Chocolate ao leite', 'Morango', 'Banana', 'Uva'],
      },
    ] satisfies Prato[] as Prato[],
    /** ✎ valor por pessoa, em centavos: 12990 = R$ 129,90 */
    valor: 12990,
    porPessoa: 'por pessoa',
    /** ✎ quanto do valor a criança paga: 0.5 = meia, 0 = nada, 1 = igual ao adulto (esconde a opção) */
    crianca: 0.5,
    criancaTexto: 'Criança paga meia',
    explica: 'É o valor do seu jantar. Cada convidado cuida do próprio lugar à mesa e, assim, nos ajuda a fazer este dia acontecer.',
    inclusos: ['Entradas', 'Buffet livre', 'Sobremesa', 'Bebidas'],
    naFesta: 'E, na festa, fondue da Cacau Show.',
    reservar: 'Reservar meu lugar',
  },

  presenca: {
    titulo: 'Seu lugar à mesa',
    /**
     * WhatsApp que recebe os comprovantes, com DDI e DDD, só números
     * (ex.: '5511999998888'). Enquanto ele ou a chave Pix forem null, a ficha só
     * aparece em casa (no computador e no celular do mesmo Wi-Fi), marcada como
     * simulação, e os convidados veem o texto de "em breve".
     */
    whatsapp: '5551995204679' as string | null,
    pix: {
      /** chave Pix: e-mail, CPF só com números, telefone sempre com +55 (sem ele o banco lê como CPF) ou chave aleatória */
      chave: '+5551995204679' as string | null,
      /** nome e cidade de quem recebe */
      nome: 'Davi Maximo Quoos',
      cidade: 'Gravatai',
    },
    /** último dia para confirmar */
    prazo: '2027-10-05',
    /** quantas pessoas cabem numa confirmação */
    maximo: 10,
    texto: 'Conte quem vem com você e cada um ganha um lugar posto.',
    regra: 'A presença só fica confirmada quando o Pix é recebido e o comprovante chega até nós.',
    emBreve: 'A confirmação abre em breve, aqui mesmo. Por enquanto, reserve a data.',
    encerrada: 'As confirmações se encerraram em',
    depois: 'Obrigado por ter vivido este dia com a gente.',
  },

  encerramento: {
    versiculo: 'O cordão de três dobras não se quebra tão depressa.',
    referencia: 'Eclesiastes 4.12',
    texto: 'Que cada detalhe deste dia reflita o amor que nos une, a fé que nos guia e o futuro lindo que estamos construindo.',
    assinatura: 'Com amor,',
    guardar: 'Guardar meu convite',
    fechar: 'Fechar o convite',
  },
};

/** convite pessoal: ?para=Maria%20e%20João */
export function convidado(): string | null {
  const raw = new URLSearchParams(window.location.search).get('para');
  return raw?.replace(/\s+/g, ' ').trim().slice(0, 60) || null;
}
export const destinatario = () => convidado() ?? wedding.abertura.destinatarioPadrao;

/** o que a criança paga, em centavos */
export const valorCrianca = () => Math.round(wedding.jantar.valor * wedding.jantar.crianca);

/** 12990 → R$ 129,90 */
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const emReais = (centavos: number) => reais.format(centavos / 100);

/** "15h30" → 15.5; "17h" → 17 */
export const horaDecimal = (h: string) => {
  const [a, b] = h.split('h').map(Number);
  return a + (b || 0) / 60;
};
