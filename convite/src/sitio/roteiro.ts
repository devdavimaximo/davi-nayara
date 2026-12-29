/**
 * O andamento da viagem pelo sítio, em telas de rolagem. Não importa o Three:
 * a página também lê este arquivo.
 */
/** quantas telas a viagem dura */
export const VIAGEM = 14.7;

type Trecho = [de: number, ate: number];
/** quando se lê o nome do lugar, o versículo da ponte e cada momento do dia, na ordem de \`programacao\` */
export const LUGAR: Trecho = [0, 1.21];
export const VERSO: Trecho = [3.88, 4.9];
export const LEGENDAS: Trecho[] = [[1.54, 2.75], [5.11, 6.33], [8.75, 9.85], [11.95, 13.15]];

/** os pontos fotografados para quem não tem a cena ao vivo (npm run sitio) */
export const FOTOS = [0.22, 2.09, 4.29, 5.78, 7.75, 8.15, 9.35, 11.1, 12.5, 14.25];
