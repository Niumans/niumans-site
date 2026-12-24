#!/usr/bin/env python3
"""Pack the Niumans site (home + NiuBot) into one Sapiensly component document.

The frame has no network: images, fonts and the PDF are component assets read
through `sapiensly.assets.url`, and the waitlist posts through
`sapiensly.lead.submit`. Each view boots on its own load; a link between the
two views records the target in `sapiensly.state` and reloads the frame.
"""
import re, sys, json, pathlib

src = pathlib.Path(sys.argv[1])          # the site checkout (…/Niumans)
out = pathlib.Path(sys.argv[2])          # the document to write
pub, views = src / 'public', src / 'views'

def read(p): return (pub / p).read_text(encoding='utf-8')

def must(text, old, new, count=1):
    assert text.count(old) == count, (old[:60], text.count(old))
    return text.replace(old, new)

waitlist_html = (views / 'waitlist.html').read_text(encoding='utf-8')

def body_of(name):
    html = (views / name).read_text(encoding='utf-8').replace('<!-- waitlist -->', waitlist_html)
    body = re.search(r'<body[^>]*>(.*)</body>', html, re.S).group(1)
    # Links between the two views stay inside the frame.
    body = body.replace('href="/niubot"', 'href="#/niubot"').replace('href="../"', 'href="#/"')
    return body

def module(path):
    js = read(path)
    js = re.sub(r'^import .*?;\s*$', '', js, flags=re.M)
    js = re.sub(r'^export function', 'function', js, flags=re.M)
    return js

# The waitlist answers through the landing's own lead door.
waitlist_js = module('waitlist.js')
waitlist_js = must(waitlist_js,
"""      const response = await fetch(form.action, {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email:value}),
        signal:controller.signal
      });
      if (response.status === 400) return invalid();
      if (!response.ok || !(await response.json()).ok) throw new Error();""",
"""      let result;
      try { result = await window.sapiensly.lead.submit({email:value, origen:'Lista de espera NiuBot'}); }
      catch (failure) { if (failure && failure.code === 'refused') return invalid(); throw failure; }
      if (!result || !result.ok) throw new Error();""")

home_js = module('home.js')
niubot_js = module('niubot/main.js')
niubot_js = must(niubot_js, "screen.src='../assets/'+src+'.webp';", "screen.src=A(src+'.webp');")

# «Escríbenos» opened a mail draft; the frame cannot open a mail app, so each
# view's contact dialog is a form whose message lands in the app as a lead.
home_js = must(home_js, "function draft(){$('#draft').href='mailto:hola@niumans.ai?subject='+encodeURIComponent(topic.value)}\ntopic.onchange=draft;\n", "")
home_js = must(home_js, "el.onclick=()=>{resetCopy();draft();openDialog(contact)}", "el.onclick=()=>{resetCopy();openDialog(contact)}")
home_js = must(home_js, "resetCopy();draft();scrollMenu();", "resetCopy();scrollMenu();")
home_js += "\nmountContact(contact,topic,t,()=>topic.value);\n"
niubot_js = must(niubot_js, """function draft(){
  const subject=topic.selectedOptions[0].textContent;
  const body='Hola, equipo de Niumans.\\n\\n'+topic.value+'\\n\\n';
  find('#mailto').href='mailto:'+address+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}
topic.addEventListener('change',draft);
""", "")
niubot_js = must(niubot_js, """btn.addEventListener('click',()=>{
  draft();
  contact.showModal();""", """btn.addEventListener('click',()=>{
  contact.showModal();""")
niubot_js += "\nmountContact(contact,topic,(es)=>es,()=>topic.selectedOptions[0].textContent);\n"

