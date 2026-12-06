// =============================================================
//  gallery.js — Dibuja la cuadrícula de miniaturas
// =============================================================

const Galeria = (() => {
  const TAMANO_MINIATURA = 400; // píxeles

  const ICONO_DESCARGA =
    '<svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0-5-5m5 5 5-5M4 19h16"/></svg>';

  // Carga una imagen probando varias URL en orden; si todas fallan,
  // muestra un aviso en lugar de la foto.
  function cargarConRespaldo(img, urls, contenedor) {
    let i = 0;
    img.onerror = () => {
      i++;
      if (i < urls.length) {
        img.src = urls[i];
      } else {
        img.remove();
        contenedor.classList.add("miniatura-fallida");
        contenedor.insertAdjacentHTML(
          "beforeend",
          '<span class="aviso-miniatura">No se pudo cargar la vista previa</span>'
        );
      }
    };
    img.onload = () => contenedor.classList.add("cargada");
    img.src = urls[0];
  }

  // fotos: lista de la API.
  // alAbrir(indice): se llama al tocar una foto.
  // alDescargar(indice, boton): se llama al tocar el icono de descarga.
  function dibujar(elementoLista, fotos, alAbrir, alDescargar) {
    elementoLista.innerHTML = "";
    const fragmento = document.createDocumentFragment();

    fotos.forEach((foto, indice) => {
      const li = document.createElement("li");
      li.className = "celda";

      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "miniatura";
      boton.title = foto.name;
      boton.setAttribute("aria-label", `Ver foto ${indice + 1}: ${foto.name}`);
      boton.addEventListener("click", () => alAbrir && alAbrir(indice));

      const img = document.createElement("img");
      img.alt = foto.name;
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      boton.appendChild(img);

      const descargar = document.createElement("button");
      descargar.type = "button";
      descargar.className = "miniatura-descargar";
      descargar.setAttribute("aria-label", `Descargar ${foto.name}`);
      descargar.title = "Descargar";
      descargar.innerHTML = ICONO_DESCARGA;
      descargar.addEventListener("click", () => alDescargar && alDescargar(indice, descargar));

      li.append(boton, descargar);
      fragmento.appendChild(li);

      cargarConRespaldo(img, DriveAPI.urlsMiniatura(foto, TAMANO_MINIATURA), boton);
    });

    elementoLista.appendChild(fragmento);
  }

  // Devuelve el foco a la miniatura de una foto (al cerrar el visor).
  function enfocar(elementoLista, indice) {
    const boton = elementoLista.querySelectorAll(".miniatura")[indice];
    if (boton) {
      boton.focus({ preventScroll: true });
      boton.scrollIntoView({ block: "nearest" });
    }
  }

  return { dibujar, enfocar };
})();
