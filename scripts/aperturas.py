"""Convocatorias da sede que aínda non figuran no RDF de trámites abertos.

O buscador público é paxinado e a súa orde pode cambiar entre peticións.
Só se usa para atopar códigos. As datas proceden das dúas fichas oficiais
da mesma edición. Nunca se retira un código por faltar nunha páxina.
"""
from datetime import date, timedelta
from html.parser import HTMLParser
from http.client import HTTPException
import re
import time
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, urlopen

from scripts import documentos, servizos

GUIA = documentos.SEDE+'/es/guia-de-procedementos-e-servizos'
ERRORS = (OSError,ValueError,HTTPException)


class Resultados(HTMLParser):
    def __init__(self,lang='es'):
        super().__init__()
        self.lang = lang
        self.results = self.code = False
        self.current = self.last = None
        self.number = ''
        self.items = {}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = (a.get('class') or '').split()
        if 'contedor__ext__resultados__busqueda' in cls:
            self.results = True
        if not self.results:
            return
        if tag == 'span' and 'num-act' in cls:
            self.number = 'current'
        if tag == 'span' and 'num-total' in cls:
            self.number = 'last'
        if tag == 'div' and 'contedor__ext__codigo' in cls:
            self.code = True
        if tag != 'a' or not self.code:
            return
        self.code = False
        dest = urlsplit(a.get('href') or '')
        if dest.scheme or dest.netloc or dest.path != '/'+self.lang+'/detalle-procedemento':
            return
        q = parse_qs(dest.query)
        if q.get('lang') != [self.lang] or any(len(q.get(k,[])) != 1 for k in ('codtram','ano','numpub')):
            return
        code, year, pub = (q[k][0] for k in ('codtram','ano','numpub'))
        if (servizos.CODE.fullmatch(code) and re.fullmatch('[1-9][0-9]{3}',year)
                and re.fullmatch('[1-9][0-9]{0,5}',pub)):
            self.engadir(dict(id=code, year=year, pub=pub))

    def engadir(self,ref):
        self.items[ref['id']] = ref

    def handle_data(self, text):
        if self.number and text.strip().isdecimal():
            setattr(self,self.number,int(text.strip()))

    def handle_endtag(self, tag):
        if tag == 'span':
            self.number = ''
        elif tag == 'div':
            self.code = False


def paxina(raw, n, parser=None):
    if len(raw) > documentos.LIMIT:
        raise ValueError('Tamaño da listaxe')
    if parser is None:
        parser = Resultados()
    parser.feed(raw.decode('utf-8'))
    parser.close()
    if (parser.current != n or not parser.last or not n <= parser.last <= 1000
            or (not parser.items and n != parser.last)):
        raise ValueError('Páxina da guía inesperada')
    return parser.last,parser.items


def buscar(hoxe,n,timeout):
    query = urlencode(dict(prazoDende=date.fromisoformat(hoxe).strftime('%d/%m/%Y'),pax=n,orden=2))
    return descargar(GUIA+'?'+query,timeout)


def descargar(url,timeout):
    with urlopen(Request(url, headers={'User-Agent':documentos.AGENT}), timeout=timeout) as response:
        if response.geturl() != url or response.headers.get_content_type() != 'text/html':
            raise ValueError('Resposta inesperada')
        return response.read(documentos.LIMIT+1)


def convocatoria(item,hoxe,ler,*,hora='00:00'):
    langs = ('gl','es')
    pages = {k:documentos.ler_ficha(ler(item,k),item,k) for k in langs}
    a,b = pages.values()
    if a.state == b.state == 'plazoCerrado':
        return None,None
    if (a.state != b.state or a.state not in ('proximaApertura','tramiteEnPlazo')
            or not a.schedule or a.schedule != b.schedule):
        raise ValueError('Estados ou horarios distintos')
    dates = a.schedule
    servizos.check_dates(dates['start'],dates['end'])
    if dates['start'] == dates['end'] and dates['startTime'] > dates['endTime']:
        raise ValueError('Horas invertidas')
    if dates['end'] and dates['end'] < hoxe:
        return None,None
    record = dict(id=item['id'],year=item['year'],pub=item['pub'],origin='sede',verified=hoxe,verifiedTime=hora,
                  direct=a.state=='tramiteEnPlazo' and a.direct and b.direct, **dates)
    if a.state == 'proximaApertura':
        record['openingPending'] = True
    doc = dict(year=item['year'],pub=item['pub'],schedule=dates,checked=hoxe)
    for lang,p in pages.items():
        if not p.title or not p.agency:
            raise ValueError('Ficha incompleta')
        record[lang] = dict(title=p.title,agency=p.agency,topics=[],audience=p.audience)
        doc[lang] = dict(annexes=p.annexes) if p.annexes else {}
    return record,doc


