// Lunicons · https://lunicons.app/license · Só os SVG que usan Atallo e a demo.
// Cada entrada asocia o nome da interface co nome e as formas do SVG de Lunicons.
const icons = {
  route: ['route', '<path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/>'],
  compass: ['compass', '<circle cx="12" cy="12" r="9"/><path d="M15.82 9.51L13.92 13.54A.8.8 0 0 1 13.54 13.92L9.51 15.82A1 1 0 0 1 8.18 14.49L10.08 10.46A.8.8 0 0 1 10.46 10.08L14.49 8.18A1 1 0 0 1 15.82 9.51Z"/>'],
  briefcase: ['briefcase', '<path d="M9 6V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1"/><rect x="3" y="6" width="18" height="15" rx="4"/><path d="M3 10C5.3 11.5 7.6 12.5 10 13"/><path d="M21 10C18.7 11.5 16.4 12.5 14 13"/><rect x="10" y="11" width="4" height="4" rx="1.5"/>'],
  book: ['book-open', '<path d="M12 6C10.5 4.7 8.4 4 6 4H5A2 2 0 0 0 3 6V16A2 2 0 0 0 5 18H6C8.4 18 10.5 18.7 12 20"/><path d="M12 6C13.5 4.7 15.6 4 18 4H19A2 2 0 0 1 21 6V16A2 2 0 0 1 19 18H18C15.6 18 13.5 18.7 12 20"/><path d="M12 6V20"/>'],
  care: ['heart', '<path d="M12 5.67A4.5 4.5 0 1 0 5 11.33L10.62 18.29Q12 20 13.38 18.29L19 11.33A4.5 4.5 0 1 0 12 5.67Z"/>'],
  history: ['history', '<path d="M3.54 15.08A9 9 0 1 0 4.37 7.23"/><path d="M7.78 6.44L4.37 7.23L3.58 3.82"/><path d="M12 8V12L15 14"/>'],
  refresh: ['refresh', '<path d="M20.49 15A9 9 0 1 1 20.49 9"/><path d="M14 9H20V3"/>'],
  chevron: ['chevron-down', '<path d="M18 9L12 15L6 9"/>'],
  tick: ['check', '<path d="M4 12L9 17L20 6"/>'],
  user: ['user', '<circle cx="12" cy="7" r="4"/><path d="M4 21v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1"/>'],
  calendar: ['calendar', '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3V5"/><path d="M16 3V5"/><path d="M3 9H21"/><path d="M8 13h0"/><path d="M12 13h0"/><path d="M16 13h0"/><path d="M8 17h0"/><path d="M12 17h0"/>'],
  back: ['arrow-left', '<path d="M20 12H4"/><path d="M10 18L4 12L10 6"/>'],
  chat: ['message-text', '<path d="M7 4H17A4 4 0 0 1 21 8V13A4 4 0 0 1 17 17H9.7A2 2 0 0 0 8.45 17.44L4.16 20.87A.6.6 0 0 1 3.79 21H3.5A.5.5 0 0 1 3 20.5V8A4 4 0 0 1 7 4Z"/><path d="M8 9H16"/><path d="M8 13H13"/>'],
  up: ['arrow-up', '<path d="M12 20V4"/><path d="M6 10L12 4L18 10"/>'],
  plus: ['plus', '<path d="M12 5V19"/><path d="M5 12H19"/>'],
  radar: ['live-circle', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1"/><path d="M15.54 8.46A5 5 0 0 1 15.54 15.54"/><path d="M8.46 15.54A5 5 0 0 1 8.46 8.46"/>'],
  next: ['arrow-right', '<path d="M4 12H20"/><path d="M14 6L20 12L14 18"/>'],
  search: ['search', '<circle cx="11" cy="11" r="7"/><path d="M8.1 10.22A3 3 0 0 1 10.22 8.1"/><path d="M16 16L20 20"/>'],
  catalog: ['layout-grid', '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'],
  cli: ['terminal', '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9L10 12L7 15"/><path d="M12 15H16"/>'],
  house: ['home', '<path d="M4 17V11A2 2 0 0 1 4.8 9.4L10.2 5.35A3 3 0 0 1 13.8 5.35L19.2 9.4A2 2 0 0 1 20 11V17A3 3 0 0 1 17 20H7A3 3 0 0 1 4 17Z"/><path d="M12 13V16"/>'],
  family: ['users', '<circle cx="9" cy="7" r="4"/><path d="M3 21v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1"/><path d="M16 3A4 4 0 0 1 16 11"/><path d="M18 15a3 3 0 0 1 3 3v3"/>'],
  fish: ['fish', '<path d="M8 12C10 8.5 13 6 15.5 6C18.5 6 21 9 21 12C21 15 18.5 18 15.5 18C13 18 10 15.5 8 12L4 16.5V7.5Z"/><path d="M11.6 7.9C12.2 5.4 14 3.8 16.4 3.6C15.6 4.6 15.4 5.6 15.6 6"/><path d="M12.06 9.43A4 4 0 0 1 12.06 14.57"/><path d="M17 12h0"/>'],
  info: ['info', '<circle cx="12" cy="12" r="9"/><path d="M12 7h0"/><path d="M12 11V17"/>'],
  lock: ['lock', '<path d="M7 9V8a5 5 0 0 1 10 0V9"/><rect x="4" y="9" width="16" height="12" rx="4"/><circle cx="12" cy="14" r="1"/><path d="M12 14V17"/>'],
  close: ['x', '<path d="M6 6L18 18"/><path d="M18 6L6 18"/>'],
  copy: ['copy', '<path d="M4 12.24A3 3 0 0 1 3 10V6a3 3 0 0 1 3-3h4a3 3 0 0 1 2.24 1"/><rect x="8" y="8" width="12" height="12" rx="3"/>'],
  file: ['file-text', '<path d="M8 3H13.38A1.5 1.5 0 0 1 14.44 3.44L18.56 7.56A1.5 1.5 0 0 1 19 8.62V18A3 3 0 0 1 16 21H8A3 3 0 0 1 5 18V6A3 3 0 0 1 8 3Z"/><path d="M14 3V6a2 2 0 0 0 2 2H19"/><path d="M9 8H10"/><path d="M9 12H15"/><path d="M9 16H15"/>'],
  list: ['list', '<path d="M4 6h0"/><path d="M4 12h0"/><path d="M4 18h0"/><path d="M8 6H20"/><path d="M8 12H20"/><path d="M8 18H16"/>'],
  github: ['brand-github', '<path d="M11.66 2.1C17.02 2.1 21.36 6.44 21.36 11.8C21.36 16.08 18.58 19.72 14.7 20.99C14.2 21.09 14.03 20.78 14.03 20.53C14.03 20.22 14.04 19.18 14.04 17.87C14.04 16.97 13.73 16.37 13.39 16.08C15.54 15.85 17.82 15.02 17.82 11.29C17.82 10.24 17.44 9.37 16.82 8.69C16.92 8.45 17.24 7.46 16.72 6.12C16.72 6.12 15.91 5.86 14.07 7.12C13.29 6.91 12.46 6.8 11.64 6.79C10.82 6.8 9.99 6.91 9.22 7.12C7.36 5.86 6.55 6.12 6.55 6.12C6.03 7.46 6.35 8.45 6.47 8.69C5.84 9.37 5.46 10.24 5.46 11.29C5.46 15.01 7.74 15.85 9.89 16.09C9.61 16.33 9.36 16.76 9.27 17.39C8.71 17.63 7.31 18.06 6.44 16.58C6.44 16.58 5.93 15.64 4.96 15.58C4.96 15.58 4.02 15.57 4.89 16.17C4.89 16.17 5.53 16.47 5.97 17.59C5.97 17.59 6.54 19.48 9.24 18.89C9.25 19.7 9.26 20.31 9.26 20.54C9.26 20.79 9.07 21.1 8.59 21C4.74 19.73 1.96 16.09 1.96 11.8C1.96 6.44 6.3 2.1 11.66 2.1Z" fill="currentColor" stroke="none"/>'],
  chevronLeft: ['chevron-left', '<path d="M15 18L9 12L15 6"/>'],
  chevronRight: ['chevron-right', '<path d="M9 6L15 12L9 18"/>'],
  minus: ['minus', '<path d="M5 12H19"/>'],
  down: ['arrow-down', '<path d="M12 4V20"/><path d="M18 14L12 20L6 14"/>'],
  external: ['arrow-up-right', '<path d="M6 18L18 6"/><path d="M8 6H18V16"/>']
}

// Só se insire marcado estático do mapa, nunca texto da busca nin do catálogo.
export function iconSvg(name) {
  const [id, shapes] = icons[name]
  return `<svg xmlns="http://www.w3.org/2000/svg" data-lunicon="${id}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes}</svg>`
}

const templates = new Map()
export function icon(name, size = 18) {
  if (!templates.has(name)) {
    const template = document.createElement('template')
    template.innerHTML = iconSvg(name)
    templates.set(name, template.content.firstElementChild)
  }
  const svg = templates.get(name).cloneNode(true)
  svg.setAttribute('width', size)
  svg.setAttribute('height', size)
  return svg
}
