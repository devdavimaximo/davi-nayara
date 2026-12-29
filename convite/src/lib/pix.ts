/**
 * O Pix "copia e cola" com o valor já dentro, no padrão do Banco Central (BR Code).
 * Não passa por ninguém: é um texto que o aplicativo do banco sabe ler, sem taxa.
 */
const campo = (id: string, v: string) => id + String(v.length).padStart(2, '0') + v;

/** o padrão só garante letras sem acento */
const limpo = (s: string, n: number) =>
  s
    .normalize('NFD')
    .replace(/[^\x20-\x7e]/g, '')
    .trim()
    .slice(0, n);

/** a conta que prova que o código não foi digitado errado (CRC16-CCITT) */
export function crc16(s: string) {
  let c = 0xffff;
  for (const l of s) {
    c ^= l.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
}

type Recebedor = { chave: string; nome: string; cidade: string };

export function pixCopiaECola({ chave, nome, cidade }: Recebedor, centavos: number) {
  const corpo =
    campo('00', '01') +
    campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', chave.trim())) +
    campo('52', '0000') +
    campo('53', '986') +
    campo('54', (centavos / 100).toFixed(2)) +
    campo('58', 'BR') +
    campo('59', limpo(nome, 25)) +
    campo('60', limpo(cidade, 15)) +
    campo('62', campo('05', '***')) +
    '6304';
  return corpo + crc16(corpo);
}

/** fora de uma página segura (o endereço do Wi-Fi de casa) o navegador só aceita o jeito antigo */
export async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const t = Object.assign(document.createElement('textarea'), { value: texto, readOnly: true });
    t.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.append(t);
    t.select();
    const foi = document.execCommand('copy');
    t.remove();
    return foi;
  }
}
