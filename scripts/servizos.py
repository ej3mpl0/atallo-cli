"""Xera os metadatos complementarios de Atallo dende a Guía de procedementos.

Python 3.9+. Sen dependencias. Só dúas peticións de lectura ao catálogo público.
  python3 scripts/servizos.py --output web/servizos.json --catalog web/catalogo.json
  python3 scripts/servizos.py --gl catalogo.xml --es catalogo-es.xml --output servizos.json
Fonte: Xunta de Galicia, Guía de procedementos e servizos. CC BY-SA 4.0.
https://abertos.xunta.gal/catalogo/administracion-publica/-/dataset/0035/guia-procedementos-servizos-xunta-galicia
https://creativecommons.org/licenses/by-sa/4.0/
"""
import argparse
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.request import urlopen
import json
import re
from xml.etree import ElementTree as ET

ORIGIN = 'https://www.xunta.gal/'
SEDE = 'https://sede.xunta.gal/'
ANNEX = SEDE + 'doc-invia/rest/anexos/'
RDF = '{http://www.w3.org/1999/02/22-rdf-syntax-ns#}'
CODE = re.compile(r'[A-Z]{2}[0-9]{3}[A-Z]')
# Unicamente portais HTTPS referenciados na guía, sen reescribir ligazóns HTTP.
SERVICES = frozenset("""
rexel.sergas.gal ovt.atriga.gal ovgan.xunta.gal www.edu.xunta.gal corweb2020.xunta.gal
xorfor.xunta.gal oficinadotransporte.xunta.gal rexistrogaleguidade.xunta.gal regiac.xunta.gal
provex.xunta.gal sipmar.xunta.gal sede.transportes.gob.es www.bonosactivacomercio.gal
www.igape.gal sitegal.xunta.gal emprego.xunta.es xeaga.xunta.gal proteccioncivil.xunta.gal
appsinega.xunta.gal reclamacionsconsumo.xunta.gal oeitss.mites.gob.es corpu.xunta.gal
reimon.xunta.gal sefprov.cixtec.es expinterweb.mites.gob.es gaia.xunta.es queimasweb.xunta.gal
""".split())
# Directorio Oficial da Xunta, https://dirof.xunta.gal/diroficial/v2/unidades/<DIR3>
# Na edición de 14/12/2026 a guía inclúe etiquetas sen traducir nalgunhas fichas.
# Usamos a denominación oficial en galego e a súa tradución para a interface en castelán.
DIR3 = {
    'A12048934': ('Consellería de Medio Ambiente e Cambio Climático', 'Consellería de Medio Ambiente y Cambio Climático'),
    'A12048946': ('Consellería de Economía e Industria', 'Consellería de Economía e Industria'),
    'A12048912': ('Consellería de Presidencia, Xustiza e Deportes', 'Consellería de Presidencia, Justicia y Deportes'),
    'A12048952': ('Consellería de Emprego, Comercio e Emigración', 'Consellería de Empleo, Comercio y Emigración'),
    'A12048932': ('Consellería de Vivenda e Planificación de Infraestruturas', 'Consellería de Vivienda y Planificación de Infraestructuras'),
    'A12048956': ('Consellería de Política Social e Igualdade', 'Consellería de Política Social e Igualdad'),
    'A12049003': ('Consellería de Cultura, Lingua e Xuventude', 'Consellería de Cultura, Lengua y Juventud'),
    'A12049012': ('Consellería de Educación, Ciencia, Universidades e Formación Profesional', 'Consellería de Educación, Ciencia, Universidades y Formación Profesional'),
    'A12002994': ('Comunidade Autónoma de Galicia', 'Comunidad Autónoma de Galicia'),
    'A12002996': ('Consellería de Facenda e Administración Pública', 'Consellería de Hacienda y Administración Pública'),
    'A12010201': ('Presidencia da Xunta de Galicia', 'Presidencia de la Xunta de Galicia'),
}
ALIAS = {
    'Consellería de Facenda':'A12002996', 'Consellería de Hacienda':'A12002996',
    'A Presidencia da Xunta':'A12010201', 'La Presidencia de la Xunta':'A12010201'
}

# Alternativas HTTPS confirmadas expresamente polos xestores. Só se aplican
# ás edicións indicadas cando a ligazón publicada no RDF aínda usa HTTP.
# https://www.inega.gal/es/eficiencia-energetica/certificacion-energetica-de-edificios
# https://rexistrogaleguidade.xunta.gal/Solicitudes/Alta.aspx (PR940A e PR940C)
# https://sede.xunta.gal/gl/detalle-procedemento?codtram=IG414B&ano=2026&numPubAno=1
# https://sede.xunta.gal/gl/detalle-procedemento?codtram=IG534D&ano=2026&numPubAno=1
OFFICIAL_HTTPS = {
    ('IN413C','2020','1'):'https://appsinega.xunta.es/rgeee/web/altaValUsu.php',
    ('IN413D','2020','1'):'https://appsinega.xunta.es/rgeee/web/altaValUsu.php',
    ('PR940A','2014','1'):'https://rexistrogaleguidade.xunta.gal/Solicitudes/Alta.aspx',
    ('PR940C','2014','1'):'https://rexistrogaleguidade.xunta.gal/Solicitudes/Alta.aspx',
    ('IG414B','2026','1'):'https://spiga-sede.igape.es/',
    ('IG534D','2026','1'):'https://spiga-sede.igape.es/',
}

def agency(label, lang):
    match = re.fullmatch(r'\?\?\? label\.procedementos\.conselleria\.(A[0-9]+) \?\?\?', label)
    key = match[1] if match else ALIAS.get(label)
    if key in DIR3:
        return DIR3[key][0 if lang == 'gl' else 1]
    return '' if '???' in label else label

