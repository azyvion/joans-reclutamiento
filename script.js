const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');
function setMenu(isOpen) {
  nav.classList.toggle('open', isOpen);
  document.documentElement.classList.toggle('menu-open', isOpen);
  menuButton.setAttribute('aria-expanded', String(isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Cerrar menú' : 'Abrir menú');
  // Con el menú abierto, el resto de la página no recibe el foco.
  document.querySelectorAll('main, .footer, .whatsapp-float').forEach(element => { element.inert = isOpen; });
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
// Correo provisional del formulario mientras el sitio no sea la versión definitiva.
const EMAIL = 'ceo@azyvion.com';
// Dirección de la aplicación web de Google Apps Script (apps-script/Codigo.gs). Si se deja vacía, se ofrecen WhatsApp y correo.
const FORM_URL = 'https://script.google.com/macros/s/AKfycbx4C1vdHb4pt_e61We0RIcv6qcQWRyiPEvXkbppVdaOEH0WmHqx_tyyUAl7Osap5mZ7Ug/exec';
const CV_OPTION = 'Postulación de empleo / Enviar CV';
const cvHint = document.querySelector('#cvHint');
const messageLabel = document.querySelector('#messageLabel');
const defaultLabel = messageLabel?.textContent;

// Las páginas de servicio no tienen formulario.
form?.elements.service.addEventListener('change', event => {
  const isCv = event.target.value === CV_OPTION;
  cvHint.hidden = !isCv;
  messageLabel.textContent = isCv ? 'Puesto de interés y experiencia' : defaultLabel;
});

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
    // Sin cabecera JSON a propósito: Apps Script no admite la verificación previa (CORS) que esta provoca.
    const response = await fetch(FORM_URL, {
      method: 'POST',
      body: JSON.stringify({
        nombre: data.get('name'),
        correo: data.get('email'),
        servicio: data.get('service'),
        mensaje: data.get('message'),
        trampa: data.get('_honey')
      }),
      signal: AbortSignal.timeout(20000)
    });
    return response.ok && (await response.json()).ok === true;
  } catch {
    return false;
  }
}

form?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const isCv = data.get('service') === CV_OPTION;
  const message = `${isCv ? 'Postulación' : 'Consulta'} para JOANS RECLUTAMIENTO\n\nNombre: ${data.get('name')}\nCorreo: ${data.get('email')}\nServicio: ${data.get('service')}\nDetalle: ${data.get('message') || 'No especificado'}`;
  const subject = isCv ? `Postulación de empleo - ${data.get('name')}` : `Consulta - ${data.get('service')}`;
  result.hidden = false;
  // Las postulaciones llevan un CV adjunto, así que se envían desde WhatsApp o el correo del visitante.
  if (!isCv && FORM_URL) {
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    result.textContent = 'Enviando su consulta…';
    const sent = await sendEmail(data);
    button.disabled = false;
    if (sent) {
      form.reset();
      result.textContent = '¡Gracias! Recibimos su consulta y le responderemos al correo que nos indicó.';
      return;
    }
  }
  result.textContent = isCv
    ? 'Su postulación está lista. Elija cómo enviarla y adjunte su CV antes de enviar:'
    : FORM_URL
      ? 'No pudimos enviar su consulta en este momento. Puede enviarla usted por uno de estos medios:'
      : 'Su consulta está lista. Elija cómo enviarla:';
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
