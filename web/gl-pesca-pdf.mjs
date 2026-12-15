// Adaptación del PE405A de la Xunta de Galicia
// https://sede.xunta.gal/doc-invia/rest/anexos/23214966/Documento%20de%20solicitude.pdf
// Datos generados desde la plantilla saneada por preparar.py, sin XFA ni acciones.
// Cada fila contiene clave, posición de /V, texto en /AP, tamaño, ancho y nombre.
const { hash, slots, meta, widths } = {"hash": "ef24428bca32a9bc0e451d302820891bed09391155c14f4230a23a9fb8d6c040", "slots": [["nombre", 682257, 878199, 878159, 141.013, "Nome"], ["apellido1", 683874, 878930, 878890, 141.013, "Primeiro apelido"], ["apellido2", 685234, 879661, 879621, 141.013, "Segundo apelido"], ["nif", 686565, 880391, 880351, 81.485, "NIF"], ["tipoVia", 687931, 881121, 881081, 81.485, "Tipo de vía"], ["via", 689292, 881852, 881812, 284.163, "Nome da vía"], ["numero", 690629, 882582, 882542, 30.462, "Número"], ["bloque", 691963, 883312, 883272, 30.462, "Bloque"], ["piso", 693296, 884042, 884002, 30.462, "Andar"], ["puerta", 694641, 884772, 884732, 30.462, "Porta"], ["parroquia", 695991, 885503, 885463, 256.525, "Parroquia"], ["lugar", 697319, 886234, 886194, 256.525, "Lugar"], ["cp", 698690, 886964, 886924, 58.808, "Código postal"], ["provincia", 700063, 887695, 887655, 138.178, "Provincia"], ["municipio", 701426, 888426, 888386, 166.525, "Concello"], ["localidad", 703101, 889157, 889117, 141.013, "Localidade"], ["telefono", 704448, 889887, 889847, 81.485, "Teléfono"], ["email", 706081, 890618, 890578, 342.273, "Correo electrónico"], ["movil", 709195, 891348, 891308, 81.485, "Teléfono"], ["email", 710539, 892079, 892039, 430.538, "Correo electrónico"]], "meta": {"concesion": [721992, 722259], "renovacion": [722850, 723122], "anual": [723713, 723977], "mensual": [724568, 724834], "email": 711938, "postal": 713104, "medio": 711834, "avisos": [918049, 940647]}, "widths": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 761, 556, 556, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 556, 611, 556, 556, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 556, 500, 667, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500]};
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
  const telefono = String(datos.telefono ?? '').replace(/[ ().-]/g, '');
  const movil = datos.movil ?? (/^(?:\+34|0034)?[67]\d{8}$/.test(telefono) ? datos.telefono : '');
  const origen = { ...datos, movil };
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
    const puntos = Math.min(9, Math.floor((ancho - 5) * 100000 / unidades) / 100);
    if (puntos < 6) {
      errores.set(campo, 'O texto non cabe en «' + titulo + '». Abrevia o dato para continuar.');
      continue;
    }
    const unicode = 'FEFF' + Array.from(valor, c => hex(c.charCodeAt(0)).padStart(4, '0')).join('');
    textos.push([v, unicode], [ap, codigos.map(hex).join('')], [tam, puntos.toFixed(2)]);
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
  if (Array.from(digest, hex).join('') !== hash) throw new Error('O modelo PE405A non coincide con esta versión de Atallo.');
  const escribir = (offset, texto) => copia.set(ascii.encode(texto), offset);
  for (const [offset, texto] of textos) escribir(offset, texto);
  for (const [valor, si, no] of [[datos.renovacion, 'renovacion', 'concesion'], [datos.mensual, 'mensual', 'anual']]) {
    if (typeof valor === 'boolean') for (const offset of meta[valor ? si : no]) escribir(offset, '/1  ');
  }
  if (typeof datos.postal === 'boolean') {
    const seleccion = datos.postal ? '/1  ' : '/0  ';
    escribir(meta.medio, seleccion);
    escribir(datos.postal ? meta.postal : meta.email, seleccion);
  }
  if (datos.demo === true) {
    for (const offset of meta.avisos) {
      escribir(offset, 'BT /DemoFont 10 Tf 0.63 0.10 0.05 rg 378 773 Td (SIMULACI\\323N  \\267  DATOS FICTICIOS) Tj ET');
    }
  }
  return copia;
}
