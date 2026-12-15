// Ficha de apoio propia de Atallo, sen validez administrativa.
// https://sede.xunta.gal/gl/detalle-procedemento?codtram=MT806A
// Datos generados desde la plantilla saneada por preparar_rio.py, sin XFA ni acciones.
// Cada fila contiene clave, posición de /V, texto en /AP, tamaño, ancho y nombre.
const { hash, slots, meta, widths } = {"hash": "39b4bc3daf6c389e00d5f890c868c2ab4e331c91fd31d9684deabfc18b5d5b10", "slots": [["tramite", 8641, 7935, 7899, 167, "Trámite"], ["duracion", 10597, 9888, 9852, 168, "Duración"], ["nif", 12547, 11844, 11808, 168, "DNI ou NIE"], ["nombre", 14493, 13794, 13758, 167, "Nome"], ["apellido1", 16455, 15740, 15704, 168, "Primeiro apelido"], ["apellido2", 18416, 17702, 17666, 168, "Segundo apelido"], ["telefono", 20371, 19663, 19627, 167, "Teléfono"], ["email", 22334, 21618, 21582, 346, "Correo electrónico"], ["tipoVia", 24290, 23580, 23544, 85, "Tipo de vía"], ["via", 26244, 25537, 25501, 250, "Nome da vía"], ["numero", 28195, 27490, 27454, 37, "N.º"], ["bloque", 30143, 29441, 29405, 37, "Bloque"], ["piso", 32088, 31389, 31353, 30, "Andar"], ["puerta", 34035, 33334, 33298, 34, "Porta"], ["cp", 35988, 35281, 35245, 82, "Código postal"], ["municipio", 37942, 37235, 37199, 253, "Concello"], ["provincia", 39897, 39189, 39153, 168, "Provincia"], ["localidad", 41852, 41144, 41108, 167, "Localidade"], ["parroquia", 43807, 43099, 43063, 168, "Parroquia"], ["lugar", 45754, 45054, 45018, 168, "Lugar"]], "meta": {"avisos": [7266]}, "widths": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 761, 556, 556, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 556, 611, 556, 556, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 556, 500, 667, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500]};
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
  const tramite = typeof datos.renovacion === 'boolean' ? (datos.renovacion ? 'Renovación' : 'Primeira licenza') : '';
  const duracion = datos.duracion === '1 año' ? '1 ano' : datos.duracion === '2 años' ? '2 anos' : datos.duracion;
  const origen = { ...datos, tramite, duracion };
  for (const [campo, v, ap, tam, ancho, titulo] of slots) {
    const valor = String(origen[campo] ?? '').trim().normalize('NFC');
    if (!valor) continue;
    if (valor.length > 255) {
      errores.set(campo, titulo + ' admite ata 255 caracteres.');
      continue;
    }
    const codigos = Array.from(valor, codificar);
    if (codigos.includes(-1)) {
      errores.set(campo, 'Hai un carácter que o PDF non admite en «' + titulo + '».');
      continue;
    }
    const unidades = codigos.reduce((suma, c) => suma + widths[c], 0);
    const puntos = Math.min(11, Math.floor((ancho - 5) * 100000 / unidades) / 100);
    if (puntos < 6) {
      errores.set(campo, 'O texto non cabe en «' + titulo + '». Abrevia o dato para continuar.');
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
  if (!globalThis.crypto?.subtle) throw new Error('Abre Atallo mediante HTTPS ou localhost para preparar o PDF.');
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', copia));
  if (Array.from(digest, hex).join('') !== hash) throw new Error('O modelo MT806A non coincide con esta versión de Atallo.');
  const escribir = (offset, texto) => copia.set(ascii.encode(texto), offset);
  for (const [offset, texto] of textos) escribir(offset, texto);
  if (datos.demo === true) {
    for (const offset of meta.avisos) {
      escribir(offset, 'BT /DemoFont 10 Tf 0.63 0.10 0.05 rg 383 799 Td (SIMULACI\\323N  \\267  DATOS FICTICIOS) Tj ET');
    }
  }
  return copia;
}
