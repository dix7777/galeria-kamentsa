// =============================================================
//  fecha-exif.js — Pone la fecha de descarga dentro de la foto
//
//  Las fotos JPG guardan adentro (en sus datos "EXIF") la fecha en
//  que se tomaron. La galería del celular ordena por esa fecha, así
//  que una foto descargada hoy aparecía entre las fotos antiguas.
//  Aquí se reemplaza esa fecha por la del momento de la descarga,
//  para que la foto aparezca de primera en la galería.
//
//  Solo se cambian los textos de fecha: la imagen no se vuelve a
//  comprimir, así que no pierde calidad.
// =============================================================

const FechaExif = (() => {
  // Etiquetas EXIF de fecha (texto "AAAA:MM:DD HH:MM:SS").
  const ETIQUETAS_FECHA = new Set([
    0x0132, // DateTime (fecha de modificación)
    0x9003, // DateTimeOriginal (fecha en que se tomó)
    0x9004, // DateTimeDigitized (fecha de digitalización)
  ]);
  const PUNTERO_EXIF = 0x8769;   // sub-bloque con las fechas de la cámara
  const TIPO_TEXTO = 2;          // ASCII

  function textoFecha(fecha) {
    const d2 = (n) => String(n).padStart(2, "0");
    return `${fecha.getFullYear()}:${d2(fecha.getMonth() + 1)}:${d2(fecha.getDate())} ` +
           `${d2(fecha.getHours())}:${d2(fecha.getMinutes())}:${d2(fecha.getSeconds())}`;
  }

  // Recorre un bloque de etiquetas (IFD) y reescribe las fechas.
  function procesarIFD(vista, bytes, tiff, inicio, little, texto, visitados) {
    if (!inicio || visitados.has(inicio) || tiff + inicio + 2 > vista.byteLength) return 0;
    visitados.add(inicio);
    let cambios = 0;
    const base = tiff + inicio;
    const cantidad = vista.getUint16(base, little);

    for (let i = 0; i < cantidad; i++) {
      const e = base + 2 + i * 12;
      if (e + 12 > vista.byteLength) break;
      const etiqueta = vista.getUint16(e, little);
      const tipo = vista.getUint16(e + 2, little);
      const largo = vista.getUint32(e + 4, little);
      const valor = vista.getUint32(e + 8, little);

      if (ETIQUETAS_FECHA.has(etiqueta) && tipo === TIPO_TEXTO && largo >= 19) {
        const pos = tiff + valor;               // textos de 20 bytes van aparte
        if (pos + 19 <= vista.byteLength) {
          visitados.originales.add(String.fromCharCode(...bytes.subarray(pos, pos + 19)));
          for (let k = 0; k < 19; k++) bytes[pos + k] = texto.charCodeAt(k);
          cambios++;
        }
      } else if (etiqueta === PUNTERO_EXIF) {
        cambios += procesarIFD(vista, bytes, tiff, valor, little, texto, visitados);
      }
    }
    // Bloque siguiente (por ejemplo, el de la miniatura interna).
    const siguiente = base + 2 + cantidad * 12;
    if (siguiente + 4 <= vista.byteLength) {
      cambios += procesarIFD(vista, bytes, tiff, vista.getUint32(siguiente, little), little, texto, visitados);
    }
    return cambios;
  }

  // Devuelve un Blob nuevo con la fecha cambiada. Si la foto no es JPG
  // o no tiene fechas, devuelve la misma foto sin tocarla.
  async function ponerFecha(blob, fecha) {
    try {
      const buffer = await blob.arrayBuffer();
      const vista = new DataView(buffer);
      const bytes = new Uint8Array(buffer);
      if (vista.getUint16(0) !== 0xFFD8) return blob;          // no es JPG

      const texto = textoFecha(fecha || new Date());
      const visitados = new Set();
      visitados.originales = new Set();   // fechas viejas encontradas
      let cambios = 0;
      let pos = 2;
      while (pos + 4 <= vista.byteLength) {
        const marcador = vista.getUint16(pos);
        if ((marcador & 0xFF00) !== 0xFF00 || marcador === 0xFFDA) break; // inicio de la imagen
        const largo = vista.getUint16(pos + 2);
        // Bloque APP1 que empieza con "Exif\0\0"
        if (marcador === 0xFFE1 && vista.getUint32(pos + 4) === 0x45786966 && vista.getUint16(pos + 8) === 0) {
          const tiff = pos + 10;
          const little = vista.getUint16(tiff) === 0x4949;
          const primerIFD = vista.getUint32(tiff + 4, little);
          cambios += procesarIFD(vista, bytes, tiff, primerIFD, little, texto, visitados);
        }
        pos += 2 + largo;
      }

      // Algunas cámaras repiten la fecha en zonas propias de la marca.
      // Se reemplaza cualquier copia de esa misma fecha en la cabecera.
      const finCabecera = Math.min(pos, bytes.length);
      for (const vieja of visitados.originales) {
        const primero = vieja.charCodeAt(0);
        for (let i = 0; i + 19 <= finCabecera; i++) {
          if (bytes[i] !== primero) continue;
          let igual = true;
          for (let k = 1; k < 19; k++) if (bytes[i + k] !== vieja.charCodeAt(k)) { igual = false; break; }
          if (igual) { for (let k = 0; k < 19; k++) bytes[i + k] = texto.charCodeAt(k); cambios++; }
        }
      }
      return cambios ? new Blob([buffer], { type: blob.type || "image/jpeg" }) : blob;
    } catch (e) {
      console.warn("No se pudo cambiar la fecha de la foto; se descarga sin cambios.", e);
      return blob;
    }
  }

  return { ponerFecha };
})();
