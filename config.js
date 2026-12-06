// =============================================================
//  CONFIGURACIÓN DE LA GALERÍA
//  Este es el único archivo que necesitas editar.
// =============================================================

window.GALERIA_CONFIG = {
  // Título que aparece arriba de la página y en la pestaña del navegador.
  TITULO: "FOTOS I.E.B KAMENTSA",

  // ID de la carpeta de Google Drive con las fotos sueltas: es lo que va
  // después de /folders/ en el enlace de la carpeta.
  // (Es la subcarpeta "Fotos individuales" dentro de FOTOS_IEB_KAMENTSA.)
  FOLDER_ID: "1p7H8FCRzAeElbOD9jxIupZbsgJF42dv2",

  // Clave de API de Google Cloud (restringida a tu página y a Google Drive API).
  API_KEY: "AIzaSyBmEW2rgcqjKFCc6boifrzy6usVd2W3tq0",

  // Carpeta que se abre con el botón "Descargar todas".
  // (Es la subcarpeta "Todas las fotos (.ZIP)", donde está FOTOS.zip.)
  URL_DESCARGAR_TODAS: "https://drive.google.com/drive/folders/1cuBPsfbsYqrvr__AcpIU5AlOLu3T6aJB",

  // Texto de ayuda que aparece bajo el botón "Descargar todas".
  AYUDA_DESCARGAR_TODAS: "Se abrirá Google Drive: ahí descarga el archivo FOTOS.zip (3,6 GB).",

  // Texto que aparece debajo, invitando a descargar las fotos por separado.
  // Déjalo vacío ("") si no quieres mostrarlo.
  TEXTO_UNA_A_UNA: "👇 O descarga solo las fotos que quieras 👇",
};
