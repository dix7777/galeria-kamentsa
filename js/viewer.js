// =============================================================
//  viewer.js — Vista en grande con anterior / siguiente
//  Controles: botones, flechas del teclado, Esc, deslizar en celular
//  y el botón "atrás" del celular para cerrar.
// =============================================================

const Visor = (() => {
  const el = {};
  let fotos = [];
  let indice = 0;
  let abierto = false;
  let peticion = 0;          // evita que una foto lenta reemplace a otra más nueva
  let opciones = {};

  // Tamaño de la imagen grande según la pantalla (sin pasar de 2048 px).
  function tamanoGrande() {
    const lado = Math.max(window.innerWidth, window.innerHeight) * (window.devicePixelRatio || 1);
    return lado > 1700 ? 2048 : 1600;
  }

  function precargar(i) {
    if (i < 0 || i >= fotos.length) return;
    const img = new Image();
    img.referrerPolicy = "no-referrer";
    img.src = DriveAPI.urlsMiniatura(fotos[i], tamanoGrande())[0];
  }

  function mostrarFoto() {
    const foto = fotos[indice];
    const miPeticion = ++peticion;
    const urls = DriveAPI.urlsMiniatura(foto, tamanoGrande());
    let intento = 0;

    el.posicion.textContent = `${indice + 1} / ${fotos.length}`;
    el.img.alt = foto.name;
    el.error.hidden = true;
    el.spinner.hidden = false;
    el.img.classList.remove("visible");

    el.anterior.disabled = indice === 0;
    el.siguiente.disabled = indice === fotos.length - 1;

    el.img.onload = () => {
      if (miPeticion !== peticion) return;
      el.spinner.hidden = true;
      el.img.classList.add("visible");
    };
    el.img.onerror = () => {
      if (miPeticion !== peticion) return;
      intento++;
      if (intento < urls.length) {
        el.img.src = urls[intento];
      } else {
        el.spinner.hidden = true;
        el.error.hidden = false;
      }
    };
    el.img.src = urls[0];

    precargar(indice + 1);
    precargar(indice - 1);
  }

  function ir(nuevo) {
    if (nuevo < 0 || nuevo >= fotos.length || nuevo === indice) return;
    indice = nuevo;
    mostrarFoto();
  }

  function abrir(i) {
    indice = i;
    if (!abierto) {
      abierto = true;
      el.visor.hidden = false;
      document.body.classList.add("sin-scroll");
      // Entrada en el historial para que "atrás" cierre el visor.
      history.pushState({ visor: true }, "");
    }
    mostrarFoto();
    el.cerrar.focus();
  }

  // desdeHistorial = true cuando el cierre viene del botón "atrás".
  function cerrar(desdeHistorial) {
    if (!abierto) return;
    abierto = false;
    peticion++;
    el.visor.hidden = true;
    el.img.removeAttribute("src");
    document.body.classList.remove("sin-scroll");
    if (!desdeHistorial && history.state && history.state.visor) {
      history.back();
    }
    if (opciones.alCerrar) opciones.alCerrar(indice);
  }

  function activarDeslizar() {
    let x0 = null, y0 = null, t0 = 0;
    el.escenario.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) { x0 = null; return; }
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
      t0 = Date.now();
    }, { passive: true });

    el.escenario.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      const dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Date.now() - t0 > 800) return;               // fue un toque largo
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        ir(dx < 0 ? indice + 1 : indice - 1);
      } else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) {
        cerrar(false);                                  // deslizar hacia abajo cierra
      }
    }, { passive: true });
  }

  function iniciar(listaFotos, opts) {
    fotos = listaFotos;
    opciones = opts || {};

    el.visor = document.getElementById("visor");
    el.escenario = document.getElementById("visor-escenario");
    el.img = document.getElementById("visor-img");
    el.spinner = document.getElementById("visor-spinner");
    el.error = document.getElementById("visor-error");
    el.posicion = document.getElementById("visor-posicion");
    el.anterior = document.getElementById("visor-anterior");
    el.siguiente = document.getElementById("visor-siguiente");
    el.cerrar = document.getElementById("visor-cerrar");
    el.descargar = document.getElementById("visor-descargar");

    el.img.referrerPolicy = "no-referrer";

    el.anterior.addEventListener("click", () => ir(indice - 1));
    el.siguiente.addEventListener("click", () => ir(indice + 1));
    el.cerrar.addEventListener("click", () => cerrar(false));
    el.descargar.addEventListener("click", () => {
      if (opciones.alDescargar) opciones.alDescargar(indice, el.descargar);
    });

    // Tocar el fondo oscuro (fuera de la foto) cierra el visor.
    el.escenario.addEventListener("click", (e) => {
      if (e.target === el.escenario) cerrar(false);
    });

    document.addEventListener("keydown", (e) => {
      if (!abierto) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); ir(indice - 1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); ir(indice + 1); }
      else if (e.key === "Escape") { e.preventDefault(); cerrar(false); }
    });

    window.addEventListener("popstate", () => {
      if (abierto) cerrar(true);
    });

    activarDeslizar();
  }

  return { iniciar, abrir, cerrar };
})();