contact_js = r"""
function mountContact(dialog,topic,t,topicLabel){
 const $$=s=>dialog.querySelector(s);
 const sent=$$('.contact-sent'),form=$$('.contact-form'),error=$$('.contact-error'),submit=$$('.contact-submit');
 const who=$$('[name=nombre]'),mail=$$('[name=email]'),note=$$('[name=mensaje]'),done=$$('.contact-done');
 let pending=false;
 const clear=()=>{error.textContent='';[mail,note].forEach(el=>el.removeAttribute('aria-invalid'))};
 const fail=(el,es,en)=>{if(el){el.setAttribute('aria-invalid','true');el.focus()}error.textContent=t(es,en)};
 const label=()=>{submit.lastChild.textContent=pending?t('Enviando…','Sending…'):t('Enviar mensaje','Send message');
  who.placeholder=t('Tu nombre','Your name');mail.placeholder=t('nombre@ejemplo.com','name@example.com');
  note.placeholder=t('¿En qué podemos ayudarte?','How can we help?')};
 [mail,note].forEach(el=>el.addEventListener('input',clear));
 dialog.addEventListener('close',()=>{clear();if(!sent.hidden){sent.hidden=true;form.hidden=false}});
 document.querySelectorAll('[data-contact],[data-lang]').forEach(b=>b.addEventListener('click',label));
 done.onclick=()=>dialog.close();
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(pending)return;
  const email=mail.value.trim(),message=note.value.trim();
  if(!mail.validity.valid||!/@[^@]+\.[^@]+$/.test(email))return fail(mail,'Escribe un correo válido, por ejemplo, ana@ejemplo.com.','Enter a valid email address, like alex@example.com.');
  if(!message)return fail(note,'Cuéntanos en qué podemos ayudarte.','Tell us how we can help.');
  clear();pending=true;label();
  try{
   const r=await window.sapiensly.lead.submit({email,nombre:who.value.trim(),tema:topicLabel(),mensaje:message,origen:'Contacto'});
   if(!r||!r.ok)throw new Error();
   form.reset();form.hidden=true;sent.hidden=false;done.focus({preventScroll:true});
  }catch(failure){
   if(failure&&failure.code==='refused')fail(mail,'Revisa tu correo y vuelve a intentarlo.','Check your email and try again.');
   else fail(null,'No pudimos enviar tu mensaje. Vuelve a intentarlo.','We couldn’t send your message. Please try again.');
  }finally{pending=false;label()}
 });
 label();
}
"""

shared = waitlist_js + '\n' + module('mobile.js') + contact_js
views_js = {
    'home': shared + module('forma.js') + module('dust.js') + module('ambient.js') + home_js,
    'niubot': shared + niubot_js,
}
css = {
    'home': ''.join(read(p) for p in ['home.css', 'mobile.css', 'light.css', 'waitlist.css']),
    'niubot': ''.join(read(p) for p in ['niubot/style.css', 'mobile.css', 'light.css', 'waitlist.css']),
}
bodies = {'home': body_of('niumans.html'), 'niubot': body_of('niubot.html')}

def contact_form(button, icon, en):
    """The fields, the error line, the send button and the thank-you state."""
    e = (lambda text: f' data-en="{text}"') if en else (lambda text: '')
    return ('<div class="pair"><div><label for="contact-name"' + e('Name') + '>Nombre</label>'
        '<input id="contact-name" name="nombre" autocomplete="name" maxlength="120"></div>'
        '<div><label for="contact-email"' + e('Email') + '>Correo</label>'
        '<input id="contact-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="254" required></div></div>'
        '<label for="contact-message"' + e('Message') + '>Mensaje</label>'
        '<textarea id="contact-message" name="mensaje" rows="4" maxlength="2000" required></textarea>'
        '<p class="contact-error" role="alert"></p>'
        f'<button type="submit" class="{button} contact-submit"><svg aria-hidden="true"><use href="{icon}"/></svg><span>Enviar mensaje</span></button></form>'
        '<div class="contact-sent" hidden><p' + e('Thank you. Your message reached the Niumans team; we’ll reply by email soon.') + '>Gracias. Tu mensaje llegó al equipo de Niumans; te responderemos por correo muy pronto.</p>'
        f'<button type="button" class="{button} contact-done"' + e('Done') + '>Listo</button></div>')

def contact_css(dialog, line):
    d = dialog
    return (f'{d} label{{margin:18px 0 7px}}{d} .select,{d} .choose{{margin:0}}'
        f'{d} input,{d} textarea{{display:block;width:100%;padding:14px 18px;border-radius:12px;border:1px solid {line};background:#fff;font:inherit;color:inherit}}'
        f'{d} textarea{{resize:vertical;min-height:112px}}'
        f'{d} [aria-invalid]{{border-color:#b33326;outline-color:#ec664f2e}}'
        f'{d} .pair{{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}}'
        f'{d} .contact-error{{font-size:.9375rem;color:#a63223;margin:10px 0 0}}{d} .contact-error:empty{{display:none}}'
        f'{d} .contact-submit,{d} .contact-done{{width:100%;margin-top:22px;justify-content:center;gap:8px}}'
        f'{d} .contact-sent p{{margin:16px 0 0}}'
        f'@media (max-width:640px){{{d} .pair{{grid-template-columns:1fr}}{d} label{{margin-top:14px}}}}')

