function makeDialog({ title, message, action }) {
  if (typeof HTMLDialogElement === 'undefined' || !document.body) return null;
  const dialog = document.createElement('dialog');
  if (typeof dialog.showModal !== 'function') return null;
  dialog.className = 'game-glass-dialog';
  dialog.setAttribute('aria-labelledby', 'game-dialog-title');
  dialog.setAttribute('aria-describedby', 'game-dialog-text');
  dialog.innerHTML = '<h2 id="game-dialog-title"></h2><p id="game-dialog-text"></p><form method="dialog"></form>';
  dialog.querySelector('h2').textContent = title;
  dialog.querySelector('p').textContent = message;
  const form = dialog.querySelector('form');
  if (action) form.append(dialogButton('Vazgeç', 'cancel', true));
  form.append(dialogButton(action ?? 'Tamam', 'accept', !action));
  return dialog;
}

function dialogButton(label, value, focus) {
  const button = document.createElement('button');
  button.type = 'submit';
  button.value = value;
  button.textContent = label;
  button.autofocus = focus;
  if (value === 'cancel') button.className = 'secondary';
  return button;
}

function presentDialog(dialog, onClose) {
  // Keep one decision active, even when an underlying screen redraws.
  if (document.querySelector('.game-glass-dialog[open]')) return onClose(false);
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose(dialog.returnValue === 'accept');
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

export function confirmGameDialog({ title, message, action = 'Onayla', fallbackMessage = message }, onAccept, onCancel = () => false) {
  const dialog = makeDialog({ title, message, action });
  if (!dialog) return confirm(fallbackMessage) ? onAccept() : onCancel();
  presentDialog(dialog, accepted => accepted ? onAccept() : onCancel());
}

export function askGameDialog(options) {
  return new Promise(resolve => confirmGameDialog(options, () => resolve(true), () => resolve(false)));
}

export function showGameNotice(message, title = 'FootSteps') {
  const dialog = makeDialog({ title, message });
  if (!dialog) return alert(message);
  presentDialog(dialog, () => {});
}
