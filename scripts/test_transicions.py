"""Transicións entre os anuncios da sede e o catálogo diario. Sen rede."""
from contextlib import redirect_stdout, redirect_stderr
from datetime import datetime, timezone
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, mock
from xml.etree import ElementTree as ET

import actualizar as update
from scripts import aperturas, documentos, servizos
from scripts.test_actualizar import rdf
from scripts.test_aperturas import detalle, listado


CODE = 'AA000A'
PERIOD = '22/12/2026 09:00 - 30/06/2027 23:59'


class Transicions(TestCase):
    def patch(self, module, key, value):
        p = mock.patch.object(module,key,value)
        self.addCleanup(p.stop)
        p.start()

    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name)
        self.docs = self.path / 'documentos.json'
        self.docs.write_bytes(update.encode({f'AA{i:03}A':dict(year='2026',pub='1',gl={},es={})
                                             for i in range(1,13)}))
        self.announced = True
        self.open = False
        self.fail = ''
        self.closed = False
        self.periods = dict(gl=PERIOD,es=PERIOD)
        self.reads = []
        self.patch(update,'OUTPUT',self.path/'catalogo.json')
        self.patch(servizos,'MIN_ITEMS',10)
        self.patch(servizos,'load_xml',self.xml)
        self.patch(aperturas.time,'sleep',lambda n:None)
        self.patch(documentos,'descargar',self.ficha)
        scan = aperturas.actualizar
        self.patch(aperturas,'actualizar',lambda *a,**kw:scan(*a,**kw,listaxe=self.listaxe,ficha=self.ficha))

    def xml(self,lang,path):
        text = rdf(lang,range(1 if self.announced else 0,13))
        if not self.announced:
            text = text.replace('2026-01-01','2026-12-22',1)
            if ' - ' in self.periods['es']:
                text = text.replace('<fechaFin/>','<fechaFin>2027-06-30</fechaFin>',1)
        return ET.fromstring(text)

    def listaxe(self,day,n,timeout):
        if self.fail=='list':
            raise OSError('listaxe')
        return listado(n,1,CODE)

    def ficha(self,ref,lang,timeout):
        if self.fail=='detail':
            raise OSError('ficha')
        self.reads.append((ref['id'],lang))
        state = 'plazoCerrado' if self.closed else 'proximaApertura' if not self.open else 'tramiteEnPlazo'
        return detalle(ref,lang,state=state,dates=self.periods[lang])

    def sync(self,day,hour=12):
        # Decembro: UTC+1 en Madrid.
        self.reads.clear()
        with redirect_stdout(StringIO()):
            update.main(now=datetime(2026,12,day,hour-1,30,tzinfo=timezone.utc))
        items = update.load(self.path/'catalogo.json')['items']
        self.history = update.load(self.path/'cambios.json')['entries']
        return next((r for r in items if r['id']==CODE),None)

    def test_change_during_opening_day(self):
        before = self.sync(22,7)
        self.assertEqual(before['verifiedTime'],'07:30')
        self.assertFalse(before['direct'])
        self.open = True
        after = self.sync(22,12)
        self.assertTrue(after['direct'])
        self.assertEqual(self.reads,[(CODE,'gl'),(CODE,'es')])
        self.assertEqual(self.sync(22,17),after)
        self.assertEqual(self.reads,[])

    def test_a_delayed_activation_is_checked_again_after_the_announced_time(self):
        self.sync(21)
        self.assertTrue(self.sync(22,10)['openingPending'])
        self.open = True
        row = self.sync(22,16)
        self.assertTrue(row['direct'])
        self.assertNotIn('openingPending',row)

    def test_rdf_transition_rechecks_the_time_and_retries_after_network_errors(self):
        self.assertEqual(self.sync(21)['startTime'],'09:00')
        self.announced,self.open = False,True
        self.periods = {k:PERIOD.replace('09:00','12:00') for k in ('gl','es')}
        self.fail = 'detail'
        self.assertEqual(self.sync(22)['startTime'],'09:00')
        self.fail = ''
        self.assertEqual(self.sync(22,18)['startTime'],'12:00')
        self.assertEqual(self.reads,[(CODE,'gl'),(CODE,'es')])
        self.assertEqual(self.sync(23)['startTime'],'12:00')
        self.assertEqual(self.reads,[])

    def test_a_known_discrepancy_invalidates_the_old_schedule(self):
        self.sync(21)
        self.open,self.announced = True,False
        self.periods = dict(gl=PERIOD.replace('23:59','13:00'),es=PERIOD.replace('23:59','14:00'))
        row = self.sync(22)
        self.assertTrue(row['timeUnconfirmed'])
        self.assertNotIn('endTime',row)
        self.assertNotIn('startTime',row)
        self.fail = 'detail'
        self.assertNotIn('endTime',self.sync(23))
        self.fail = ''
        self.periods['gl'] = self.periods['es']
        self.assertEqual(self.sync(24)['endTime'],'14:00')

    def test_transition_with_start_time_but_no_closing_day(self):
        self.periods = {k:'22/12/2026 00:00' for k in ('gl','es')}
        self.sync(21)
        self.announced,self.open = False,True
        row = self.sync(22)
        self.assertEqual(row['startTime'],'00:00')
        self.assertEqual(row['end'],'')
        self.assertNotIn('endTime',row)

    def test_a_temporary_absence_after_opening_keeps_the_entry_and_documents(self):
        self.sync(21)
        self.announced,self.open = False,True
        published = self.sync(22)
        self.assertTrue(published['announced'])
        docs = update.load(self.docs)[CODE]
        history = self.history
        self.announced = True
        for failure,hour in [('list',7),('detail',14)]:
            self.fail = failure
            row = self.sync(23,hour)
            self.assertTrue(row['pendingReview'])
            self.assertEqual(update.load(self.docs)[CODE],docs)
            self.assertEqual(self.history,history)
        self.fail = ''
        self.announced = False
        self.assertEqual(self.sync(24),published)
        self.assertEqual(self.history,history)
        self.announced,self.closed = True,True
        self.assertIsNone(self.sync(25))
        self.assertEqual(self.history[0]['removed'][0]['id'],CODE)

    def test_no_partial_replacement_after_read_failure(self):
        raw = self.docs.read_bytes()
        load = update.load
        def damaged(path):
            if path==self.docs:
                raise PermissionError()
            return load(path)
        with mock.patch.object(update,'load',damaged),redirect_stderr(StringIO()) as warnings:
            self.assertEqual(self.sync(21)['id'],CODE)
        self.assertIn('documentos',warnings.getvalue())
        self.assertEqual(self.docs.read_bytes(),raw)

    def test_partial_or_malformed_intervals_never_turn_the_end_into_a_start(self):
        period = documentos.intervalo('Prazo: 22/12/2026 9:00 – 30/06/2027 23:59')
        self.assertEqual((period['startTime'],period['end']),('09:00','2027-06-30'))
        for value in ('22/12/2026 29:00','32/12/2026 09:00','22/12/2026','22/12/2026 00:80'):
            self.assertIsNone(documentos.intervalo(value+' - 30/06/2027 23:59'))
