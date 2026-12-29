// Recibe el formulario de contacto del sitio de JOANS y lo envía por correo.
// Se pega en script.google.com desde la cuenta de Gmail creada para el formulario.

const DESTINO = 'joansrrhh@joansreclutamiento.com';
const SITIO = 'https://azyvion.github.io/joans-reclutamiento/';
const WHATSAPP = 'https://wa.me/50254580369';
// Deben coincidir con las opciones del formulario en index.html.
const SERVICIOS = ['Reclutamiento y selección de personal', 'Capacitación y asesoría', 'Limpieza de oficinas', 'Limpieza de casas', 'Otro / Quiero más información'];
const POSTULACION = 'Postulación de empleo / Enviar CV';
const MAXIMO_CV = 5 * 1024 * 1024; // El mismo límite está en script.js.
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
    const postulacion = servicio === POSTULACION;
    if (!nombre || (!postulacion && SERVICIOS.indexOf(servicio) < 0) || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(correo)) return responder(false);
    // Solo las postulaciones llevan archivo; en las demás opciones se ignora.
    const cv = postulacion ? leerCv(datos.cv, nombre) : null;
    if (postulacion && !cv) return responder(false);
    if (!hayCupo()) return responder(false);

    enviar(nombre, correo, servicio, mensaje, cv);
    // Si la confirmación falla, la consulta ya llegó: no se le muestra un error al visitante.
    try {
      if (puedeConfirmar(correo)) confirmar(nombre, correo, servicio);
    } catch (error) {
      console.error(error);
    }
    return responder(true);
  } catch (error) {
    console.error(error);
    return responder(false);
  }
}

// Devuelve el PDF listo para adjuntar, o null si no es un PDF válido o pesa demasiado.
function leerCv(base64, nombre) {
  if (typeof base64 !== 'string' || !base64 || base64.length > Math.ceil(MAXIMO_CV / 3) * 4) return null;
  const bytes = Utilities.base64Decode(base64);
  const inicio = bytes.slice(0, 1024).map(function (b) { return String.fromCharCode(b & 255); }).join('');
  if (inicio.indexOf('%PDF-') < 0) return null;
  const archivo = 'CV - ' + nombre.replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf';
  return Utilities.newBlob(bytes, 'application/pdf', archivo);
}

function enviar(nombre, correo, servicio, mensaje, cv) {
  MailApp.sendEmail({
    to: DESTINO,
    replyTo: correo,
    name: 'Sitio web JOANS',
    subject: (cv ? 'Postulación de empleo - ' : 'Consulta - ' + servicio + ' - ') + nombre,
    attachments: cv ? [cv] : [],
    body: (cv ? 'Nueva postulación' : 'Nueva consulta') + ' desde el sitio web de JOANS\n\n' +
      'Nombre: ' + nombre + '\n' +
      'Correo: ' + correo + '\n' +
      'Servicio: ' + servicio + '\n' +
      (cv ? 'CV adjunto: ' + cv.getName() + '\n' : '') + '\n' +
      'Mensaje:\n' + (mensaje || 'No especificado') + '\n\n' +
      'Al responder este correo, le contesta directamente a la persona.',
    htmlBody: disenar(nombre, correo, servicio, mensaje, cv)
  });
}

// Tablas y estilos en línea: es lo que Gmail, Outlook y Zoho muestran igual.
function disenar(nombre, correo, servicio, mensaje, cv) {
  const fecha = Utilities.formatDate(new Date(), 'America/Guatemala', "dd/MM/yyyy 'a las' HH:mm");
  const responderA = 'mailto:' + encodeURIComponent(correo).replace('%40', '@') + '?subject=' + encodeURIComponent(cv ? 'Su postulación a JOANS' : 'Su consulta a JOANS: ' + servicio);
  const texto = "font-family:Arial,Helvetica,sans-serif;";
  const titulo = "font-family:Georgia,'Times New Roman',serif;";
  const fila = function (etiqueta, valor) {
    return '<tr><td style="' + texto + 'padding:14px 0;border-bottom:1px solid #e4ded2;font-size:15px;line-height:22px;color:#1b2536;word-break:break-word;">' +
      '<span style="font-size:12px;color:#8a6534;font-weight:bold;">' + etiqueta + '</span><br>' + valor + '</td></tr>';
  };
  return plantilla(
    '<tr><td style="padding:32px 32px 8px;">' +
    '<div style="' + titulo + 'font-size:27px;line-height:34px;color:#14233c;">' + (cv ? 'Nueva postulación de ' : 'Nueva consulta de ') + escapar(nombre) + '</div>' +
    '<div style="' + texto + 'font-size:14px;line-height:22px;color:#666b74;padding-top:6px;">Recibida desde el sitio web el ' + fecha + '</div></td></tr>' +
    '<tr><td style="padding:8px 32px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
    fila('Servicio de interés', '<strong>' + escapar(servicio) + '</strong>') +
    fila('Correo electrónico', '<a href="' + responderA + '" style="color:#14233c;">' + escapar(correo) + '</a>') +
    (cv ? fila('CV adjunto', escapar(cv.getName())) : '') +
    '</table></td></tr>' +
    '<tr><td style="padding:24px 32px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
    '<td bgcolor="#faf7f1" style="' + texto + 'padding:18px 20px;border-left:3px solid #b08a4f;font-size:16px;line-height:26px;color:#1b2536;word-break:break-word;">' +
    '<span style="font-size:12px;color:#8a6534;font-weight:bold;">Mensaje</span><br>' +
    (mensaje ? escapar(mensaje).replace(/\r?\n/g, '<br>') : '<em style="color:#666b74;">No escribió ningún detalle.</em>') +
    '</td></tr></table></td></tr>' +
    '<tr><td style="padding:28px 32px 34px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>' +
    '<td bgcolor="#8a6534"><a href="' + responderA + '" style="' + texto + 'display:inline-block;padding:14px 26px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;">' + (cv ? 'Responder a la persona' : 'Responder la consulta') + '</a></td>' +
    '</tr></table></td></tr>',
    'Enviado desde el formulario de contacto de ');
}