def guide_url(lang, code, year, pub, title):
    # Ligazón «en formato PDF» das fichas. Contén a guía, non a solicitude.
    query = urlencode(dict(p_p_id='mimetypeportlet_WAR_opencmsportlet', p_p_lifecycle=2,
        p_p_state='normal', p_p_mode='view', p_p_content_type='pdf',
        codtram=code, ano=year, numPubAno=pub, idioma=lang, titulo=title))
    return f'{SEDE}{lang}/downloadpdf?{query}'

def load_xml(lang, path):
    if path:
        raw = path.read_bytes()
    else:
        source = ORIGIN + ('es/' if lang == 'es' else '') + 'eservizos/-/rdf/'
        with urlopen(source,timeout=60) as response:
            if not response.geturl().startswith(ORIGIN):
                raise ValueError('Orixe inesperada')
            raw = response.read(12_000_001)
    if len(raw) > 12_000_000 or b'<!DOCTYPE' in raw.upper():
        raise ValueError('RDF inesperado')
    return ET.fromstring(raw)

def text(p, selector):
    return ' '.join((p.findtext(selector) or '').split())

def prop(row, selector):
    e = row.find(selector)
    return e.get(RDF+'resource', '') if e is not None else ''

def read(lang, path):
    xml = load_xml(lang, path)
    result = {}
    refs = set()
    for p in xml.findall('{*}Procedimiento'):
        code = text(p,'{*}identifier')
        if not CODE.fullmatch(code) or code in result or p.get(RDF+'about') != '#Proc_'+code:
            raise ValueError('Código incorrecto, baleiro ou duplicado')
        href = prop(p,'{*}enlaceSolicitud/{*}EnlaceSolicitud/{*}page')
        v = re.fullmatch(r'https://sede\.xunta\.gal/detalle-procedemento\?codtram='+code+r'&ano=([0-9]{4})&numPubAno=([0-9]+)&lang='+lang,href)
        title = text(p,'{*}title')
        if not v or not title:
            raise ValueError('Ficha sen datos ou con URL inesperado: '+code)
        year, pub = v.groups()
        kind = text(p,'{*}type/{*}Service/{*}title')
        label = text(p,'{*}organoGestion/{*}OrganizationalUnit/{*}title')
        info = dict(type='' if '???' in kind else kind,
                    agency=agency(label, lang),serviceUrl='',formUrl='',
                    guideUrl=guide_url(lang,code,year,pub,title))
        result[code] = dict(year=year,pub=pub,paper=False,info=info)
        refs.update((code,e.get(RDF+'resource')) for e in p.findall('{*}tramite'))
    for tag in ('TramiteOnline','TramitePresencial'):
        for t in xml.findall('{*}'+tag):
            k = prop(t,'{*}procedimiento').removeprefix('#Proc_')
            if k not in result or (k,t.get(RDF+'about')) not in refs:
                continue
            url = prop(t,'{*}page')
            record = result[k]
            if tag == 'TramitePresencial':
                # Un trámite pode admitir papel só para algúns colectivos.
                record['paper'] = True
                # Algunhas fichas publican "nullrest/anexos/<id>" no RDF.
                # A sede confirma a base canónica en BS401E, BS401F, BS401G.
                valid = re.fullmatch(r'(?:https://sede\.xunta\.gal/doc-invia/|null)rest/anexos/([0-9]+)',url)
                if valid:
                    record['info']['formUrl'] = ANNEX + valid[1]
                continue
            if url.startswith('http://'):
                alternative = OFFICIAL_HTTPS.get((k, record['year'], record['pub']))
                if alternative and not record['info']['serviceUrl']:
                    record['info']['serviceUrl'] = alternative
                continue
            parsed = urlsplit(url)
            if (parsed.scheme == 'https' and parsed.netloc in SERVICES
                and all(32 < ord(c) < 127 and c not in '<>\\' for c in url)):
                record['info']['serviceUrl'] = url
    # IG534D de 2026 esixe o formulario obtido da aplicación de IGAPE.
    # A indicación de papel no RDF contradí a ficha específica da convocatoria.
    if 'IG534D' in result and (result['IG534D']['year'], result['IG534D']['pub']) == ('2026','1'):
        result['IG534D']['paper'] = False
        result['IG534D']['info']['formUrl'] = ''
    return result

def build(gl,es,catalog=None):
    if set(gl) != set(es) or len(gl)<500:
        raise ValueError('As dúas edicións non coinciden ou están incompletas')
    if catalog:
        items = json.loads(catalog.read_text(encoding='utf-8'))['items']
        versions = {r['id']:(r['year'], r['pub']) for r in items}
        if versions != {k:(v['year'],v['pub']) for k,v in gl.items()}:
            raise ValueError('O catálogo e o RDF son de edicións diferentes')
    out = {}
    for code,g in gl.items():
        e = es[code]
        if (g['year'],g['pub']) != (e['year'],e['pub']):
            raise ValueError('Versións diferentes para '+code)
        out[code] = dict(year=g['year'],pub=g['pub'],paper=g['paper'] and e['paper'],
                         gl=g['info'],es=e['info'])
    return out

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--gl',type=Path)
    parser.add_argument('--es',type=Path)
    parser.add_argument('--catalog',type=Path)
    parser.add_argument('--output',type=Path,default=Path('servizos.json'))
    args = parser.parse_args()
    services = build(read('gl',args.gl),read('es',args.es),args.catalog)
    target = args.output
    tmp = target.with_suffix('.json.tmp')
    tmp.write_text(json.dumps(services,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    tmp.replace(target)
    print(len(services),'procedementos')
    for lang in ('gl','es'):
        for key in ('type','agency','serviceUrl','formUrl','guideUrl'):
            print(lang,key,sum(bool(v[lang][key]) for v in services.values()))
