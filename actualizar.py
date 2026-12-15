"""Convierte el RDF-XML bilingüe publicado por la Xunta. Python 3.9 o posterior."""
from datetime import datetime, timezone, date
from pathlib import Path
from urllib.request import urlopen
import os
import json
import re
import sys
import xml.etree.ElementTree as ET

BASE = 'https://www.xunta.gal/'
OUTPUT = Path(__file__).resolve().parent / 'web' / 'catalogo.json'
SOURCE = 'https://abertos.xunta.gal/catalogo/administracion-publica/-/dataset/0035/guia-procedementos-servizos-xunta-galicia'
ATTR = '{http://www.w3.org/1999/02/22-rdf-syntax-ns#}resource'

def clean(text):
    return ' '.join((text or '').split()).strip(' .')

def read(lang, path=None):
    if path:
        raw = Path(path).read_bytes()
    else:
        with urlopen(BASE + ('es/' if lang=='es' else '') + 'eservizos/-/rdf/',timeout=60) as f:
            if not f.geturl().startswith(BASE):
                raise ValueError('Origen de datos inesperado')
            raw = f.read(12_000_001)
    if len(raw)>12_000_000 or b'<!DOCTYPE' in raw.upper():
        raise ValueError('RDF inesperado')
    root = ET.fromstring(raw)
    links = {e.find('{*}page').get(ATTR) for e in root.findall('{*}TramiteOnline') if e.find('{*}page') is not None}
    out = {}
    for p in root.findall('{*}Procedimiento'):
        field = lambda name: clean(p.findtext('{*}'+name))
        code = field('identifier')
        if not re.fullmatch('[A-Z]{2}[0-9]{3}[A-Z]',code) or code in out:
            raise ValueError('Código duplicado o desconocido')
        url = p.find('.//{*}page').get(ATTR)
        parts = re.fullmatch(r'https://sede\.xunta\.gal/detalle-procedemento\?codtram='+code+r'&ano=([0-9]{4})&numPubAno=([0-9]+)&lang='+lang, url)
        if not parts or not field('title'):
            raise ValueError('Estructura de ficha inesperada: '+code)
        year, pub = parts.groups()
        start, end = field('fechaInicio'), field('fechaFin')
        for d in (start, end):
            if d: date.fromisoformat(d)
        def tags(group):
            return list(dict.fromkeys(clean(i.text) for i in p.findall('{*}'+group+'/{*}Concept/{*}prefLabel') if clean(i.text) and '???' not in i.text))
        entry = 'https://sede.xunta.gal/presenta/novo/'+code+'_'+year+'_'+pub
        out[code] = dict(id=code, year=year, pub=pub, start=start,end=end, direct=entry in links,
                         info=dict(title=field('title'),topics=tags('subject'),audience=tags('audience')))
    return out

def main(es=None,gl=None):
    a,b = read('es',es),read('gl',gl)
    if set(a)!=set(b) or len(a)<500:
        raise ValueError('Descarga incompleta o ediciones distintas. Se conserva el catálogo anterior.')
    rows=[]
    for k,item in a.items():
        item['es']=item.pop('info')
        other=b[k]
        if (item['year'],item['pub'])!=(other['year'],other['pub']):
            raise ValueError('Las versiones no coinciden')
        item['gl']=other['info']
        item['direct']=item['direct'] and other['direct']
        rows.append(item)
    data = dict(date=datetime.now(timezone.utc).date().isoformat(),source=SOURCE,author='Xunta de Galicia',
                license='https://creativecommons.org/licenses/by-sa/4.0/',items=rows)
    tmp=OUTPUT.with_suffix('.tmp')
    tmp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    tmp.replace(OUTPUT)
    print(len(rows),'fichas,',sum(1 for r in rows if r['direct']),'enlaces directos al inicio oficial.' if os.environ.get('ATALLO_LANG')=='es' else 'ligazóns directas ao inicio oficial.')
if __name__=='__main__':
    main(*sys.argv[1:])
