"""Xera os metadatos complementarios de Atallo dende a Guía de procedementos.

Python 3.9+. Sen dependencias. Só dúas peticións de lectura ao catálogo público.
  python3 scripts/servizos.py --output web/servizos.json --catalog web/catalogo.json
  python3 scripts/servizos.py --gl catalogo.xml --es catalogo-es.xml --output servizos.json
Fonte: Xunta de Galicia, Guía de procedementos e servizos. CC BY-SA 4.0.
https://abertos.xunta.gal/catalogo/administracion-publica/-/dataset/0035/guia-procedementos-servizos-xunta-galicia
https://creativecommons.org/licenses/by-sa/4.0/
"""
from concurrent.futures import Future, TimeoutError as FutureTimeout
from contextlib import contextmanager
from datetime import date
from http.client import HTTPException
from pathlib import Path
from threading import Thread
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, build_opener
import argparse
import json
import os
import re
from xml.etree import ElementTree as ET

ORIGIN = 'https://www.xunta.gal/'
SEDE = 'https://sede.xunta.gal/'
ANNEX = SEDE + 'doc-invia/rest/anexos/'
RDF = '{http://www.w3.org/1999/02/22-rdf-syntax-ns#}'
CODE = re.compile(r'[A-Z]{2}[0-9]{3}[A-Z]')
LIMIT = 12_000_000
TIMEOUT = 90
MIN_ITEMS = 500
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

def message(gl, es):
    return es if os.environ.get('ATALLO_LANG') == 'es' else gl

@contextmanager
def writer(directory):
    """Un único escritor por cartafol. O sistema libera o bloqueo ao saír."""
    directory.mkdir(parents=True, exist_ok=True)
    if os.name == 'nt':
        # O_TEMPORARY elimina o ficheiro mesmo se o proceso remata á forza.
        fd = os.open(directory / '.actualizar.lock',
                     os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_TEMPORARY)
    else:
        import fcntl
        fd = os.open(directory, os.O_RDONLY)
    try:
        if os.name != 'nt':
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield
    finally:
        os.close(fd)

class XuntaRedirect(HTTPRedirectHandler):
    max_redirections = 2

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not newurl.startswith(ORIGIN):
            raise ValueError(message('Orixe inesperada', 'Origen inesperado'))
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def download(lang):
    source = ORIGIN + ('es/' if lang == 'es' else '') + 'eservizos/-/rdf/'
    with build_opener(XuntaRedirect).open(source, timeout=TIMEOUT) as response:
        if not response.geturl().startswith(ORIGIN) or response.status != 200:
            raise ValueError(message('Resposta inesperada', 'Respuesta inesperada'))
        length = response.headers.get('Content-Length')
        if length is not None:
            length = int(length)
            if not 0 < length <= LIMIT:
                raise ValueError(message('Tamaño do RDF incorrecto', 'Tamaño del RDF incorrecto'))
        raw = response.read(LIMIT+1)
        if length is not None and len(raw) != length:
            raise ValueError('Descarga incompleta')
        return raw

def bounded_download(lang):
    # O timeout do socket só limita cada operación. Limitamos tamén o tempo
    # total, incluídos o DNS e as respostas que chegan moi lentamente.
    result = Future()
    def fetch():
        try:
            result.set_result(download(lang))
        except Exception as error:
            result.set_exception(error)
    Thread(target=fetch,daemon=True).start()
    try:
        return result.result(timeout=TIMEOUT)
    except FutureTimeout:
        raise TimeoutError(message('Esgotouse o tempo de descarga', 'Tiempo de descarga agotado')) from None

def load_xml(lang, path):
    if path is None:
        raw = bounded_download(lang)
    else:
        with Path(path).open('rb') as f:
            raw = f.read(LIMIT + 1)
    if len(raw) > LIMIT or b'\x00' in raw or b'<!DOCTYPE' in raw.upper():
        raise ValueError('RDF inesperado')
    try:
        return ET.fromstring(raw)
    except LookupError:
        raise ValueError(message('Codificación do RDF descoñecida', 'Codificación del RDF desconocida')) from None

def text(p, selector):
    return ' '.join((p.findtext(selector) or '').split())

def prop(row, selector):
    e = row.find(selector)
    return e.get(RDF+'resource', '') if e is not None else ''

def check_dates(start, end):
    for day in (start, end):
        if day and date.fromisoformat(day).isoformat() != day:
            raise ValueError(day)
    if start and end and start > end:
        raise ValueError(start)

def tags(p, group):
    labels = p.findall('{*}'+group+'/{*}Concept/{*}prefLabel')
    values = (' '.join((e.text or '').split()).strip(' .') for e in labels)
    return list(dict.fromkeys(v for v in values if v and '???' not in v))

