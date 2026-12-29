const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');
function setMenu(isOpen) {
  nav.classList.toggle('open', isOpen);
  document.documentElement.classList.toggle('menu-open', isOpen);
  menuButton.setAttribute('aria-expanded', String(isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Cerrar menú' : 'Abrir menú');
  // Con el menú abierto, el resto de la página no recibe el foco.
  document.querySelectorAll('main, .footer, .whatsapp-float, .cookie-notice').forEach(element => { element.inert = isOpen; });
}
menuButton.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
document.querySelectorAll('.site-header a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !nav.classList.contains('open')) return;
  setMenu(false);
  menuButton.focus();
});
// Si se gira o agranda la pantalla, el menú pasa a su versión de escritorio.
matchMedia('(max-width: 680px)').addEventListener('change', () => setMenu(false));
document.querySelector('#year').textContent = new Date().getFullYear();

const form = document.querySelector('#contactForm');
const result = document.querySelector('#formResult');
const WHATSAPP = '50254580369';
// Correo que se ofrece si el envío del formulario falla. Debe coincidir con DESTINO en apps-script/Codigo.gs.
const EMAIL = 'joansrrhh@joansreclutamiento.com';
// Dirección de la aplicación web de Google Apps Script (apps-script/Codigo.gs). Si se deja vacía o falla, se ofrecen WhatsApp y correo.
const FORM_URL = 'https://script.google.com/macros/s/AKfycbx4C1vdHb4pt_e61We0RIcv6qcQWRyiPEvXkbppVdaOEH0WmHqx_tyyUAl7Osap5mZ7Ug/exec';
const CV_OPTION = 'Postulación de empleo / Enviar CV';
const cvHint = document.querySelector('#cvHint');
const messageLabel = document.querySelector('#messageLabel');
const defaultLabel = messageLabel?.textContent;

const cvField = document.querySelector('#cvField');
const cvInput = document.querySelector('#cv');
const submitLabel = document.querySelector('#submitLabel');
const MAX_CV_BYTES = 5 * 1024 * 1024; // El mismo límite está en apps-script/Codigo.gs.

// El CV solo se pide, y solo se envía, con la opción de postulación.
function updateService() {
  const isCv = form.elements.service.value === CV_OPTION;
  cvHint.hidden = !isCv;
  cvField.hidden = !isCv;
  cvInput.disabled = !isCv;
  messageLabel.textContent = isCv ? 'Puesto de interés y experiencia' : defaultLabel;
  submitLabel.textContent = isCv ? 'Enviar postulación' : 'Enviar consulta';
}

async function checkCv() {
  const file = cvInput.files[0];
  let problem = '';
  if (file) {
    if (file.size > MAX_CV_BYTES) problem = 'El archivo pesa más de 5 MB. Adjunte uno más liviano.';
    // Se revisa el contenido, no solo el nombre: un documento renombrado a .pdf no abriría.
    else if (!(await file.slice(0, 1024).text().catch(() => '')).includes('%PDF-')) problem = 'El archivo no es un PDF. Guárdelo como PDF y adjúntelo de nuevo.';
  }
  if (file !== cvInput.files[0]) return;
  cvInput.setCustomValidity(problem);
  if (problem) cvInput.reportValidity();
}

function readBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// Las páginas de servicio no tienen formulario.
if (form) {
  form.elements.service.addEventListener('change', updateService);
  cvInput.addEventListener('change', checkCv);
  // Al volver con el botón Atrás, el navegador puede restaurar la opción elegida.
  addEventListener('pageshow', updateService);
}

// Preselecciona el servicio al llegar con ?servicio=...
const SERVICE_OPTIONS = {
  reclutamiento: 'Reclutamiento y selección de personal',
  capacitacion: 'Capacitación y asesoría',
  oficinas: 'Limpieza de oficinas',
  casas: 'Limpieza de casas',
  cv: CV_OPTION
};
const requestedService = SERVICE_OPTIONS[new URLSearchParams(location.search).get('servicio')];
if (form && requestedService) {
  form.elements.service.value = requestedService;
  form.elements.service.dispatchEvent(new Event('change'));
}

async function sendEmail(data) {
  try {
    const cv = data.get('cv');
    // Sin cabecera JSON a propósito: Apps Script no admite la verificación previa (CORS) que esta provoca.
    const response = await fetch(FORM_URL, {
      method: 'POST',
      body: JSON.stringify({
        nombre: data.get('name'),
        correo: data.get('email'),
        servicio: data.get('service'),
        mensaje: data.get('message'),
        trampa: data.get('_honey'),
        cv: cv ? await readBase64(cv) : undefined
      }),
      // Un PDF puede tardar en subir con datos móviles.
      signal: AbortSignal.timeout(cv ? 120000 : 20000)
    });
    return response.ok && (await response.json()).ok === true;
  } catch {
    return false;
  }
}

form?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!cvInput.disabled) await checkCv();
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const isCv = data.get('service') === CV_OPTION;
  const message = `${isCv ? 'Postulación' : 'Consulta'} para JOANS RECLUTAMIENTO\n\nNombre: ${data.get('name')}\nCorreo: ${data.get('email')}\nServicio: ${data.get('service')}\nDetalle: ${data.get('message') || 'No especificado'}`;
  const subject = isCv ? `Postulación de empleo - ${data.get('name')}` : `Consulta - ${data.get('service')}`;
  result.hidden = false;
  if (FORM_URL) {
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    result.textContent = isCv ? 'Enviando su postulación y su CV…' : 'Enviando su consulta…';
    const sent = await sendEmail(data);
    button.disabled = false;
    if (sent) {
      form.reset();
      updateService();
      result.textContent = `¡Gracias! Recibimos su ${isCv ? 'postulación con su CV' : 'consulta'} y le responderemos al correo que nos indicó.`;
      return;
    }
  }
  result.textContent = isCv
    ? 'No pudimos enviar su postulación en este momento. Puede enviarla usted por uno de estos medios; recuerde adjuntar su CV:'
    : 'No pudimos enviar su consulta en este momento. Puede enviarla usted por uno de estos medios:';
  const preview = document.createElement('p');
  preview.textContent = message;
  result.appendChild(preview);
  const actions = document.createElement('div');
  actions.className = 'form-actions';
  const whatsappLink = document.createElement('a');
  whatsappLink.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`;
  whatsappLink.target = '_blank';
  whatsappLink.rel = 'noopener';
  whatsappLink.textContent = 'Enviar por WhatsApp';
  const emailLink = document.createElement('a');
  emailLink.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message.replace(/\n/g, '\r\n'))}`;
  emailLink.textContent = 'Enviar por correo';
  actions.append(whatsappLink, emailLink);
  const copyButton = document.createElement('button');
  copyButton.type = 'button';
  copyButton.textContent = 'Copiar texto';
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message);
      copyButton.textContent = 'Copiado ✓';
    } catch {
      const area = document.createElement('textarea');
      area.value = message;
      result.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
      copyButton.textContent = 'Copiado ✓';
    }
  });
  actions.appendChild(copyButton);
  result.appendChild(actions);
});

