"""Índice público de convocatorias pechadas. Executar con python -m scripts.arquivo.

A guía amosa a última convocatoria de cada código. Só se conservan as
referencias, os títulos e os prazos, nunca formularios nin vías de inicio.
"""
import argparse
from datetime import datetime, timezone
import gzip
import json
from pathlib import Path
import time
from urllib.parse import urlencode

from actualizar import encode, madrid_day
from scripts import aperturas, documentos, servizos


class Listaxe(aperturas.Resultados):
    def __init__(self,lang):
        super().__init__(lang)
        self.row = None
        self.capture = ''
        self.parts = []

    def engadir(self,ref):
        super().engadir(ref)
        self.row = ref

    def handle_starttag(self,tag,attrs):
        super().handle_starttag(tag,attrs)
        if not self.row:
            return
        classes = (dict(attrs).get('class') or '').split()
        if tag == 'div' and 'contedor__ext__titulo' in classes:
            self.capture,self.parts = tag,[]
        if tag == 'span' and 'days-range' in classes:
            self.row['closed'] = 'plazoCerrado' in classes
            self.capture,self.parts = tag,[]

    def handle_data(self,text):
        super().handle_data(text)
        if self.capture:
            self.parts.append(text)

    def handle_endtag(self,tag):
        super().handle_endtag(tag)
        if not self.row or self.capture != tag:
            return
        text = ' '.join(''.join(self.parts).split())
        self.capture = ''
        if tag == 'div':
            self.row['title'] = text.strip(' .')
        elif tag == 'span':
            self.row['dates'] = documentos.intervalo(text) or dict(start='',end='')
            self.row = None


def combinar(es,gl,actuais):
    rows = []
    for code,info in es.items():
        if code in actuais or not info.get('closed'):
            continue
        other = gl.get(code)
        if not other or any(other.get(k) != info.get(k) for k in ('year','pub','closed','dates')):
            continue
        if not all(r.get('title') and len(r['title']) <= 1000 for r in (info,other)):
            continue
        dates = info['dates']
        servizos.check_dates(dates['start'],dates['end'])
        rows.append(dict(id=code,year=info['year'],pub=info['pub'],es={'title':info['title']},
                         gl={'title':other['title']},**dates))
    return sorted(rows,key=lambda r:r['id'])


def indice(actuais,ler):
    langs = dict(es={},gl={})
    n,total = 1,1
    while n <= total:
        total,rows = aperturas.paxina(ler('es',n),n,Listaxe('es'))
        langs['es'].update(rows)
        if any(c not in actuais for c in rows):
            _,pares = aperturas.paxina(ler('gl',n),n,Listaxe('gl'))
            langs['gl'].update(pares)
        n += 1
    return combinar(langs['es'],langs['gl'],actuais)


def main(path,carpeta=None):
    raw = json.loads((documentos.WEB/'catalogo.json').read_bytes())
    actuais = {r['id'] for r in raw['items']}
    last = -1
    def ler(lang,n):
        nonlocal last
        if carpeta:
            return gzip.decompress((carpeta/f'todo-{lang}-{n}.html.gz').read_bytes())
        time.sleep(max(0,last+1-time.monotonic()))
        last = time.monotonic()
        query = urlencode(dict(pax=n,orden=2,termo=''))
        return aperturas.descargar(f'{documentos.SEDE}/{lang}/guia-de-procedementos-e-servizos?{query}',12)
    rows = indice(actuais,ler)
    old = json.loads(path.read_bytes())['items'] if path.is_file() else []
    if not rows or len(rows) < len(old)*0.90:
        raise ValueError('Listaxe incompleta. Mantense o arquivo anterior.')
    data = dict(date=madrid_day(datetime.now(timezone.utc)),source=aperturas.GUIA,items=rows)
    with servizos.writer(path.parent):
        tmp = path.with_suffix('.json.tmp')
        try:
            tmp.write_bytes(encode(data))
            tmp.replace(path)
        finally:
            tmp.unlink(missing_ok=True)
    print(len(rows),'convocatorias pechadas')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--carpeta',type=Path,help='Páxinas da guía en todo-IDIOMA-N.html.gz')
    parser.add_argument('--output',type=Path,default=documentos.WEB/'arquivo.json')
    args = parser.parse_args()
    main(args.output,args.carpeta)
