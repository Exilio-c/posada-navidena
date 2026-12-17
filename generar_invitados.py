"""Crea una página propia para cada invitado de invitados.csv.

Uso:  python generar_invitados.py
Cada invitado queda en su carpeta, por ejemplo  susi/index.html  ->  .../posada-navidena/susi/
Vuelve a ejecutarlo cada vez que cambies index.html o la lista de invitados.
"""
import csv, html, json, re, shutil, unicodedata
from pathlib import Path

RAIZ = Path(__file__).parent
SITIO = 'https://exilio-c.github.io/posada-navidena/'
MARCA = '.invitado'  # archivo que marca las carpetas creadas por este script


def slug(nombre):
    t = unicodedata.normalize('NFKD', nombre).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


def pagina(base, nombre, pases):
    s = base.replace('href="css/', 'href="../css/').replace('src="js/', 'src="../js/')
    titulo = f'{nombre}: te invitamos a nuestra Posada Navideña'
    s = re.sub(r'<title>.*?</title>', f'<title>{html.escape(titulo)}</title>', s, count=1)
    s = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + html.escape(titulo), s, count=1)
    datos = {'nombre': nombre, 'pases': pases} if pases else {'nombre': nombre, 'abierto': True}
    datos = json.dumps(datos, ensure_ascii=False)
    return s.replace('<script src="../js/config.js">', f'<script>window.INVITADO = {datos};</script>\n  <script src="../js/config.js">', 1)


base = (RAIZ / 'index.html').read_text(encoding='utf-8')

# Quita las carpetas generadas antes (solo las marcadas), para no dejar invitados viejos
for marca in RAIZ.glob(f'*/{MARCA}'):
    shutil.rmtree(marca.parent)

enlaces = [f'Enlace general, sin nombre (escriben su nombre y cuántos vienen): {SITIO}', '']
with open(RAIZ / 'invitados.csv', encoding='utf-8-sig', newline='') as f:
    for fila in csv.DictReader(f):
        nombre = (fila.get('nombre') or '').strip()
        if not nombre:
            continue
        texto = (fila.get('pases') or '').strip()
        pases = int(texto) if texto.isdigit() else None  # vacío = no sabemos cuántos vienen
        carpeta = RAIZ / slug(nombre)
        carpeta.mkdir(exist_ok=True)
        (carpeta / 'index.html').write_text(pagina(base, nombre, pases), encoding='utf-8', newline='\n')
        (carpeta / MARCA).write_text('Carpeta creada por generar_invitados.py\n', encoding='utf-8')
        enlaces.append(f'{nombre} ({pases or "ellos eligen cuántos"}): {SITIO}{slug(nombre)}/')

(RAIZ / 'enlaces.txt').write_text('\n'.join(enlaces) + '\n', encoding='utf-8')
print('\n'.join(enlaces))
