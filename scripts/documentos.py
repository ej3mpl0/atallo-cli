"""Índice dos impresos e anexos que figuran nas fichas públicas da sede.

O RDF distingue a vía presencial pero non sempre inclúe o impreso. Só se
gardan os identificadores publicados na ficha da convocatoria e do idioma
correspondentes. Nunca se inicia unha solicitude nin se garda o HTML.
"""
import argparse
import gzip
import hashlib
import json
import re
import time
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request, urlopen

WEB = Path(__file__).resolve().parents[1] / 'web'
SEDE = 'https://sede.xunta.gal'
LIMIT = 2_000_000
AGENT = 'Atallo/1.0 (+https://github.com/ej3mpl0/atallo-cli; catalog of public forms)'


def intervalo(text):
    # Non aceptar só o extremo dereito dun intervalo mal formado.
    text = ' '.join(text.split())
    first = re.search(r'(?<!\d)\d{1,2}/\d{1,2}/',text)
    if not first:
        return None
    day = r'(\d{1,2}/\d{1,2}/\d{4})'
    hour = r'((?:[01]?\d|2[0-3]):[0-5]\d)'
    match = re.fullmatch(day+' '+hour+'(?: *[-–—] *'+day+' '+hour+')?',text[first.start():])
    if not match:
        return None
    def iso(s):
        return date(*map(int,reversed(s.split('/')))).isoformat()
    try:
        span = dict(start=iso(match[1]),startTime=match[2].zfill(5),end=iso(match[3]) if match[3] else '')
    except ValueError:
        return None
    if match[4]:
        span['endTime'] = match[4].zfill(5)
        if (span['start'],span['startTime']) > (span['end'],span['endTime']):
            return None
    return span


class Ficha(HTMLParser):
    def __init__(self, item, lang):
        super().__init__()
        self.lang = lang
        self.code = item['id']
        self.version = (item['year'], item['pub'])
        self.print_url = f'{SEDE}/presenta/anonimo/{self.code}_{item["year"]}_{item["pub"]}'
        self.language_ok = self.version_ok = self.paper = False
        self.title = ''
        self.agency = self.block = self.state = ''
        self.audience = []
        self.direct = False
        self.range_seen = False
        self.schedule = None
        self.stage = ''
        self.annexes = []
        self.capture = self.href = ''
        self.later = False
        self.parts = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        classes = (a.get('class') or '').split()
        if tag == 'html':
            self.language_ok = a.get('lang') == self.lang
        if tag == 'meta' and a.get('property') == 'og:title':
            title = ' '.join((a.get('content') or '').split())
            prefix = self.code+' - '
            if title.startswith(prefix) and len(title) <= 1000:
                self.title = title[len(prefix):].strip(' .')
        if tag == 'div' and 'contedor__ext__info__conselleria' in classes:
            self.block = 'agency'
        if tag == 'div' and 'contedor__env__procedemento__convocatoria' in classes:
            self.block = 'audience'
        if tag == 'p' and self.block:
            self.capture, self.parts = tag, []
        # Os seguintes bloques «days-range» son trámites relacionados.
        if tag == 'span' and 'days-range' in classes and not self.range_seen:
            self.range_seen = True
            self.state = next((k for k in ('proximaApertura','tramiteEnPlazo','plazoCerrado') if k in classes),'')
            self.capture, self.parts = tag, []
        if tag == 'li' and 'fase-margin' in classes:
            self.capture, self.parts = tag, []
        if tag != 'a':
            return
        href = a.get('href') or ''
        if 'inicioSolicitude' in classes and href == self.print_url.replace('/anonimo/','/novo/'):
            self.direct = True
        if href.startswith('/' + self.lang + '/downloadpdf?'):
            q = parse_qs(urlsplit(href).query)
            self.version_ok = all(q.get(k) == [v] for k, v in [
                ('codtram', self.code), ('ano', self.version[0]),
                ('numPubAno', self.version[1]), ('idioma', self.lang)])
        # Os diálogos ocultos e as fichas relacionadas tamén teñen ligazóns.
        # Só conta o botón principal deste procedemento.
        if a.get('id') == self.code + 'FICHA' and href == self.print_url:
            self.paper = True
        if {'anexoAsociadoPestanaPresentacion','anexoAsociadoPestanaDespois'}.intersection(classes):
            self.later = 'anexoAsociadoPestanaDespois' in classes
            self.capture, self.parts, self.href = tag, [], href

    def handle_data(self, data):
        if self.capture:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if self.capture != tag:
            return
        self.capture = ''
        text = ' '.join(''.join(self.parts).split())
        if tag == 'p':
            if self.block == 'agency':
                self.agency = text[:240]
            elif self.block == 'audience':
                self.audience = [s.strip() for s in text.partition(':')[2].split(',') if s.strip()]
            self.block = ''
            return
        if tag == 'span':
            self.schedule = intervalo(text)
            return
        if tag == 'li':
            self.stage = text[:160]
            return
        if not text or len(text) > 800:
            return
        document = re.fullmatch(re.escape(SEDE) + r'/doc-invia/rest/anexos/([0-9]{1,14})(?:/([^/?#\\]+)\.(\w{2,5}))?', self.href)
        online = re.fullmatch(re.escape(SEDE) + r'/presenta/anonimo-documento/([0-9]{1,14})', self.href)
        if document:
            number, fmt = document[1], (document[3] or 'file').lower()
        elif online:
            number, fmt = online[1], 'web'
        else:
            return
        entry = dict(id=number, title=text, stage=self.stage, format=fmt)
        if self.later:
            entry['later'] = True
        if document and fmt not in ('pdf','file'):
            entry['filename'] = document[2]+'.'+document[3]
        if entry not in self.annexes:
            self.annexes.append(entry)


