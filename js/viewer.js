// =============================================================
//  viewer.js — Vista en grande con anterior / siguiente
//  Controles: botones, flechas del teclado, Esc, deslizar en celular,
//  el botón "atrás" del celular para cerrar, y zoom propio:
//  pellizcar, doble toque / doble clic, rueda del mouse y arrastrar.
//  El zoom se hace solo sobre la foto (no sobre la página), así los
//  botones de arriba y "Descargar" siempre quedan a la vista.
// =============================================================

const Visor = (() => {
  const el = {};
  let fotos = [];
  let indice = 0;
  let abierto = false;
  let peticion = 0;          // evita que una foto lenta reemplace a otra más nueva
  let opciones = {};

  const ZOOM_MAX = 5;
  const ZOOM_DOBLE_TOQUE = 2.5;

  // Estado del zoom: escala y desplazamiento (en píxeles, desde el centro).
  const z = { s: 1, x: 0, y: 0 };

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

  // ---------- Zoom ----------
  function limitarDesplazamiento() {
    const ancho = el.img.offsetWidth * z.s;
    const alto = el.img.offsetHeight * z.s;
    const maxX = Math.max(0, (ancho - el.escenario.clientWidth) / 2);
    const maxY = Math.max(0, (alto - el.escenario.clientHeight) / 2);
    z.x = Math.min(maxX, Math.max(-maxX, z.x));
    z.y = Math.min(maxY, Math.max(-maxY, z.y));
  }

  function aplicarZoom(conTransicion) {
    if (z.s <= 1.001) { z.s = 1; z.x = 0; z.y = 0; }
    limitarDesplazamiento();
    el.img.classList.toggle("con-transicion", !!conTransicion);
    el.img.style.transform = `translate(${z.x}px, ${z.y}px) scale(${z.s})`;
    el.visor.classList.toggle("ampliado", z.s > 1);
  }

  function reiniciarZoom() {
    z.s = 1; z.x = 0; z.y = 0;
    aplicarZoom(false);
  }

  // Punto de la pantalla relativo al centro del escenario.
  function relativo(clientX, clientY) {
    const r = el.escenario.getBoundingClientRect();
    return { x: clientX - (r.left + r.width / 2), y: clientY - (r.top + r.height / 2) };
  }

  // Cambia la escala manteniendo fijo el punto p (relativo al centro).
  function zoomEn(p, nuevaEscala, conTransicion) {
    nuevaEscala = Math.min(ZOOM_MAX, Math.max(1, nuevaEscala));
    const f = nuevaEscala / z.s;
    z.x = p.x - (p.x - z.x) * f;
    z.y = p.y - (p.y - z.y) * f;
    z.s = nuevaEscala;
    aplicarZoom(conTransicion);
  }

  // ---------- Posición del botón Descargar ----------
  // Con fotos horizontales queda una franja vacía debajo de la foto:
  // el botón se sube al centro de esa franja. Con fotos verticales
  // (sin franja) se queda abajo, en su lugar normal.
  function ubicarBotonDescargar() {
    const pie = el.descargar.parentElement;
    if (!abierto || !el.img.classList.contains("visible") || !el.img.offsetHeight) {
      pie.style.transform = "";
      return;
    }
    const r = el.escenario.getBoundingClientRect();
    // Borde inferior de la foto sin zoom (la foto está centrada en el escenario).
    const bordeFoto = r.top + r.height / 2 + el.img.offsetHeight / 2;
    const finPantalla = el.visor.clientHeight;
    const centroFranja = (bordeFoto + finPantalla) / 2;
    const centroNormal = pie.offsetTop + pie.offsetHeight / 2;
    const subir = Math.min(0, centroFranja - centroNormal);   // solo hacia arriba
    pie.style.transform = subir ? `translateY(${Math.round(subir)}px)` : "";
  }

  // ---------- Mostrar fotos ----------
  function mostrarFoto() {
    const foto = fotos[indice];
    const miPeticion = ++peticion;
    const urls = DriveAPI.urlsMiniatura(foto, tamanoGrande());
    let intento = 0;

    reiniciarZoom();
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
      ubicarBotonDescargar();
    };
    el.img.onerror = () => {
      if (miPeticion !== peticion) return;
      intento++;
      if (intento < urls.length) {
        el.img.src = urls[intento];
      } else {
        el.spinner.hidden = true;
        el.error.hidden = false;
        ubicarBotonDescargar();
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
    reiniciarZoom();
    el.visor.hidden = true;
    el.img.removeAttribute("src");
    document.body.classList.remove("sin-scroll");
    if (!desdeHistorial && history.state && history.state.visor) {
      history.back();
    }
    if (opciones.alCerrar) opciones.alCerrar(indice);
  }

  // ---------- Gestos (dedos y mouse) ----------
  function activarGestos() {
    const punteros = new Map();   // dedos/mouse apoyados: id -> {x, y}
    let pellizco = null;          // datos al empezar a pellizcar
    let arrastre = null;          // datos al empezar a arrastrar con un dedo
    let seMovio = false;          // para no confundir un arrastre con un toque
    let ultimoToque = { t: 0, x: 0, y: 0 };

    const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const medio = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

    function empezarPellizco() {
      const [a, b] = [...punteros.values()];
      pellizco = { d0: distancia(a, b) || 1, s0: z.s };
      const c = medio(a, b);
      pellizco.c0 = relativo(c.x, c.y);
      pellizco.x0 = z.x;
      pellizco.y0 = z.y;
      arrastre = null;
    }

    function empezarArrastre(p) {
      arrastre = { px: p.x, py: p.y, x0: z.x, y0: z.y, t0: Date.now() };
    }

    el.escenario.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      try { el.escenario.setPointerCapture(e.pointerId); } catch (_) { /* sin captura */ }
      punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (punteros.size === 1) { seMovio = false; empezarArrastre({ x: e.clientX, y: e.clientY }); }
      if (punteros.size === 2) empezarPellizco();
    });

    el.escenario.addEventListener("pointermove", (e) => {
      if (!punteros.has(e.pointerId)) return;
      punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (punteros.size >= 2 && pellizco) {
        seMovio = true;
        const [a, b] = [...punteros.values()];
        const c = medio(a, b);
        const cr = relativo(c.x, c.y);
        const nueva = Math.min(ZOOM_MAX, Math.max(1, pellizco.s0 * distancia(a, b) / pellizco.d0));
        const f = nueva / pellizco.s0;
        z.s = nueva;
        z.x = cr.x - (pellizco.c0.x - pellizco.x0) * f;
        z.y = cr.y - (pellizco.c0.y - pellizco.y0) * f;
        aplicarZoom(false);
        return;
      }

      if (punteros.size === 1 && arrastre) {
        const dx = e.clientX - arrastre.px;
        const dy = e.clientY - arrastre.py;
        if (Math.abs(dx) > 6 || Math.abs(dy) > 6) seMovio = true;
        if (z.s > 1) {                       // con zoom: mover la foto
          z.x = arrastre.x0 + dx;
          z.y = arrastre.y0 + dy;
          aplicarZoom(false);
        }
      }
    });

    function soltar(e) {
      if (!punteros.has(e.pointerId)) return;
      const eraPellizco = punteros.size >= 2;
      punteros.delete(e.pointerId);

      if (eraPellizco) {
        pellizco = null;
        // Si queda un dedo apoyado, sigue arrastrando desde ahí.
        if (punteros.size === 1) empezarArrastre([...punteros.values()][0]);
        else arrastre = null;
        aplicarZoom(false);
        return;
      }

      if (!arrastre || e.type === "pointercancel") { arrastre = null; return; }
      const dx = e.clientX - arrastre.px;
      const dy = e.clientY - arrastre.py;
      const rapido = Date.now() - arrastre.t0 < 800;
      arrastre = null;

      // Deslizar sin zoom: cambiar de foto o cerrar.
      if (z.s === 1 && seMovio && rapido && e.pointerType !== "mouse") {
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          ir(dx < 0 ? indice + 1 : indice - 1);
        } else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) {
          cerrar(false);
        }
        return;
      }

      // Doble toque / doble clic: ampliar en ese punto o volver al tamaño normal.
      if (!seMovio) {
        const ahora = Date.now();
        const cerca = Math.hypot(e.clientX - ultimoToque.x, e.clientY - ultimoToque.y) < 30;
        if (ahora - ultimoToque.t < 300 && cerca) {
          ultimoToque.t = 0;
          if (z.s > 1) { z.s = 1; aplicarZoom(true); }
          else zoomEn(relativo(e.clientX, e.clientY), ZOOM_DOBLE_TOQUE, true);
        } else {
          ultimoToque = { t: ahora, x: e.clientX, y: e.clientY };
        }
      }
    }
    el.escenario.addEventListener("pointerup", soltar);
    el.escenario.addEventListener("pointercancel", soltar);

    // Rueda del mouse (computadora): ampliar o reducir hacia el cursor.
    el.escenario.addEventListener("wheel", (e) => {
      e.preventDefault();
      zoomEn(relativo(e.clientX, e.clientY), z.s * Math.exp(-e.deltaY * 0.0015), false);
    }, { passive: false });

    // Tocar el fondo oscuro (fuera de la foto) cierra el visor,
    // salvo que haya sido parte de un arrastre o con la foto ampliada.
    el.escenario.addEventListener("click", (e) => {
      if (e.target === el.escenario && !seMovio && z.s === 1) cerrar(false);
    });

    // Safari (iPhone) a veces ignora touch-action: evita el zoom de la página.
    ["gesturestart", "gesturechange"].forEach((tipo) =>
      document.addEventListener(tipo, (e) => { if (abierto) e.preventDefault(); }, { passive: false })
    );
    el.visor.addEventListener("touchmove", (e) => {
      if (e.touches.length > 1 || z.s > 1) e.preventDefault();
    }, { passive: false });

    // Si cambia el tamaño de la pantalla (girar el celular), reacomodar.
    window.addEventListener("resize", () => {
      if (abierto) { aplicarZoom(false); ubicarBotonDescargar(); }
    });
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
    el.img.draggable = false;

    el.anterior.addEventListener("click", () => ir(indice - 1));
    el.siguiente.addEventListener("click", () => ir(indice + 1));
    el.cerrar.addEventListener("click", () => cerrar(false));
    el.descargar.addEventListener("click", () => {
      if (opciones.alDescargar) opciones.alDescargar(indice, el.descargar);
    });

    document.addEventListener("keydown", (e) => {
      if (!abierto) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); ir(indice - 1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); ir(indice + 1); }
      else if (e.key === "Escape") { e.preventDefault(); z.s > 1 ? reiniciarZoom() : cerrar(false); }
    });

    window.addEventListener("popstate", () => {
      if (abierto) cerrar(true);
    });

    activarGestos();
  }

  return { iniciar, abrir, cerrar };
})();