// Aparición suave de los bloques al desplazarse
if ('IntersectionObserver' in window) {
  const blocks = document.querySelectorAll('.section-pad .section-kicker, .section-pad h2, .intro-text, .values-row > div, .section-heading > p, .service-card, .statement > *, .process-lead, .process .btn, .step, .detail-grid > div, .detail-list li, .other-card, .contact-inner > *, .footer-contact > div');
  const observer = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach(({ target }, index) => {
      target.style.setProperty('--delay', `${Math.min(index, 5) * 0.09}s`);
      target.classList.add('in');
      observer.unobserve(target);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  blocks.forEach(block => {
    // Lo que ya está en pantalla no se oculta, para evitar parpadeos.
    if (block.getBoundingClientRect().top < innerHeight) return;
    block.classList.add('reveal');
    block.addEventListener('animationend', event => {
      if (event.target === block) block.classList.remove('reveal', 'in');
    });
    observer.observe(block);
  });
  // Con el teclado se puede llegar a un bloque aún oculto: mostrarlo de inmediato.
  document.addEventListener('focusin', event => event.target.closest('.reveal')?.classList.remove('reveal'));
}

// Aviso de cookies. El sitio no usa cookies de seguimiento: solo se recuerda que el aviso ya se cerró.
// Si se agregan herramientas de análisis o publicidad, hay que pedir autorización antes de cargarlas.
const NOTICE_KEY = 'joans-aviso-cookies';
function noticeClosed() {
  try {
    return localStorage.getItem(NOTICE_KEY) === 'visto';
  } catch {
    return false;
  }
}
if (!noticeClosed()) {
  const notice = document.createElement('section');
  notice.className = 'cookie-notice';
  notice.setAttribute('aria-label', 'Aviso de cookies');
  notice.innerHTML = '<p>Este sitio no usa cookies de publicidad ni de seguimiento. <a href="cookies.html">Política de cookies</a></p><button type="button" class="btn btn-light">Entendido</button>';
  notice.querySelector('button').addEventListener('click', () => {
    try {
      localStorage.setItem(NOTICE_KEY, 'visto');
    } catch {
      // Sin almacenamiento disponible, el aviso volverá a aparecer en la próxima página.
    }
    removeEventListener('resize', liftWhatsapp);
    notice.remove();
    document.documentElement.style.removeProperty('--aviso');
  });
  const liftWhatsapp = () => document.documentElement.style.setProperty('--aviso', `${notice.offsetHeight}px`);
  document.body.append(notice);
  liftWhatsapp();
  addEventListener('resize', liftWhatsapp);
  document.fonts?.ready.then(() => { if (notice.isConnected) liftWhatsapp(); });
}
