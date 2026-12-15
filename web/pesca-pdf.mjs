// Adaptación del PE405A de la Xunta de Galicia
// https://sede.xunta.gal/doc-invia/rest/anexos/21214966/Documento%20de%20solicitud.pdf
// Datos generados desde la plantilla saneada por preparar.py, sin XFA ni acciones.
// Cada fila contiene clave, posición de /V, texto en /AP, tamaño, ancho y nombre.
const { hash, slots, meta, widths } = {"hash": "24c0080f236c331bc4505bee7fa1279102c4613db6ea1672819a5cd03b39f05e", "slots": [["nombre", 682256, 878929, 878889, 138.178, "Nombre"], ["apellido1", 683872, 879660, 879620, 138.178, "Primer apellido"], ["apellido2", 685230, 880391, 880351, 138.178, "Segundo apellido"], ["nif", 686560, 881121, 881081, 81.485, "NIF"], ["tipoVia", 687926, 881851, 881811, 81.485, "Tipo de vía"], ["via", 689287, 882582, 882542, 284.163, "Nombre de la vía"], ["numero", 690624, 883312, 883272, 30.462, "Número"], ["bloque", 691958, 884042, 884002, 30.462, "Bloque"], ["piso", 693291, 884772, 884732, 30.462, "Piso"], ["puerta", 694636, 885502, 885462, 30.462, "Puerta"], ["parroquia", 695986, 886233, 886193, 256.525, "Parroquia"], ["lugar", 697314, 886964, 886924, 256.525, "Lugar"], ["cp", 698685, 887694, 887654, 58.808, "Código postal"], ["provincia", 700058, 888425, 888385, 138.178, "Provincia"], ["municipio", 701421, 889156, 889116, 166.525, "Ayuntamiento"], ["localidad", 703096, 889887, 889847, 141.013, "Localidad"], ["telefono", 704448, 890617, 890577, 81.485, "Teléfono"], ["email", 706101, 891348, 891308, 342.273, "Correo electrónico"], ["movil", 709210, 892078, 892038, 81.485, "Teléfono"], ["email", 710554, 892809, 892769, 430.538, "Correo electrónico"]], "meta": {"concesion": [722009, 722276], "renovacion": [722867, 723139], "anual": [723730, 723994], "mensual": [724585, 724851], "email": 711953, "postal": 713119, "medio": 711849, "avisos": [918999, 942167]}, "widths": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 761, 556, 556, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 556, 611, 556, 556, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 556, 500, 667, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500]};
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
      errores.set(campo, titulo + ' admite hasta 255 caracteres.');
      continue;
    }
    const codigos = Array.from(valor, codificar);
    if (codigos.includes(-1)) {
      errores.set(campo, 'Hay un carácter que el PDF no admite en «' + titulo + '».');
      continue;
    }
    const unidades = codigos.reduce((suma, c) => suma + widths[c], 0);
    const puntos = Math.min(9, Math.floor((ancho - 5) * 100000 / unidades) / 100);
    if (puntos < 6) {
      errores.set(campo, 'El texto no cabe en «' + titulo + '». Abrevia el dato para continuar.');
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
  if (!globalThis.crypto?.subtle) throw new Error('Abre Atallo mediante HTTPS o localhost para preparar el PDF.');
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', copia));
  if (Array.from(digest, hex).join('') !== hash) throw new Error('La plantilla PE405A no coincide con esta versión de Atallo.');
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
