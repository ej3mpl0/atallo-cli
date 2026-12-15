"""Actualiza a guía bilingüe da Xunta. Python 3.9+, sen dependencias."""
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from datetime import date, datetime, timedelta, timezone
from http.client import HTTPException
from pathlib import Path
from shutil import copyfile
from unicodedata import normalize
from xml.etree.ElementTree import ParseError
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
import json
import re
import sys

from scripts import servizos
from scripts.servizos import message

OUTPUT = Path(__file__).resolve().parent / 'web' / 'catalogo.json'
SOURCE = 'https://abertos.xunta.gal/catalogo/administracion-publica/-/dataset/0035/guia-procedementos-servizos-xunta-galicia'
FILES = ('servizos.json','cambios.json','documentos.json','catalogo.json')
try:
    MADRID = ZoneInfo('Europe/Madrid')
except ZoneInfoNotFoundError:
    MADRID = None

def madrid_local(utc):
    if MADRID is not None:
        return utc.astimezone(MADRID)
    # Windows sen base IANA. A UE cambia ás 01:00 UTC do último domingo.
    def change(month):
        last = datetime(utc.year,month,31,1,tzinfo=timezone.utc)
        return last - timedelta(days=(last.weekday()+1) % 7)
    summer = change(3) <= utc < change(10)
    return utc.astimezone(timezone(timedelta(hours=2 if summer else 1)))

def madrid_day(utc):
    return madrid_local(utc).date().isoformat()

def rows(es, gl):
    # Conservamos a orde das fichas e das etiquetas publicadas na guía.
    return [dict(id=code,year=e['year'],pub=e['pub'],start=e['start'],end=e['end'],
                 direct=e['direct'] and gl[code]['direct'],es=e['card'],gl=gl[code]['card'])
            for code,e in es.items()]

def signature(item):
    def clean(value):
        return normalize('NFC',' '.join(value.split()).strip(' .'))
    def info(card):
        return (clean(card['title']),frozenset(map(clean,card['topics'])),
                frozenset(map(clean,card['audience'])))
    return (item['year'],item['pub'],item['start'],item['end'],item.get('startTime'),item.get('endTime'),item['direct'],
            item.get('timeUnconfirmed',False),info(item['gl']),info(item['es']))

def valid_time(value):
    return isinstance(value,str) and re.fullmatch(r'(?:[01][0-9]|2[0-3]):[0-5][0-9]', value)

def titulos(items, index, old):
    """Completar só os títulos que a propia guía sinala como recortados."""
    for r in items:
        for lang in ('es','gl'):
            title = r[lang]['title']
            if not title.endswith('…'):
                continue
            for source in (index.get(r['id']),old.get(r['id'])):
                if not isinstance(source, dict) or any(source.get(k) != r[k] for k in ('year','pub')):
                    continue
                card = source.get(lang)
                full = card.get('title') if isinstance(card,dict) else None
                if isinstance(full,str) and full.startswith(title[:-1]) and len(full) > len(title):
                    r[lang]['title'] = full
                    break

def horarios(items, index, old):
    """Un horario só se reutiliza para idéntica convocatoria e datas do RDF."""
    for r in items:
        bounds = [k for k in ('start','end') if r[k]]
        if not bounds:
            continue
        code = r['id']
        for source in (index.get(code),old.get(code)):
            if not isinstance(source, dict) or any(source.get(k) != r[k] for k in ('year','pub')):
                continue
            if source.get('timeUnconfirmed') and all(source.get(k,r[k])==r[k] for k in ('start','end')):
                r['timeUnconfirmed'] = True
                break
            span = source.get('schedule',source)
            if not isinstance(span, dict) or any(span.get(k) != r[k] for k in ('start','end')):
                continue
            if not all(valid_time(span.get(k+'Time')) for k in bounds):
                continue
            if r['start'] == r['end'] and span['startTime'] > span['endTime']:
                continue
            for name in bounds:
                r[name+'Time'] = span[name+'Time']
            break

