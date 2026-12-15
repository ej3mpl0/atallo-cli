"""Probas da guía paxinada con HTML sintético e sen conexión á rede."""
from unittest import TestCase, mock

from actualizar import check_item, changes
from scripts import aperturas, arquivo, servizos

TODAY = '2026-12-15'
REF = dict(id='IN425B',year='2026',pub='1')
PERIOD = '22/12/2026 09:00 - 30/06/2027 23:59'


def listado(n, total=9, code='IN425B'):
    return f"""
    <div class="contedor__ext__codigo"><a href="/es/detalle-procedemento?codtram=XX111A&ano=2026&numpub=1&lang=es">Outro</a></div>
    <div class="contedor__ext__resultados__busqueda">
      <div class="contedor__ext__codigo"><a href="/es/detalle-procedemento?codtram={code}&amp;ano=2026&amp;numpub=1&amp;lang=es">{code}</a></div>
      <span class="num-act">{n}</span><span class="num-total">{total}</span>
    </div>""".encode()


def detalle(ref,lang,timeout=None,*,state='proximaApertura',dates=PERIOD):
    code = ref['id']
    return f"""<html lang="{lang}">
    <meta property="og:title" content="{code} - Axuda {lang}.">
    <a href="/{lang}/downloadpdf?ano=2026&amp;codtram={code}&amp;numPubAno=1&amp;idioma={lang}">Ficha</a>
    <div class="contedor__env__procedemento__convocatoria"><p>Para: Empresas, Persoas</p></div>
    <span class="days-range {state}">Convocatoria - {dates}</span>
    <div class="contedor__ext__info__conselleria"><p>Consellería</p></div>
    <a class="inicioSolicitude" href="https://sede.xunta.gal/presenta/novo/{code}_2026_1">Continuar</a>
    <span class="days-range tramiteEnPlazo">01/01/2026 08:00 - 01/01/2030 23:59</span>
    </html>""".encode()


