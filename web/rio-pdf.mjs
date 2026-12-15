// Ficha de apoyo propia de Atallo, sin validez administrativa.
// https://sede.xunta.gal/es/detalle-procedemento?codtram=MT806A
// Datos generados desde la plantilla saneada por preparar_rio.py, sin XFA ni acciones.
// Cada fila contiene clave, posición de /V, texto en /AP, tamaño, ancho y nombre.
const { hash, slots, meta, widths } = {"hash": "9e375a773f187bf20105083c138185dcd3a25a071ff683cdd222482e8322f7a1", "slots": [["tramite", 8641, 7935, 7899, 167, "Trámite"], ["duracion", 10597, 9888, 9852, 168, "Duración"], ["nif", 12546, 11844, 11808, 168, "DNI o NIE"], ["nombre", 14494, 13793, 13757, 167, "Nombre"], ["apellido1", 16455, 15741, 15705, 168, "Primer apellido"], ["apellido2", 18417, 17702, 17666, 168, "Segundo apellido"], ["telefono", 20372, 19664, 19628, 167, "Teléfono"], ["email", 22335, 21619, 21583, 346, "Correo electrónico"], ["tipoVia", 24291, 23581, 23545, 85, "Tipo de vía"], ["via", 26250, 25538, 25502, 250, "Nombre de la vía"], ["numero", 28201, 27496, 27460, 37, "N.º"], ["bloque", 30149, 29447, 29411, 37, "Bloque"], ["piso", 32093, 31395, 31359, 30, "Piso"], ["puerta", 34041, 33339, 33303, 34, "Puerta"], ["cp", 35994, 35287, 35251, 82, "Código postal"], ["municipio", 37949, 37241, 37205, 253, "Municipio"], ["provincia", 39904, 39196, 39160, 168, "Provincia"], ["localidad", 41858, 41151, 41115, 167, "Localidad"], ["parroquia", 43813, 43105, 43069, 168, "Parroquia"], ["lugar", 45760, 45060, 45024, 168, "Lugar"]], "meta": {"avisos": [7266]}, "widths": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 761, 556, 556, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 556, 611, 556, 556, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 556, 500, 667, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500]};
const ascii = new TextEncoder();
const hex = n => n.toString(16).padStart(2, '0');
const extraWin = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
function codificar(c) {
  const n = c.codePointAt(0);
  if ((n >= 32 && n <= 126) || (n >= 160 && n <= 255)) return n;
  const i = extraWin.indexOf(c);
  return n > 255 && i !== -1 ? 128 + i : -1;
}

function preparar(datos) {
  const errores = new Map(), textos = [];
  const tramite = typeof datos.renovacion === 'boolean' ? (datos.renovacion ? 'Renovación' : 'Primera licencia') : '';
  const origen = { ...datos, tramite };
  for (const [campo, v, ap, tam, ancho, titulo] of slots) {
    const valor = String(origen[campo] ?? '').trim().normalize('NFC');
    if (!valor) continue;
    if (valor.length > 255) {
      errores.set(campo, titulo + ' admite hasta 255 caracteres.');
      continue;
    }
    const codigos = Array.from(valor, codificar);
    if (codigos.includes(-1)) {
      errores.set(campo, 'Hay un carácter que el PDF no admite en «' + titulo + '».');
      continue;
    }
    const unidades = codigos.reduce((suma, c) => suma + widths[c], 0);
    const puntos = Math.min(11, Math.floor((ancho - 5) * 100000 / unidades) / 100);
    if (puntos < 6) {
      errores.set(campo, 'El texto no cabe en «' + titulo + '». Abrevia el dato para continuar.');
      continue;
    }
    const unicode = 'FEFF' + Array.from(valor, c => hex(c.charCodeAt(0)).padStart(4, '0')).join('');
    textos.push([v, unicode], [ap, codigos.map(hex).join('')], [tam, puntos.toFixed(2).slice(0, 4)]);
  }
  return { textos, errores: Array.from(errores, ([campo, mensaje]) => ({ campo, mensaje })) };
}

export function validarDatos(datos = {}) { return preparar(datos).errores; }

// Los espacios reservados en el PDF conservan los offsets de la tabla xref y las
// longitudes de los streams. Solo se insertan hexadecimales o cadenas constantes.
export async function rellenar(plantilla, datos = {}) {
  const { textos, errores } = preparar(datos);
  if (errores.length) throw new Error(errores.map(e => e.mensaje).join(' '));
  const copia = new Uint8Array(plantilla);
  if (!globalThis.crypto?.subtle) throw new Error('Abre Atallo mediante HTTPS o localhost para preparar el PDF.');
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', copia));
  if (Array.from(digest, hex).join('') !== hash) throw new Error('La plantilla MT806A no coincide con esta versión de Atallo.');
  const escribir = (offset, texto) => copia.set(ascii.encode(texto), offset);
  for (const [offset, texto] of textos) escribir(offset, texto);
  if (datos.demo === true) {
    for (const offset of meta.avisos) {
      escribir(offset, 'BT /DemoFont 10 Tf 0.63 0.10 0.05 rg 383 799 Td (SIMULACI\\323N  \\267  DATOS FICTICIOS) Tj ET');
    }
  }
  return copia;
}