bodies['home'] = must(bodies['home'],
 '<p data-en="Choose a subject to start an email to the Niumans team.">Elige el tema para preparar tu correo al equipo de Niumans.</p>',
 '<form class="contact-form" novalidate><p data-en="Tell us who you are and how we can help. We’ll reply by email.">Cuéntanos quién eres y en qué podemos ayudarte. Te responderemos por correo.</p>')
bodies['home'] = must(bodies['home'],
 '<a class="pill ink" id="draft" href="mailto:hola@niumans.ai"><svg aria-hidden="true"><use href="#mail"/></svg><span data-en="Open my email app">Abrir mi correo</span></a>',
 contact_form('pill ink', '#mail', True))
bodies['niubot'] = must(bodies['niubot'],
 '<p>Elige un tema para preparar tu correo al equipo de Niumans.</p>',
 '<form class="contact-form" novalidate><p>Cuéntanos quién eres y en qué podemos ayudarte. Te responderemos por correo.</p>')
bodies['niubot'] = must(bodies['niubot'],
 '<a class="pill primary send" id="mailto" href="mailto:hola@niumans.ai"><svg aria-hidden="true"><use href="#envelope"/></svg>Abrir mi correo</a>',
 contact_form('pill primary send', '#envelope', False))
css['home'] += contact_css('#contact', '#8a9fa1')
css['niubot'] += contact_css('#contacto', '#98aeab')
titles = {'home': 'Niumans — Inteligencia que cuida.', 'niubot': 'NiuBot — Niumans'}

assets = sorted(p.name for p in (pub / 'assets').iterdir()
                if p.suffix in {'.webp', '.svg', '.woff2'})

templates = ''.join(
    f'<template id="view-{v}"><style>{css[v]}</style>{bodies[v]}</template>\n' for v in ['home', 'niubot'])
scripts = ''.join(
    f'VIEWS.{v} = async function(A){{\n{views_js[v]}\n}};\n' for v in ['home', 'niubot'])

doc = f"""<!doctype html>
<html lang="es-MX">
<head>
<meta charset="UTF-8">
<style id="boot">html,body{{background:#020d10}}</style>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Niumans</title>
<script type="application/json" id="sapiensly-props">{{"view": {{"type": "string", "enum": ["home", "niubot"], "default": "home", "label": "Página", "description": "La página que abre el sitio: la portada de Niumans o NiuBot."}}}}</script>
</head>
<body id="inicio">
{templates}
<script type="module">
const ASSETS = {json.dumps(assets)};
const PDF = 'https://raw.githubusercontent.com/Niumans/niumans-site/main/public/assets/niumans.pdf';
const TITLES = {json.dumps(titles, ensure_ascii=False)};
const VIEWS = {{}};
{scripts}
const bridge = window.sapiensly;
await bridge.ready;
// A link to the other view is followed on the next load, once.
const asked = bridge.state.get('niumans.view', null);
if (asked) bridge.state.set('niumans.view', null);
const view = VIEWS[asked] ? asked : ((bridge.props && VIEWS[bridge.props.view]) ? bridge.props.view : 'home');

// Until the view is drawn the frame wears its hero's colour, never white.
const boot = document.getElementById('boot');
if (view === 'niubot') boot.textContent = 'html,body{{background:#f8f1e9}}';

const urls = {{}};
await Promise.all(ASSETS.map(async n => {{ urls[n] = await bridge.assets.url('assets/' + n); }}));
const A = name => urls[name] || name;
const local = text => text.replace(/(?:\\.\\.\\/|\\/)?assets\\/([\\w.-]+)/g, (m, n) => urls[n] || m);

const template = document.getElementById('view-' + view);
document.title = TITLES[view];
document.body.innerHTML = local(template.innerHTML);
boot.remove();

document.addEventListener('click', event => {{
  const link = event.target.closest('a[href^="#/"]');
  if (!link) return;
  event.preventDefault();
  bridge.state.set('niumans.view', link.getAttribute('href') === '#/niubot' ? 'niubot' : 'home');
  location.reload();
}});

await VIEWS[view](A);

// The brand book is past the size a component file may be: it opens from
// the site's repository in a new tab.
document.querySelectorAll('a[download]').forEach(a => {{
  a.href = PDF;
  a.target = '_blank';
  a.rel = 'noopener';
}});
</script>
</body>
</html>
"""
out.write_text(doc, encoding='utf-8')
print(out, len(doc.encode()), 'bytes;', len(assets), 'assets')