def read(lang, path=None):
    """Unha única lectura do RDF para o catálogo e os datos complementarios."""
    xml = load_xml(lang, path)
    result = {}
    refs = set()
    for p in xml.findall('{*}Procedimiento'):
        code = text(p,'{*}identifier')
        if not CODE.fullmatch(code) or code in result or p.get(RDF+'about') != '#Proc_'+code:
            raise ValueError(message('Código incorrecto ou duplicado', 'Código incorrecto o duplicado'))
        href = prop(p,'{*}enlaceSolicitud/{*}EnlaceSolicitud/{*}page')
        v = re.fullmatch(r'https://sede\.xunta\.gal/detalle-procedemento\?codtram='+code+r'&ano=([1-9][0-9]{3})&numPubAno=([1-9][0-9]*)&lang='+lang,href)
        title = text(p,'{*}title')
        if not v or not title.strip(' .'):
            raise ValueError(message('Ficha ou publicación incorrecta', 'Ficha o publicación incorrecta')+' '+code)
        year, pub = v.groups()
        start, end = text(p,'{*}fechaInicio'), text(p,'{*}fechaFin')
        try:
            check_dates(start,end)
        except ValueError:
            raise ValueError(message('Prazo incorrecto', 'Plazo incorrecto')+' '+code) from None
        # A guía recorta os títulos longos. Non perder a marca de corte
        # mentres se agarda polo título completo da ficha da mesma edición.
        short = title.rstrip(' .…')+'…' if title.endswith(('...','…')) else title.strip(' .')
        card = dict(title=short,topics=tags(p,'subject'),audience=tags(p,'audience'))
        kind = text(p,'{*}type/{*}Service/{*}title')
        label = text(p,'{*}organoGestion/{*}OrganizationalUnit/{*}title')
        info = dict(type='' if '???' in kind else kind,
                    agency=agency(label, lang),serviceUrl='',formUrl='',
                    guideUrl=guide_url(lang,code,year,pub,title))
        result[code] = dict(year=year,pub=pub,paper=False,info=info,
                            start=start,end=end,direct=False,card=card)
        refs.update((code,e.get(RDF+'resource')) for e in p.findall('{*}tramite') if e.get(RDF+'resource'))
    matched = False
    for tag in ('TramiteOnline','TramitePresencial'):
        for t in xml.findall('{*}'+tag):
            k = prop(t,'{*}procedimiento').removeprefix('#Proc_')
            if k not in result or (k,t.get(RDF+'about')) not in refs:
                continue
            matched = True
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
            if url == SEDE+'presenta/novo/'+k+'_'+record['year']+'_'+record['pub']:
                record['direct'] = True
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
    if refs and not matched:
        raise ValueError(message('Faltan os trámites do RDF', 'Faltan los trámites del RDF'))
    # IG534D de 2026 esixe o formulario obtido da aplicación de IGAPE.
    # A indicación de papel no RDF contradí a ficha específica da convocatoria.
    if 'IG534D' in result and (result['IG534D']['year'], result['IG534D']['pub']) == ('2026','1'):
        result['IG534D']['paper'] = False
        result['IG534D']['info']['formUrl'] = ''
    return result

def edition(row):
    return row['year'],row['pub'],row['start'],row['end']

def desde_ficha(item):
    """Un anuncio non concede automaticamente unha vía de presentación."""
    code, year, pub = item['id'], item['year'], item['pub']
    service = dict(year=year, pub=pub, paper=False)
    for lang in ('gl','es'):
        card = item[lang]
        service[lang] = dict(agency=card['agency'], type='', formUrl='', serviceUrl='',
                             guideUrl=guide_url(lang, code, year, pub, card['title']))
    return service

def build(gl,es,catalog=None):
    if gl.keys() != es.keys() or len(gl) < MIN_ITEMS:
        raise ValueError(message('Descarga incompleta ou edicións distintas', 'Descarga incompleta o ediciones distintas'))
    out = {}
    if catalog:
        items = json.loads(catalog.read_text(encoding='utf-8'))['items']
        versions = {r['id']:edition(r) for r in items if r.get('origin') != 'sede'}
        out = {r['id']:desde_ficha(r) for r in items if r.get('origin') == 'sede'}
        if len(versions)+len(out) != len(items) or versions != {k:edition(v) for k,v in gl.items()}:
            raise ValueError(message('O catálogo e o RDF non coinciden', 'El catálogo y el RDF no coinciden'))
    for code,g in gl.items():
        e = es[code]
        if edition(g) != edition(e):
            raise ValueError(message('Edicións ou prazos distintos', 'Ediciones o plazos distintos')+' '+code)
        out[code] = dict(year=g['year'],pub=g['pub'],paper=g['paper'] and e['paper'],
                         gl=g['info'],es=e['info'])
    return out

def generate(args):
    target = args.output
    with writer(target.parent):
        if (target.parent/'.actualizar.tmp'/'pendente').exists():
            raise ValueError(message('Executa actualizar.py para recuperar a guía',
                                     'Ejecuta actualizar.py para recuperar la guía'))
        services = build(read('gl',args.gl),read('es',args.es),args.catalog)
        tmp = target.with_suffix('.json.tmp')
        try:
            tmp.write_text(json.dumps(services,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
            tmp.replace(target)
        finally:
            tmp.unlink(missing_ok=True)
    print(len(services),message('procedementos','procedimientos'))

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--gl',type=Path)
    parser.add_argument('--es',type=Path)
    parser.add_argument('--catalog',type=Path)
    parser.add_argument('--output',type=Path,default=Path('servizos.json'))
    try:
        generate(parser.parse_args())
    except (BlockingIOError,FileExistsError):
        raise SystemExit(message('Xa hai unha actualización en curso.', 'Ya hay una actualización en curso.'))
    except (ET.ParseError,HTTPException,OSError,ValueError,TypeError,KeyError) as error:
        raise SystemExit(str(error))
