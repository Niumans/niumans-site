// Shared between the bilingual company page and the product page.
export function initWaitlist(open = dialog => dialog.showModal()){
  const dialog = document.getElementById('waitlist');
  const form = dialog.querySelector('form');
  const email = form.elements.namedItem('email');
  const submit = form.querySelector('button');
  const error = dialog.querySelector('#wait-error');
  const done = dialog.querySelector('#wait-done');
  const title = dialog.querySelector('#wait-title span');
  const lang = (es,en) => document.documentElement.lang === 'en' ? en : es;
  let pending = false;
  let registered = false;

  function update(){
    form.hidden = registered;
    done.hidden = !registered;
    title.textContent = registered
      ? lang('Ya estás en la lista','You’re on the list')
      : lang('Lista de espera','Waitlist');
    email.placeholder = lang('nombre@ejemplo.com','name@example.com');
    submit.textContent = pending
      ? lang('Guardando…','Saving…')
      : lang('Anotarme en la lista de espera','Join the waitlist');
    submit.disabled = pending;
    email.readOnly = pending;
  }
  for(const button of document.querySelectorAll('[data-waitlist]')){
    button.addEventListener('click', () => {
      update();
      open(dialog);
      (registered ? done : email).focus({preventScroll:true});
    });
  }
  done.onclick = () => dialog.close();
  function clearError(){
    error.textContent = '';
    email.removeAttribute('aria-invalid');
  }
  dialog.addEventListener('close',clearError);
  email.addEventListener('input',clearError);
  function invalid(){
    email.setAttribute('aria-invalid','true');
    error.textContent = lang('Escribe un correo válido, por ejemplo, ana@ejemplo.com.','Enter a valid email address, like alex@example.com.');
    email.focus();
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if(pending || registered) return;
    const value = email.value.trim();
    if (!email.validity.valid || !/@[^@]+\.[^@]+$/.test(value)) return invalid();
    clearError();
    pending = true;
    update();
    const controller = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),12000);
    try {
      const response = await fetch(form.action, {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email:value}),
        signal:controller.signal
      });
      if (response.status === 400) return invalid();
      if (!response.ok || !(await response.json()).ok) throw new Error();
      registered = true;
      form.reset();
    } catch {
      error.textContent = lang('No pudimos confirmar tu registro. Vuelve a intentarlo.','We couldn’t confirm your signup. Please try again.');
    } finally {
      clearTimeout(timeout);
      pending = false;
      update();
      if(registered && dialog.open){
        dialog.querySelector('#wait-title').focus({preventScroll:true});
      }
    }
  });
}
