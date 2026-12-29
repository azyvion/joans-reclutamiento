const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');
menuButton.addEventListener('click', () => {
  const isOpen = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Cerrar menú' : 'Abrir menú');
});
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Abrir menú');
}));
document.querySelector('#year').textContent = new Date().getFullYear();

const form = document.querySelector('#contactForm');
const result = document.querySelector('#formResult');
const WHATSAPP = '50254580369';
const EMAIL = 'joansrrhh@joansreclutamiento.com';
const CV_OPTION = 'Postulación de empleo / Enviar CV';
const cvHint = document.querySelector('#cvHint');
const messageLabel = document.querySelector('#messageLabel');
const defaultLabel = messageLabel.textContent;

form.elements.service.addEventListener('change', event => {
  const isCv = event.target.value === CV_OPTION;
  cvHint.hidden = !isCv;
  messageLabel.textContent = isCv ? 'Puesto de interés y experiencia' : defaultLabel;
});

form.addEventListener('submit', event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const isCv = data.get('service') === CV_OPTION;
  const message = `${isCv ? 'Postulación' : 'Consulta'} para JOANS RECLUTAMIENTO\n\nNombre: ${data.get('name')}\nCorreo: ${data.get('email')}\nServicio: ${data.get('service')}\nDetalle: ${data.get('message') || 'No especificado'}`;
  result.hidden = false;
  result.textContent = isCv
    ? 'Su postulación está lista. Elija cómo enviarla y adjunte su CV antes de enviar:'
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
  const subject = isCv ? `Postulación de empleo - ${data.get('name')}` : `Consulta - ${data.get('service')}`;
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