def actualizar(items,old,state,hoxe,*,listaxe=buscar,ficha=documentos.descargar,completo=False,hora='00:00'):
    """Revisar novidades e parte do fondo, con orzamento de tempo propio."""
    rdf = {r['id'] for r in items}
    records = {k:r for k,r in old.items() if k not in rdf and r.get('origin') == 'sede'}
    # Un anuncio incorporado ao RDF pode faltar temporalmente na descarga
    # seguinte. Agardar a confirmar a baixa mentres poida seguir en prazo.
    for k,r in old.items():
        if k not in rdf and r.get('announced') and (not r['end'] or r['end']>=hoxe):
            records[k] = dict(r,pendingReview=True)
    docs, candidatos = {}, {}
    cursor = state.get('cursor',3)
    if type(cursor) is not int or not 3 <= cursor <= 1000:
        cursor = 3
    deadline = None if completo else time.monotonic()+12
    last = -1
    def request(fn,*args):
        nonlocal last
        wait = max(0,last+1-time.monotonic())
        if deadline and time.monotonic()+wait+0.5 >= deadline:
            raise TimeoutError()
        if wait:
            time.sleep(wait)
        last = time.monotonic()
        return fn(*args,12 if completo else min(4,deadline-last))
    try:
        total, first = paxina(request(listaxe,hoxe,1),1)
        candidatos.update(first)
        if cursor > total:
            cursor = 3
        pages = range(2,total+1) if completo else [2,*range(cursor,min(total+1,cursor+3))]
        for n in pages:
            if n>total:
                break
            _,found = paxina(request(listaxe,hoxe,n),n)
            candidatos.update(found)
            if n>=3:
                cursor = n+1 if n<total else 3
    except ERRORS:
        if completo:
            raise
        # Unha páxina ausente non proba que se retirase unha convocatoria.
        return list(records.values()),docs,state

    now = date.fromisoformat(hoxe)
    near = (now+timedelta(days=2)).isoformat()
    recent = (now-timedelta(days=7)).isoformat()
    queue = {}
    for k,r in records.items():
        if r.get('pendingReview'):
            queue[k] = candidatos.get(k,r)
            continue
        before = (r['verified'],r.get('verifiedTime',''))
        start = (r['start'],r.get('startTime','00:00'))
        end = (r['end'],r.get('endTime','23:59'))
        if ((before < start or r.get('openingPending')) and start <= (hoxe,hora)
                or (r['end'] and before <= end < (hoxe,hora))):
            queue[k] = r
    queue.update({k:v for k,v in candidatos.items() if k not in rdf and
                  (k not in records or any(records[k][f] != v[f] for f in ('year','pub')))})
    for k,r in sorted(records.items(),key=lambda pair:pair[1].get('verified','')):
        if r.get('pendingReview'):
            continue
        seen = r['verified']
        if completo or (seen < hoxe and (seen <= recent or seen < r['start'] <= near
                                         or (r['end'] and r['end'] <= near))):
            queue.setdefault(k,r)
    # Se se esgota o tempo de consulta, conservar para a seguinte quenda
    # os códigos atopados nas páxinas rotatorias que aínda non se verificaron.
    for ref in state.get('pending',[]):
        if (isinstance(ref,dict) and all(isinstance(ref.get(k),str) for k in ('id','year','pub'))
                and servizos.CODE.fullmatch(ref['id']) and re.fullmatch('[1-9][0-9]{3}',ref['year'])
                and re.fullmatch('[1-9][0-9]{0,5}',ref['pub']) and ref['id'] not in rdf
                and ref['id'] not in candidatos and ref['id'] not in records):
            queue.setdefault(ref['id'],ref)
    pending = {code:{k:ref[k] for k in ('id','year','pub')} for code,ref in queue.items() if code not in records}
    for code,ref in queue.items():
        try:
            row,doc = convocatoria(ref,hoxe,lambda item,k:request(ficha,item,k),hora=hora)
            pending.pop(code,None)
            if row is not None:
                records[code],docs[code] = row,doc
            elif code in records and servizos.edition(records[code])[:2] == (ref['year'],ref['pub']):
                del records[code]
        except ERRORS as error:
            if completo:
                raise
            if getattr(error,'code',None) in (403,429) or (deadline and time.monotonic()+1>=deadline):
                break
    state = dict(cursor=cursor,checked=hoxe)
    if pending:
        state['pending'] = list(pending.values())[:100]
    return list(records.values()),docs,state
