/**
 * Enxuga as fontes para o que o convite usa: alfabeto do português e os eixos
 * de peso e tamanho óptico. São servidas junto com o convite, sem depender do
 * Google Fonts: abre rápido até no 4G do sítio.
 *
 * playfair-titulo*.woff2 é o corte fino, desenhado para tamanhos grandes (tamanho
 * óptico 90): nomes e títulos.
 *
 *   npm run fontes
 */
import subsetFont from 'subset-font';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const faixa = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i)).join('');
const TEXTO = faixa(0x20, 0x7e) + faixa(0xa0, 0xff) + '–—‘’“”…•→';
const OUT = 'src/assets/fontes';
mkdirSync(OUT, { recursive: true });

const PF = 'playfair/files/playfair-latin-opsz-';
const peso = { min: 300, max: 500 };
const fontes = [
  [`${PF}normal.woff2`, 'playfair.woff2', { wght: peso }],
  [`${PF}italic.woff2`, 'playfair-italico.woff2', { wght: peso }],
  [`${PF}normal.woff2`, 'playfair-titulo.woff2', { wght: 300, opsz: 90 }],
  [`${PF}italic.woff2`, 'playfair-titulo-italico.woff2', { wght: 300, opsz: 90 }],
  ['montserrat/files/montserrat-latin-wght-normal.woff2', 'montserrat.woff2', { wght: { min: 400, max: 600 } }],
];
for (const [origem, destino, variationAxes] of fontes) {
  const buf = await subsetFont(readFileSync(`node_modules/@fontsource-variable/${origem}`), TEXTO, { targetFormat: 'woff2', variationAxes });
  writeFileSync(`${OUT}/${destino}`, buf);
  console.log(destino, (buf.length / 1024).toFixed(0) + ' KB');
}
