import { wedding } from '../config/wedding';

/** 2027-10-29T16:00:00-03:00 → 20271029T190000Z */
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

const titulo = () => `Casamento ${wedding.noivos.casal}`;
const onde = () => (wedding.local.lugar ? `${wedding.local.lugar.nome}, ${wedding.local.lugar.endereco}, ${wedding.local.lugar.cidade}` : '');
const detalhes = () => `${wedding.dataExtenso}. O convite completo: ${location.origin}${location.pathname}`;

export function googleAgenda() {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: titulo(),
    dates: `${utc(wedding.inicio)}/${utc(wedding.fim)}`,
    details: detalhes(),
    location: onde(),
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

/** .ics para Apple Agenda / Outlook: o arquivo abre direto no app de agenda do celular */
export function baixarIcs() {
  const esc = (s: string) => s.replace(/[\\,;]/g, (m) => `\\${m}`);
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Davi & Nayara//Convite//PT',
    'BEGIN:VEVENT',
    `UID:casamento-${utc(wedding.inicio)}@davienayara`,
    `DTSTAMP:${utc(new Date().toISOString())}`,
    `DTSTART:${utc(wedding.inicio)}`,
    `DTEND:${utc(wedding.fim)}`,
    `SUMMARY:${esc(titulo())}`,
    `DESCRIPTION:${esc(detalhes())}`,
    `LOCATION:${esc(onde())}`,
    'BEGIN:VALARM',
    'TRIGGER:-P7D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(titulo())}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'casamento-davi-nayara.ics' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