// Correo de confirmación para quien llenó el formulario. No incluye su mensaje a propósito:
// así nadie puede usar el formulario para mandar textos a terceros en nombre de JOANS.
function confirmar(nombre, correo, servicio) {
  const recibido = servicio === POSTULACION ? 'Recibimos su postulación y su CV' : 'Recibimos su consulta';
  // Si el nombre parece un enlace o es muy largo, se saluda sin él.
  const saludo = nombre.length <= 60 && !/[:\/@]|\S\.\S/.test(nombre) ? 'Gracias por escribirnos, ' + nombre : 'Gracias por escribirnos';
  const texto = 'font-family:Arial,Helvetica,sans-serif;';
  const parrafo = '<p style="' + texto + 'margin:0 0 16px;font-size:16px;line-height:26px;color:#1b2536;">';
  MailApp.sendEmail({
    to: correo,
    replyTo: DESTINO,
    name: 'JOANS Reclutamiento',
    subject: (servicio === POSTULACION ? 'Recibimos su postulación' : 'Recibimos su consulta') + ' | JOANS Reclutamiento',
    body: saludo + '.\n\n' +
      recibido + '. Servicio: ' + servicio + '. La revisaremos y le responderemos a este correo.\n\n' +
      'Si prefiere, también puede escribirnos por WhatsApp al 5458-0369: ' + WHATSAPP + '\n\n' +
      'JOANS Reclutamiento\n' + SITIO + '\n\n' +
      'Si usted no llenó este formulario, puede ignorar este mensaje.',
    htmlBody: plantilla(
      '<tr><td style="padding:34px 32px 0;">' +
      '<div style="font-family:Georgia,\'Times New Roman\',serif;font-size:27px;line-height:35px;color:#14233c;padding-bottom:16px;">' + escapar(saludo) + '</div>' +
      parrafo + recibido + '. La revisaremos y le responderemos a este correo.</p></td></tr>' +
      '<tr><td style="padding:6px 32px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
      '<td bgcolor="#faf7f1" style="' + texto + 'padding:18px 20px;border-left:3px solid #b08a4f;font-size:16px;line-height:26px;color:#1b2536;">' +
      '<span style="font-size:12px;color:#8a6534;font-weight:bold;">Servicio de interés</span><br><strong>' + escapar(servicio) + '</strong></td></tr></table></td></tr>' +
      '<tr><td style="padding:26px 32px 34px;">' + parrafo + 'Si prefiere, también puede escribirnos por WhatsApp al 5458-0369.</p>' +
      '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#8a6534"><a href="' + WHATSAPP + '" style="' + texto +
      'display:inline-block;padding:14px 26px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;">Escribir por WhatsApp</a></td></tr></table></td></tr>',
      'Si usted no llenó este formulario, puede ignorar este mensaje.<br>')
  });
}

// Máximo dos confirmaciones por correo cada 6 horas, y se reserva cupo para las consultas.
function puedeConfirmar(correo) {
  if (MailApp.getRemainingDailyQuota() < 15) return false;
  const cache = CacheService.getScriptCache();
  const clave = 'confirmado-' + correo.toLowerCase();
  const enviados = Number(cache.get(clave) || 0);
  if (enviados >= 2) return false;
  cache.put(clave, String(enviados + 1), 21600);
  return true;
}

// Encabezado y pie comunes a los dos correos.
function plantilla(contenido, pie) {
  const texto = 'font-family:Arial,Helvetica,sans-serif;';
  const titulo = "font-family:Georgia,'Times New Roman',serif;";
  return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;padding:0;background:#f4eee3;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4eee3"><tr><td align="center" style="padding:28px 12px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;background:#ffffff;">' +
    '<tr><td align="center" bgcolor="#faf7f1" style="padding:26px 24px 22px;border-top:5px solid #14233c;border-bottom:3px solid #b08a4f;">' +
    '<img src="' + SITIO + 'assets/favicon.png" width="84" height="84" alt="" style="display:block;border:0;margin:0 auto 10px;">' +
    '<div style="' + titulo + 'font-size:24px;line-height:28px;letter-spacing:4px;color:#14233c;">JOANS</div>' +
    '<div style="' + texto + 'font-size:11px;line-height:18px;letter-spacing:3px;color:#666b74;">RECLUTAMIENTO</div></td></tr>' +
    contenido +
    '<tr><td align="center" bgcolor="#14233c" style="' + texto + 'padding:20px 24px;font-size:12px;line-height:20px;color:#c5ccd8;">' +
    pie + '<a href="' + SITIO + '" style="color:#d8bc8a;">JOANS Reclutamiento</a></td></tr>' +
    '</table></td></tr></table></body></html>';
}

// Evita que lo escrito en el formulario se interprete como código dentro del correo.
function escapar(valor) {
  return String(valor).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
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

// Ejecútela una vez desde el editor: autoriza el envío y manda los dos correos de prueba.
function probar() {
  enviar('María López', DESTINO, 'Limpieza de oficinas', 'Buenos días:\n\nEste es un correo de prueba para revisar el diseño. Así se verán las consultas que lleguen desde el sitio.');
  confirmar('María López', DESTINO, 'Limpieza de oficinas');
}