def check_item(item):
    if (not servizos.CODE.fullmatch(item['id']) or not re.fullmatch('[1-9][0-9]{3}',item['year'])
            or not re.fullmatch('[1-9][0-9]*',item['pub']) or type(item['direct']) is not bool
            or not all(isinstance(item[k],str) for k in ('start','end'))):
        raise ValueError(item['id'])
    servizos.check_dates(item['start'],item['end'])
    if any(type(item[k]) is not bool for k in ('announced','openingPending','pendingReview','timeUnconfirmed') if k in item):
        raise ValueError(item['id'])
    if 'verifiedTime' in item and not valid_time(item['verifiedTime']):
        raise ValueError(item['id'])
    if 'startTime' in item or 'endTime' in item:
        if any((not valid_time(item.get(k+'Time')) if item[k] else k+'Time' in item)
               for k in ('start','end')):
            raise ValueError(item['id'])
    if item.get('origin') == 'sede':
        if (date.fromisoformat(item['verified']).isoformat() != item['verified']
                or not all(isinstance(item[k]['agency'],str) and item[k]['agency'] for k in ('es','gl'))):
            raise ValueError(item['id'])
    for lang in ('gl','es'):
        card = item[lang]
        if not isinstance(card['title'],str) or not card['title'].strip():
            raise ValueError(item['id'])
        for key in ('topics','audience'):
            if not isinstance(card[key],list) or not all(isinstance(t,str) for t in card[key]):
                raise ValueError(item['id'])

def timestamp(value):
    if value.endswith('Z'):
        value = value[:-1]+'+00:00'
    instant = datetime.fromisoformat(value)
    if instant.utcoffset() != timedelta(0):
        raise ValueError(value)
    return instant

def load(path):
    return json.loads(path.read_text(encoding='utf-8'))

def previous(directory, today, checked):
    """Un ficheiro danado non se debe confundir cunha primeira importación."""
    catalog, log = directory/'catalogo.json', directory/'cambios.json'
    try:
        old, since = {}, today
        if catalog.exists():
            data = load(catalog)
            since = data['date']
            if date.fromisoformat(since).isoformat() != since or since > today:
                raise ValueError(since)
            if 'checkedAt' in data:
                previous_check = timestamp(data['checkedAt'])
                if previous_check > checked or madrid_day(previous_check) != since:
                    raise ValueError(data['checkedAt'])
                checked = previous_check
            for item in data['items']:
                check_item(item)
                if item['id'] in old:
                    raise ValueError(item['id'])
                old[item['id']] = item
            if not old:
                raise ValueError(catalog)
        history = dict(version=1,since=since,entries=[])
        if log.exists():
            history = load(log)
            if (not old or history['version'] != 1 or not isinstance(history['entries'],list)
                    or date.fromisoformat(history['since']).isoformat() != history['since']
                    or history['since'] > since):
                raise ValueError(log)
            for entry in history['entries']:
                at = timestamp(entry['at'])
                groups = [entry[k] for k in ('added','removed','updated')]
                if (at > checked or madrid_day(at) < history['since'] or not any(groups)
                        or not all(isinstance(group,list) for group in groups)):
                    raise ValueError(log)
                checked = at
                for item in entry['added'] + entry['removed']:
                    check_item(item)
                for update in entry['updated']:
                    check_item(update['before'])
                    check_item(update['after'])
                    if update['before']['id'] != update['after']['id']:
                        raise ValueError(log)
        return old, history
    except (ValueError,TypeError,KeyError,AttributeError) as error:
        raise ValueError(message('Revisa o catálogo, o historial e o reloxo',
                                 'Revisa el catálogo, el historial y el reloj')) from error

def changes(old, items, at):
    diff = dict(at=at,added=[],removed=[],updated=[])
    if not old:
        return diff
    new = {item['id']:item for item in items}
    missing = old.keys() - new.keys()
    # A cota absoluta non detecta dúas descargas truncadas do mesmo xeito.
    if len(missing)*10 > len(old):
        raise ValueError(message('Falta máis do 10 % do catálogo', 'Falta más del 10 % del catálogo'))
    diff['removed'] = [old[k] for k in sorted(missing)]
    diff['added'] = [new[k] for k in sorted(new.keys() - old.keys())]
    diff['updated'] = [dict(before=old[k],after=new[k]) for k in sorted(old.keys() & new.keys())
                       if signature(old[k]) != signature(new[k])]
    return diff

