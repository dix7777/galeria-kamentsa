// =============================================================
//  app.js — Arranque de la página, descargas y mensajes
// =============================================================

(() => {
  const config = window.GALERIA_CONFIG || {};

  const el = {
    titulo: document.getElementById("titulo"),
    contador: document.getElementById("contador"),
    cargando: document.getElementById("cargando"),
    error: document.getElementById("error"),
    errorTexto: document.getElementById("error-texto"),
    reintentar: document.getElementById("btn-reintentar"),
    galeria: document.getElementById("galeria"),
    aviso: document.getElementById("aviso"),
  };

  let fotos = [];
  let visorListo = false;

  // ---------- Estados de la página ----------
  function mostrar(estado) {
    el.cargando.hidden = estado !== "cargando";
    el.error.hidden = estado !== "error";
    el.galeria.hidden = estado !== "galeria";
  }

  function mostrarError(mensaje) {
    el.errorTexto.textContent = mensaje;
    el.contador.textContent = "";
    mostrar("error");
  }

  // ---------- Avisos breves ----------
  let temporizadorAviso = null;
  function avisar(texto, tipo) {
    el.aviso.textContent = texto;
    el.aviso.className = "aviso" + (tipo === "error" ? " aviso-error" : "");
    el.aviso.hidden = false;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => { el.aviso.hidden = true; }, tipo === "error" ? 7000 : 3500);
  }

  // ---------- Descarga individual ----------
  function guardarArchivo(blob, nombre) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Se libera la memoria un rato después (el navegador ya tomó el archivo).
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  // ---------- Estado visual del botón mientras descarga ----------
  // estado: "descargando" | "listo" | "normal"
  function estadoBoton(boton, estado, fraccion) {
    if (!boton) return;
    clearTimeout(boton._temporizador);
    const texto = boton.querySelector("span");
    boton.classList.toggle("ocupado", estado === "descargando");
    boton.classList.toggle("listo", estado === "listo");
    boton.disabled = estado === "descargando";

    if (estado === "descargando") {
      const pct = Math.round((fraccion || 0) * 100);
      boton.style.setProperty("--progreso", `${pct}%`);
      if (texto) texto.textContent = pct > 0 ? `Descargando ${pct}%` : "Preparando…";
    } else if (estado === "listo") {
      boton.style.setProperty("--progreso", "100%");
      if (texto) texto.textContent = "¡Descargada!";
      // Vuelve a la normalidad después de un momento.
      boton._temporizador = setTimeout(() => estadoBoton(boton, "normal"), 1800);
    } else {
      boton.style.removeProperty("--progreso");
      if (texto) texto.textContent = "Descargar";
    }
  }

  async function descargar(indice, boton) {
    const foto = fotos[indice];
    if (!foto || (boton && boton.disabled)) return;

    let exito = false;
    estadoBoton(boton, "descargando", 0);
    try {
      const blob = await DriveAPI.obtenerArchivo(foto, config.API_KEY,
        (f) => estadoBoton(boton, "descargando", f));
      // Fecha de hoy dentro de la foto, para que salga de primera en la galería del celular.
      const conFechaDeHoy = await FechaExif.ponerFecha(blob, new Date());
      guardarArchivo(conFechaDeHoy, foto.name);
      exito = true;
      avisar(`Descargada: ${foto.name}`);
    } catch (e) {
      console.error(e);
      if (e instanceof DriveAPI.ErrorGaleria && /conexión/.test(e.message)) {
        avisar(`No se pudo descargar ${foto.name}. ${e.message}`, "error");
      } else {
        // Respaldo: descarga directa desde Google Drive.
        avisar("Descargando directamente desde Google Drive…");
        const a = document.createElement("a");
        a.href = DriveAPI.urlDescargaDirecta(foto);
        a.target = "_blank";
        a.rel = "noopener";
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } finally {
      estadoBoton(boton, exito ? "listo" : "normal");
    }
  }

  // ---------- Carga inicial ----------
  async function cargar() {
    mostrar("cargando");
    try {
      fotos = await DriveAPI.listarFotos(config.FOLDER_ID, config.API_KEY);
    } catch (e) {
      console.error(e);
      mostrarError(
        e instanceof DriveAPI.ErrorGaleria
          ? e.message
          : "Ocurrió un error inesperado al cargar las fotos."
      );
      return;
    }

    if (fotos.length === 0) {
      mostrarError("La carpeta no tiene fotos (o no está compartida como «Cualquier persona con el enlace»).");
      return;
    }

    el.contador.textContent = fotos.length === 1 ? "1 foto" : `${fotos.length} fotos`;

    if (!visorListo) {
      Visor.iniciar(fotos, {
        alDescargar: descargar,
        alCerrar: (i) => Galeria.enfocar(el.galeria, i),
      });
      visorListo = true;
    }
    Galeria.dibujar(el.galeria, fotos, (i) => Visor.abrir(i), descargar);
    mostrar("galeria");
  }

  // ---------- Inicio ----------
  if (config.TITULO) {
    // La primera palabra va aparte para que en el celular quede en su propia línea.
    const palabras = config.TITULO.trim().split(/\s+/);
    el.titulo.textContent = "";
    const linea1 = document.createElement("span");
    linea1.className = "titulo-linea";
    linea1.textContent = palabras[0];
    el.titulo.append(linea1);
    if (palabras.length > 1) {
      const linea2 = document.createElement("span");
      linea2.className = "titulo-linea";
      linea2.textContent = palabras.slice(1).join(" ");
      el.titulo.append(" ", linea2);
    }
    document.title = config.TITULO;
  }

  const unaAUna = document.getElementById("texto-una-a-una");
  if (config.TEXTO_UNA_A_UNA) {
    unaAUna.textContent = config.TEXTO_UNA_A_UNA;
    unaAUna.hidden = false;
  }

  el.reintentar.addEventListener("click", cargar);
  cargar();
})();
