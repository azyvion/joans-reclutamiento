// Recibe el formulario de contacto del sitio de JOANS y lo envía por correo.
// Se pega en script.google.com desde la cuenta de Gmail creada para el formulario.

const DESTINO = 'ceo@azyvion.com';
const MAXIMO_POR_HORA = 40; // Evita que alguien agote el límite diario de Gmail.

function doPost(e) {
  try {
    const datos = JSON.parse(e.postData.contents);
    // Campo trampa: los visitantes no lo ven, solo lo llenan los robots.
    if (datos.trampa) return responder(true);

    const nombre = limpiar(datos.nombre, 100);
    const correo = limpiar(datos.correo, 150);
    const servicio = limpiar(datos.servicio, 100);
    const mensaje = String(datos.mensaje || '').trim().slice(0, 5000);
    if (!nombre || !servicio || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(correo)) return responder(false);
    if (!hayCupo()) return responder(false);

    enviar(nombre, correo, servicio, mensaje);
    return responder(true);
  } catch (error) {
    console.error(error);
    return responder(false);
  }
}

function enviar(nombre, correo, servicio, mensaje) {
  MailApp.sendEmail({
    to: DESTINO,
    replyTo: correo,
    name: 'Sitio web JOANS',
    subject: 'Consulta - ' + servicio + ' - ' + nombre,
    body: 'Nueva consulta desde el sitio web de JOANS\n\n' +
      'Nombre: ' + nombre + '\n' +
      'Correo: ' + correo + '\n' +
      'Servicio: ' + servicio + '\n\n' +
      'Mensaje:\n' + (mensaje || 'No especificado') + '\n\n' +
      'Al responder este correo, le contesta directamente a la persona.'
  });
}

function limpiar(texto, maximo) {
  return String(texto || '').replace(/\s+/g, ' ').trim().slice(0, maximo);
}

function hayCupo() {
  const cache = CacheService.getScriptCache();
  const clave = 'envios-' + Math.floor(Date.now() / 3600000);
  const enviados = Number(cache.get(clave) || 0);
  if (enviados >= MAXIMO_POR_HORA) return false;
  cache.put(clave, String(enviados + 1), 3600);
  return true;
}

function responder(ok) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(ContentService.MimeType.JSON);
}

// Ejecútela una vez desde el editor: autoriza el envío y manda un correo de prueba.
function probar() {
  enviar('Prueba', DESTINO, 'Prueba del formulario', 'Si recibe este correo, el script funciona.');
}