def encode(data):
    return (json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n').encode('utf-8')

def warn_documents():
    print(message('Mantense o índice de documentos anterior.', 'Se conserva el índice de documentos anterior.'),
          file=sys.stderr)

def documents(path, items, services, *, today=None, previous_index=None, revisar=()):
    from scripts.documentos import actualizar_indice
    old = load(path) if previous_index is None else previous_index
    if not isinstance(old,dict):
        raise ValueError(path)
    index = actualizar_indice(deepcopy(items),deepcopy(services),old,hoxe=today,revisar=revisar)
    if not isinstance(index,dict) or not index:
        raise ValueError(path)
    return encode(index)

def recover(directory):
    """Restaura tamén unha publicación interrompida ao pechar o proceso."""
    stage = directory / '.actualizar.tmp'
    if not stage.exists():
        return
    pending = stage/'pendente'
    if pending.exists():
        for name in reversed(FILES):
            if (stage/name).exists():  # aínda non se substituíu
                continue
            backup = stage/(name+'.bak')
            if backup.exists():
                backup.replace(directory/name)
            elif (stage/(name+'.absent')).exists():
                (directory/name).unlink(missing_ok=True)
        pending.unlink()
    for name in FILES:
        for suffix in ('','.bak','.absent'):
            (stage/(name+suffix)).unlink(missing_ok=True)
    stage.rmdir()

def publish(directory, files):
    # Preparar todos os ficheiros no mesmo volume. O catálogo marca a última
    # comprobación correcta e publícase ao final. Só se toca baixo bloqueo.
    stage = directory / '.actualizar.tmp'
    stage.mkdir()
    pending = stage/'pendente'
    ready = []
    try:
        for name in FILES:
            if name not in files:
                continue
            try:
                (stage/name).write_bytes(files[name])
                if (directory/name).exists():
                    copyfile(directory/name,stage/(name+'.bak'))
                else:
                    (stage/(name+'.absent')).touch()
                ready.append(name)
            except OSError:
                if name != 'documentos.json':
                    raise
                warn_documents()
        pending.touch()
        for name in ready:
            try:
                (stage/name).replace(directory/name)
            except OSError:
                if name != 'documentos.json':
                    raise
                warn_documents()
        pending.unlink()
    finally:
        recover(directory)

def ampliar(items,old,original,today,*,online,completo,hora='00:00'):
    """O RDF manda cando unha convocatoria anunciada chega á guía diaria."""
    catalog = original/'catalogo.json'
    state = load(catalog).get('aperturas',{}) if catalog.is_file() else {}
    if online:
        try:
            from scripts import aperturas
            return aperturas.actualizar(items,old,state,today,completo=completo,hora=hora)
        except Exception:
            if completo:
                raise
            print(message('Non se puideron revisar as próximas aperturas.',
                          'No se pudieron revisar las próximas aperturas.'),file=sys.stderr)
    codes = {r['id'] for r in items}
    kept = []
    for k,r in old.items():
        if k in codes:
            continue
        if r.get('origin') == 'sede':
            kept.append(r)
        elif r.get('announced') and (not r['end'] or r['end'] >= today):
            kept.append(dict(r,pendingReview=True))
    return kept,{},state

def main(es=None, gl=None, *, now=None, local=False, completo=False):
    if (es is None) != (gl is None):
        raise ValueError('Uso: python actualizar.py [es.xml gl.xml]')
    directory = OUTPUT.parent.parent/'.atallo' if local else OUTPUT.parent
    with servizos.writer(directory):
        recover(directory)
        # A primeira sincronización local herda a guía e o historial da
        # distribución. As seguintes non modifican os ficheiros de Git.
        original = OUTPUT.parent if local and not (directory/OUTPUT.name).exists() else directory
        if es is None:
            # As dúas vistas do RDF son independentes e poden tardar decenas
            # de segundos en xerarse. Valídanse xuntas antes de publicar.
            with ThreadPoolExecutor(max_workers=2) as pool:
                a, b = pool.map(servizos.read, ('es','gl'))
        else:
            a, b = servizos.read('es',es), servizos.read('gl',gl)
        services = servizos.build(b,a)
        items = rows(a,b)
        checked = (now or datetime.now(timezone.utc)).astimezone(timezone.utc)
        today = madrid_day(checked)
        at = checked.isoformat(timespec='milliseconds').replace('+00:00','Z')
        old, history = previous(original,today,checked)
        files = {}
        path = original/'documentos.json'
        if not path.is_file() and local:
            path = OUTPUT.parent/'documentos.json'
        # Ler o índice unha soa vez. Se non se pode ler, nunca o substituír
        # por un índice parcial composto só das novas aperturas.
        cached = None
        try:
            if path.is_file():
                cached = load(path)
                if not isinstance(cached,dict):
                    raise ValueError(path)
        except (OSError,ValueError):
            cached = None
            warn_documents()
        index = dict(cached or {})
        revisar = set()
        for r in items:
            code = r['id']
            prior = old.get(code,{})
            if ((prior.get('origin') == 'sede' or prior.get('announced'))
                    and all(prior.get(k) == r[k] for k in ('year','pub'))):
                r['announced'] = True
                entry = index.get(code)
                if (prior.get('origin') == 'sede' or not isinstance(entry,dict)
                        or not entry.get('rdfChecked') or prior.get('pendingReview')):
                    revisar.add(code)
        if cached is not None:
            if es is None:
                try:
                    packed = documents(path,items,services,today=today,previous_index=cached,revisar=revisar)
                    checked_index = json.loads(packed)
                    if not isinstance(checked_index,dict) or not checked_index:
                        raise ValueError(path)
                    files[path.name] = packed
                    index = checked_index
                except Exception:
                    # O índice é opcional e pode fallar independentemente do RDF.
                    warn_documents()
            elif index and local and path.parent != directory:
                files[path.name] = path.read_bytes()
        titulos(items,index,old)
        horarios(items,index,old)
        extra,annexes,state = ampliar(items,old,original,today,online=es is None,completo=completo,
                                      hora=madrid_local(checked).strftime('%H:%M'))
        if extra:
            prior_services = None
            for record in extra:
                check_item(record)
                code = record['id']
                if record.get('pendingReview'):
                    if prior_services is None:
                        prior_services = load(original/'servizos.json')
                    saved = prior_services.get(code,{})
                    if not all(saved.get(k) == record[k] for k in ('year','pub')):
                        raise ValueError(code)
                    services[code] = saved
                else:
                    services[code] = servizos.desde_ficha(record)
                entry = annexes.get(code) or (cached or {}).get(code)
                if isinstance(entry,dict) and all(entry.get(k)==record[k] for k in ('year','pub')):
                    index[code] = entry
            if cached is not None and index:
                files[path.name] = encode(index)
            items.extend(extra)
        files['servizos.json'] = encode(services)
        diff = changes(old,items,at)
        counts = [len(diff[k]) for k in ('added','removed','updated')]
        if any(counts):
            history['entries'].insert(0,diff)
        catalog = dict(date=today,checkedAt=at,source=SOURCE,author='Xunta de Galicia',
                       license='https://creativecommons.org/licenses/by-sa/4.0/',items=items)
        if state:
            catalog['aperturas'] = state
        files.update({'cambios.json':encode(history),'catalogo.json':encode(catalog)})
        publish(directory,files)
    print(message('{} fichas, {} altas, {} baixas, {} modificacións.',
                  '{} fichas, {} altas, {} bajas, {} modificaciones.').format(len(items),*counts))

if __name__ == '__main__':
    args = sys.argv[1:]
    local = args[:1] == ['--local']
    if local:
        args = args[1:]
    completo = args == ['--completo']
    if completo:
        args = []
    if len(args) not in (0,2):
        sys.exit('Uso: python actualizar.py [--local] [--completo | es.xml gl.xml]')
    try:
        main(*args,local=local,completo=completo)
    except (BlockingIOError,FileExistsError):
        sys.exit(message('Xa hai unha actualización en curso.', 'Ya hay una actualización en curso.'))
    except (ParseError,HTTPException,OSError) as error:
        sys.exit(message('Non se puido ler ou gardar a guía.', 'No se pudo leer o guardar la guía.')+' '+str(error))
    except ValueError as error:
        sys.exit(str(error))
