// =============================================================
//  drive-api.js — Comunicación con la API de Google Drive v3
// =============================================================

const DriveAPI = (() => {
  const BASE = "https://www.googleapis.com/drive/v3/files";

  // Error con un mensaje pensado para el visitante.
  class ErrorGaleria extends Error {}

  // Traduce la respuesta de error de Google a un mensaje claro.
  async function mensajeDeError(respuesta) {
    let razon = "";
    let estado = "";
    let detalle = "";
    try {
      const datos = await respuesta.json();
      razon = datos?.error?.errors?.[0]?.reason || "";
      estado = datos?.error?.status || "";
      detalle = (datos?.error?.message || "") + " " + JSON.stringify(datos?.error?.details || "");
    } catch (_) { /* respuesta sin JSON */ }

    console.error("Error de Google Drive:", respuesta.status, razon, detalle);

    if (respuesta.status === 400 && /API key not valid/i.test(detalle)) {
      return "La clave de API no es válida. Revisa API_KEY en config.js.";
    }
    if (respuesta.status === 403 || respuesta.status === 429) {
      if (/has not been used|is disabled|SERVICE_DISABLED/i.test(detalle)) {
        return "La API de Google Drive no está activada en el proyecto de Google Cloud.";
      }
      if (/quota|rateLimit|RATE_LIMIT/i.test(detalle + razon) || respuesta.status === 429) {
        return "Se superó temporalmente el límite de consultas a Google Drive. Inténtalo de nuevo en unos minutos.";
      }
      if (/referer|referrer|BLOCKED/i.test(detalle) || estado === "PERMISSION_DENIED") {
        return "Google rechazó la conexión desde esta dirección. Revisa que esta página esté autorizada en las restricciones de la clave de API (o espera unos minutos si acabas de cambiarlas).";
      }
      return "Google Drive no permitió el acceso a la carpeta.";
    }
    if (respuesta.status === 404) {
      return "No se encontró la carpeta. Revisa FOLDER_ID en config.js y que la carpeta esté compartida como «Cualquier persona con el enlace».";
    }
    if (respuesta.status >= 500) {
      return "Google Drive no responde en este momento. Inténtalo de nuevo en unos minutos.";
    }
    return `No se pudieron cargar las fotos (error ${respuesta.status}).`;
  }

  // Devuelve la lista completa de imágenes de la carpeta, ordenada por nombre.
  async function listarFotos(folderId, apiKey) {
    if (!folderId || !apiKey) {
      throw new ErrorGaleria("Falta FOLDER_ID o API_KEY en config.js.");
    }

    const fotos = [];
    let pageToken = "";

    do {
      const params = new URLSearchParams({
        q: `'${folderId}' in parents and trashed = false and mimeType contains 'image/'`,
        fields: "nextPageToken, files(id, name, mimeType, size, thumbnailLink)",
        orderBy: "name_natural",
        pageSize: "1000",
        key: apiKey,
      });
      if (pageToken) params.set("pageToken", pageToken);

      let respuesta;
      try {
        respuesta = await fetch(`${BASE}?${params}`);
      } catch (_) {
        throw new ErrorGaleria("No hay conexión a internet o no se pudo contactar con Google Drive.");
      }
      if (!respuesta.ok) {
        throw new ErrorGaleria(await mensajeDeError(respuesta));
      }

      const datos = await respuesta.json();
      fotos.push(...(datos.files || []));
      pageToken = datos.nextPageToken || "";
    } while (pageToken);

    return fotos;
  }

  // URL de miniatura a un tamaño dado (en píxeles del lado mayor).
  // Opción 1: el enlace que entrega la API (cambiando su tamaño).
  // Opción 2 (respaldo): el servicio público de miniaturas de Drive.
  function urlsMiniatura(foto, tamano) {
    const urls = [];
    if (foto.thumbnailLink) {
      urls.push(foto.thumbnailLink.replace(/=s\d+$/, `=s${tamano}`));
    }
    urls.push(`https://drive.google.com/thumbnail?id=${foto.id}&sz=w${tamano}`);
    return urls;
  }

  // Descarga el archivo original de una foto y lo devuelve como Blob.
  // alProgreso(fraccion): opcional, recibe un número de 0 a 1 mientras descarga.
  // Si Google rechaza la descarga (por ejemplo, porque bloquea por un rato
  // una red que hizo muchas descargas seguidas), el navegador lo informa
  // como un error de red. En ese caso, si sí hay internet, se lanza un
  // error de tipo "rechazada" para que la página use la descarga directa.
  async function obtenerArchivo(foto, apiKey, alProgreso) {
    if (navigator.onLine === false) {
      throw new ErrorGaleria("No hay conexión a internet.");
    }
    let respuesta;
    try {
      respuesta = await fetch(`${BASE}/${encodeURIComponent(foto.id)}?alt=media&key=${encodeURIComponent(apiKey)}`);
    } catch (_) {
      if (navigator.onLine === false) throw new ErrorGaleria("No hay conexión a internet.");
      const e = new ErrorGaleria("Google Drive no entregó la foto por esta vía.");
      e.rechazada = true;
      throw e;
    }
    return leerFoto(respuesta, foto, alProgreso);
  }

  // Lee la respuesta como foto, informando el avance.
  async function leerFoto(respuesta, foto, alProgreso) {
    if (!respuesta.ok) {
      throw new ErrorGaleria(await mensajeDeError(respuesta));
    }
    const tipo = respuesta.headers.get("Content-Type") || "";
    if (tipo && !tipo.startsWith("image/") && !tipo.startsWith("application/octet-stream")) {
      // Google a veces responde con una página de aviso en lugar de la foto.
      throw new ErrorGaleria("Google Drive no entregó la foto en este momento.");
    }

    const total = Number(respuesta.headers.get("Content-Length")) || Number(foto.size) || 0;
    if (!alProgreso || !total || !respuesta.body) {
      return respuesta.blob();
    }

    // Lee el archivo por partes para poder informar el avance.
    const lector = respuesta.body.getReader();
    const partes = [];
    let recibido = 0;
    try {
      for (;;) {
        const { done, value } = await lector.read();
        if (done) break;
        partes.push(value);
        recibido += value.length;
        alProgreso(Math.min(1, recibido / total));
      }
    } catch (_) {
      throw new ErrorGaleria("Se cortó la conexión durante la descarga. Inténtalo de nuevo.");
    }
    return new Blob(partes, { type: respuesta.headers.get("Content-Type") || foto.mimeType || "image/jpeg" });
  }

  // Enlace de descarga directa de Drive (respaldo: lo abre el navegador;
  // en este caso la foto se guarda con su fecha original).
  function urlDescargaDirecta(foto) {
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(foto.id)}`;
  }

  return { listarFotos, urlsMiniatura, obtenerArchivo, urlDescargaDirecta, ErrorGaleria };
})();