def ler_ficha(raw, item, lang):
    if len(raw) > LIMIT:
        raise ValueError('Ficha demasiado grande')
    parser = Ficha(item, lang)
    parser.feed(raw.decode('utf-8'))
    parser.close()
    if not (parser.language_ok and parser.version_ok):
        raise ValueError('Ficha doutra convocatoria ou idioma')
    return parser


def extraer(raw, item, lang):
    parser = ler_ficha(raw, item, lang)
    info = {}
    if parser.title:
        info['title'] = parser.title
    if parser.paper:
        info['print'] = True
    if parser.schedule:
        info['schedule'] = parser.schedule
    if parser.annexes:
        info['annexes'] = parser.annexes
    return info


def descargar(item, lang, timeout):
    url = (f'{SEDE}/{lang}/detalle-procedemento?codtram={item["id"]}'
           f'&ano={item["year"]}&numPubAno={item["pub"]}')
    with urlopen(Request(url, headers={'User-Agent': AGENT}), timeout=timeout) as response:
        if response.geturl() != url or response.headers.get_content_type() != 'text/html':
            raise ValueError('Resposta inesperada')
        return response.read(LIMIT + 1)


def actualizar_indice(items, servizos, previo, *, completo=False, carpeta=None, modelos=None,
                      hoxe=None, revisar=()):
    """Primeiro as novas edicións. Despois, horarios e peches próximos."""
    out = {}
    deadline = None if completo else time.monotonic() + 8
    last = -1
    fin = (date.fromisoformat(hoxe) + timedelta(days=2)).isoformat() if hoxe else ''
    # Reservar o tempo que quede para revisar por quendas fichas sen data
    # de peche. Non enviar os códigos seguidos nin aumentar o límite de rede.
    cutoff = (date.fromisoformat(hoxe)-timedelta(days=30)).isoformat() if hoxe else ''
    def priority(item):
        old = previo.get(item['id'], {})
        if item['id'] in revisar:
            return (-1, item.get('start') or '')
        if any(old.get(k) != item[k] for k in ('year','pub')):
            return (0, '')
        if item.get('end') and (any(item.get(k) != old.get('schedule',{}).get(k) for k in ('start','end'))
                                or hoxe and hoxe <= item['end'] <= fin):
            return (1, item['end'])
        return (2, old.get('checked',''))
    if not completo:
        # Desempatar por quendas. Unhas primeiras fichas que fallen
        # repetidamente non deben esgotar sempre o tempo das seguintes.
        if hoxe and items:
            offset = date.fromisoformat(hoxe).toordinal() % len(items)
            items = items[offset:] + items[:offset]
        items = sorted(items, key=priority)
    for item in items:
        code = item['id']
        version = dict(year=item['year'], pub=item['pub'])
        if not re.fullmatch(r'[A-Z]{2}[0-9]{3}[A-Z]', code) or code not in servizos:
            continue
        old = previo.get(code, {})
        same = all(old.get(k) == v for k, v in version.items())
        if same:
            out[code] = old
        schedule = old.get('schedule', {})
        check_dates = item.get('end') and any(item.get(k) != schedule.get(k) for k in ('start','end'))
        near = hoxe and hoxe <= (item.get('end') or '') <= fin and old.get('checked') != hoxe
        stale = cutoff and old.get('checked','') < cutoff
        if same and not completo and not check_dates and not near and not stale and code not in revisar:
            continue
        if deadline and time.monotonic() >= deadline:
            continue
        row = dict(version)
        try:
            for lang in ('gl', 'es'):
                if carpeta:
                    raw = gzip.decompress((carpeta / f'{code}-{lang}.html.gz').read_bytes())
                else:
                    time.sleep(max(0, last + 1 - time.monotonic()))
                    last = time.monotonic()
                    if deadline and last >= deadline:
                        break
                    raw = descargar(item, lang, 12 if completo else min(4, deadline - last))
                row[lang] = extraer(raw, item, lang)
                # O URL da guía conserva o título orixinal do RDF, mesmo
                # cando se reconstrúe o índice desde un catálogo xa completo.
                service = servizos[code].get(lang, {})
                query = urlsplit(service.get('guideUrl','')).query
                title = parse_qs(query).get('titulo',[''])[0]
                if not title.endswith(('...','…')):
                    row[lang].pop('title',None)
                # Só para verificar un orixinal escollido pola persoa cando
                # non se dispón de conexión. Non se distribúen os propios PDF.
                form = service.get('formUrl', '')
                found = re.fullmatch(re.escape(SEDE) + '/doc-invia/rest/anexos/([0-9]{1,14})', form)
                if found:
                    prior = old.get(lang, {}).get('model', {})
                    if same and prior.get('id') == found[1]:
                        row[lang]['model'] = prior
                    if modelos:
                        source = modelos / f'{code}-{lang}.pdf'
                        if source.is_file() and source.stat().st_size <= 10 * 1024 * 1024:
                            content = source.read_bytes()
                            if content.startswith(b'%PDF-'):
                                row[lang]['model'] = dict(id=found[1], sha256=hashlib.sha256(content).hexdigest())
            if 'es' in row:
                a, b = [row[lang].pop('schedule',None) for lang in ('es','gl')]
                if a and a == b and all(a[k] == item.get(k) for k in ('start','end')):
                    row['schedule'] = a
                elif a or b or item.get('end') or (same and old.get('schedule')):
                    # Dúas respostas correctas sen acordo invalidan a hora
                    # antiga. Un fallo de rede conserva a ficha anterior.
                    row['timeUnconfirmed'] = True
                if hoxe:
                    row['checked'] = hoxe
                if code in revisar or (same and old.get('rdfChecked')):
                    row['rdfChecked'] = True
                out[code] = row
        except (OSError, ValueError) as error:
            if completo:
                print(code, str(error)[:120])
            if getattr(error, 'code', None) in (403, 429):
                raise
    return out


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--completo', action='store_true', help='Revisar de novo todas as fichas nos dous idiomas')
    parser.add_argument('--carpeta', type=Path, help='Copia local de fichas CODIGO-idioma.html.gz')
    parser.add_argument('--modelos', type=Path, help='Orixinais en branco CODIGO-idioma.pdf para verificar sen conexión')
    parser.add_argument('--output', type=Path, default=WEB / 'documentos.json')
    args = parser.parse_args(argv)
    target = args.output
    catalog = json.loads((WEB / 'catalogo.json').read_text(encoding='utf-8'))
    services = json.loads((WEB / 'servizos.json').read_text(encoding='utf-8'))
    previous = json.loads(target.read_text(encoding='utf-8')) if target.exists() else {}
    # Unha páxina local pode ser antiga. Só a comprobación directa nos
    # dous idiomas merece a data de hoxe, igual que en actualizar.py.
    hoxe = None
    if args.carpeta is None:
        from actualizar import madrid_day
        hoxe = madrid_day(datetime.now(timezone.utc))
    data = actualizar_indice(catalog['items'], services, previous, completo=args.completo,
                             carpeta=args.carpeta, modelos=args.modelos, hoxe=hoxe)
    # Se falla a descarga consérvase o obxecto anterior. Non contalo
    # como ficha revisada para o limiar do 95 % nin para a mensaxe final.
    reviewed = sum(row is not previous.get(code) for code, row in data.items())
    if not data or (args.completo and reviewed < len(catalog['items']) * 0.95):
        raise SystemExit('Índice incompleto. Mantense a copia anterior.')
    tmp = target.with_suffix('.json.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    tmp.replace(target)
    print(reviewed, 'fichas revisadas ·', len(data), 'fichas no índice')


if __name__ == '__main__':
    if not __package__:
        import sys
        sys.path.insert(0, str(WEB.parent))
    main()
