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
      try { result = await window.sapiensly.lead.submit({email:value}); }
      catch (failure) { if (failure && failure.code === 'refused') return invalid(); throw failure; }
      if (!result || !result.ok) throw new Error();""")

home_js = module('home.js')
home_js = must(home_js, "photo.src='assets/'+img+'.webp';", "photo.src=A(img+'.webp');")
home_js = must(home_js, "next.src='assets/'+scenes[i+1][0]+'.webp'", "next.src=A(scenes[i+1][0]+'.webp')")
niubot_js = module('niubot/main.js')
niubot_js = must(niubot_js, "screen.src='../assets/'+src+'.webp';", "screen.src=A(src+'.webp');")

shared = waitlist_js + '\n' + module('mobile.js')
views_js = {
    'home': shared + module('forma.js') + module('dust.js') + module('ambient.js') + home_js,
    'niubot': shared + niubot_js,
}
css = {
    'home': ''.join(read(p) for p in ['home.css', 'mobile.css', 'light.css', 'waitlist.css']),
    'niubot': ''.join(read(p) for p in ['niubot/style.css', 'mobile.css', 'light.css', 'waitlist.css']),
}
bodies = {'home': body_of('niumans.html'), 'niubot': body_of('niubot.html')}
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

const urls = {{}};
await Promise.all(ASSETS.map(async n => {{ urls[n] = await bridge.assets.url('assets/' + n); }}));
const A = name => urls[name] || name;
const local = text => text.replace(/(?:\\.\\.\\/|\\/)?assets\\/([\\w.-]+)/g, (m, n) => urls[n] || m);

const template = document.getElementById('view-' + view);
document.title = TITLES[view];
document.body.innerHTML = local(template.innerHTML);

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