class Aperturas(TestCase):
    def setUp(self):
        stop = mock.patch.object(aperturas.time,'sleep')
        stop.start()
        self.addCleanup(stop.stop)

    def test_only_the_requested_page_and_public_identifiers(self):
        self.assertEqual(aperturas.paxina(listado(3),3),(9,{'IN425B':REF}))
        for raw in [listado(2),listado(3,code='../x'),listado(3).replace(b'"/es/',b'"https://example.org/es/'),
                    listado(3).replace(b'lang=es',b'lang=gl'),b'<html></html>']:
            with self.assertRaises(ValueError):
                aperturas.paxina(raw,3)

    def test_the_first_period_must_match_in_both_languages(self):
        row,docs = aperturas.convocatoria(REF,TODAY,detalle)
        check_item(row)
        self.assertFalse(row['direct'])
        self.assertEqual(row['startTime'],'09:00')
        self.assertEqual(row['end'],'2027-06-30')
        self.assertEqual(row['es']['audience'],['Empresas','Persoas'])
        self.assertEqual(docs['schedule']['endTime'],'23:59')
        self.assertIn('codtram=IN425B',servizos.desde_ficha(row)['es']['guideUrl'])
        for mod in [dict(dates=PERIOD.replace('09:00','10:00')),dict(state='plazoCerrado')]:
            with self.assertRaises(ValueError):
                aperturas.convocatoria(REF,TODAY,lambda r,k:detalle(r,k,**(mod if k=='es' else {})))

    def test_midnight_without_an_end_and_confirmation_of_the_channel(self):
        def read(ref,lang):
            return detalle(ref,lang,dates='16/12/2026 00:00')
        row,_ = aperturas.convocatoria(REF,TODAY,read)
        check_item(row)
        self.assertEqual(row['startTime'],'00:00')
        self.assertEqual(row['end'],'')
        self.assertNotIn('endTime',row)
        self.assertFalse(row['direct'])
        active,_ = aperturas.convocatoria(REF,'2026-12-24',lambda r,k:detalle(r,k,state='tramiteEnPlazo'))
        self.assertTrue(active['direct'])
        self.assertNotIn('IN425B',str(active['es']['title']))

    def test_rotation_deduplication_and_transition_to_rdf(self):
        pages,requests = [],[]
        def fetch(day,n,timeout):
            pages.append(n)
            return listado(n)
        def read(ref,lang,timeout):
            requests.append(lang)
            return detalle(ref,lang)
        def scan(items,old,state):
            return aperturas.actualizar(items,old,state,TODAY,listaxe=fetch,ficha=read)
        extra,docs,state = scan([],{}, {})
        self.assertEqual(pages,[1,2,3,4,5])
        self.assertEqual(requests,['gl','es'])
        self.assertEqual(len(extra),1)
        self.assertIn('IN425B',docs)
        old = {r['id']:r for r in extra}
        pages.clear()
        second,_,state = scan([],old,state)
        self.assertEqual(pages,[1,2,6,7,8])
        self.assertEqual(second,extra)
        self.assertEqual(requests,['gl','es'])
        primary = dict(extra[0],direct=True)
        del primary['origin']
        del primary['verified']
        self.assertEqual(scan([primary],old,state)[0],[])
        diff = changes(old,[primary],'2026-12-22T12:00:00Z')
        self.assertEqual([len(diff[k]) for k in ('added','removed','updated')],[0,0,1])

    def test_a_partial_search_never_triggers_a_withdrawal(self):
        row,_ = aperturas.convocatoria(REF,TODAY,detalle)
        old = {'IN425B':row}
        state = {'cursor':6,'checked':TODAY}
        def fail(*args):
            raise OSError()
        def scan(listing,reader):
            return aperturas.actualizar([],old,state,'2026-12-21',listaxe=listing,ficha=reader)
        self.assertEqual(scan(fail,fail),([row],{},state))
        other = lambda day,n,t:listado(n,code='ES333A')
        self.assertEqual(scan(other,fail)[0],[row])
        def closed(r,k,t):
            return detalle(r,k,state='plazoCerrado')
        self.assertEqual(scan(other,closed)[0],[])

    def test_complete_mode_also_refreshes_recently_verified_entries(self):
        row,_ = aperturas.convocatoria(REF,TODAY,detalle)
        changed = PERIOD.replace('09:00','12:00')
        result,_,_ = aperturas.actualizar([],{'IN425B':row},{},TODAY,completo=True,
            listaxe=lambda d,n,t:listado(n,total=1),
            ficha=lambda r,k,t:detalle(r,k,dates=changed))
        self.assertEqual(result[0]['startTime'],'12:00')

    def test_unverified_candidates_survive_the_page_rotation(self):
        def page(day,n,t):
            return listado(n,code='IN425B' if n==3 else 'AA999A')
        def fail(*args):
            raise TimeoutError()
        def read(ref,lang,t):
            return detalle(ref,lang)
        rdf = [{'id':'AA999A'}]
        extra,_,state = aperturas.actualizar(rdf,{}, {},TODAY,listaxe=page,ficha=fail)
        self.assertEqual(extra,[])
        self.assertEqual(state['pending'],[REF])
        extra,_,state = aperturas.actualizar(rdf,{},state,TODAY,listaxe=page,ficha=read)
        self.assertEqual([r['id'] for r in extra],['IN425B'])
        self.assertNotIn('pending',state)


class Arquivo(TestCase):
    def page(self,lang,n=1,period=PERIOD):
        raw = listado(n,total=1).decode().replace('/es/','/'+lang+'/').replace('lang=es','lang='+lang)
        details = f'''<div class="contedor__ext__titulo"><a>Axuda {lang}.</a></div>
            <span class="days-range plazoCerrado">Prazo pechado {period}</span>'''
        return raw.replace('<span class="num-act">',details+'<span class="num-act">').encode()

    def test_closed_references_in_both_languages_have_no_channel(self):
        items = arquivo.indice(set(),self.page)
        self.assertEqual(len(items),1)
        row = items[0]
        self.assertEqual(row['gl']['title'],'Axuda gl')
        self.assertEqual(row['es']['title'],'Axuda es')
        self.assertEqual(row['startTime'],'09:00')
        self.assertEqual(row['end'],'2027-06-30')
        self.assertNotIn('direct',row)
        self.assertEqual(arquivo.indice({'IN425B'},self.page),[])

    def test_open_or_inconsistent_results_do_not_enter_the_archive(self):
        for before,after in [(b'plazoCerrado',b'tramiteEnPlazo'), (b'numpub=1',b'numpub=2'),
                             (b'09:00',b'10:00'),(b'2026',b'2025')]:
            def read(lang,n):
                raw = self.page(lang,n)
                return raw if lang=='es' else raw.replace(before,after)
            self.assertEqual(arquivo.indice(set(),read),[])

    def test_no_date_means_no_calendar_event(self):
        entries = arquivo.indice(set(),lambda lang,n:self.page(lang,n,period='Consultar datas'))
        self.assertEqual((entries[0]['start'],entries[0]['end']),('',''))
