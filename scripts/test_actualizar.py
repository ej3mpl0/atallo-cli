"""Probas sen rede. Executar con python -m unittest scripts.test_actualizar."""
from contextlib import redirect_stderr, redirect_stdout
from datetime import datetime, timezone
from io import BytesIO, StringIO
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
from threading import Event
from unittest import TestCase, main, mock
from xml.etree.ElementTree import ParseError
import json
import os
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
if __name__ == '__main__':
    sys.path.insert(0,str(ROOT))
import actualizar as update
from scripts import servizos

def rdf(lang, codes=range(12)):
    title = 'Axuda' if lang == 'gl' else 'Ayuda'
    parts = ['<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="urn:guia">']
    for i in codes:
        code = f'AA{i:03}A'
        parts.append(f"""
        <Procedimiento rdf:about="#Proc_{code}">
          <identifier>{code}</identifier><title>{title}   {code}.</title>
          <fechaInicio>2026-01-01</fechaInicio><fechaFin/>
          <subject><Concept><prefLabel>Campo</prefLabel><prefLabel>Mar</prefLabel></Concept></subject>
          <audience><Concept><prefLabel>Persoas</prefLabel><prefLabel>???</prefLabel></Concept></audience>
          <type><Service><title>Servizo</title></Service></type>
          <enlaceSolicitud><EnlaceSolicitud>
            <page rdf:resource="https://sede.xunta.gal/detalle-procedemento?codtram={code}&amp;ano=2026&amp;numPubAno=1&amp;lang={lang}"/>
          </EnlaceSolicitud></enlaceSolicitud>
          <tramite rdf:resource="#web_{code}"/><tramite rdf:resource="#papel_{code}"/>
        </Procedimiento>
        <TramiteOnline rdf:about="#web_{code}">
          <procedimiento rdf:resource="#Proc_{code}"/>
          <page rdf:resource="https://sede.xunta.gal/presenta/novo/{code}_2026_1"/>
        </TramiteOnline>
        <TramitePresencial rdf:about="#papel_{code}">
          <procedimiento rdf:resource="#Proc_{code}"/>
          <page rdf:resource="nullrest/anexos/{i}"/>
        </TramitePresencial>""")
    return ''.join(parts)+'</rdf:RDF>'

def utc(day, hour=12):
    return datetime(2026,6,day,hour,30,tzinfo=timezone.utc)

class Response(BytesIO):
    status = 200
    def __init__(self, data, length=None):
        super().__init__(data)
        self.headers = {'Content-Length':str(length)} if length is not None else {}

    def geturl(self):
        return servizos.ORIGIN

class UpdateTest(TestCase):
    def patched(self, target, key, value):
        patch = mock.patch.object(target,key,value)
        self.addCleanup(patch.stop)
        return patch.start()

    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.web = self.root/'web'
        self.web.mkdir()
        self.es, self.gl = self.root/'es.xml', self.root/'gl.xml'
        self.patched(update,'OUTPUT',self.web/'catalogo.json')
        self.patched(servizos,'MIN_ITEMS',10)
        self.opener = self.patched(servizos,'build_opener',mock.Mock())
        self.request = self.opener.return_value.open
        self.request.side_effect = AssertionError('Acceso á rede')
        self.index = self.patched(update,'documents',mock.Mock(side_effect=AssertionError('Índice real')))
        self.patched(update,'ampliar',mock.Mock(return_value=([],{},{})))
        self.inputs()

    def inputs(self, codes=range(12)):
        for path, lang in ((self.es,'es'),(self.gl,'gl')):
            path.write_text(rdf(lang,codes),encoding='utf-8')

    def edit(self, old, new, *paths):
        for path in paths or (self.es,self.gl):
            data = path.read_text(encoding='utf-8')
            self.assertIn(old,data)
            path.write_text(data.replace(old,new,1),encoding='utf-8')

    def refresh(self, day=1, hour=12):
        with redirect_stdout(StringIO()) as output:
            update.main(self.es,self.gl,now=utc(day,hour))
        return output.getvalue()

    def read(self,name):
        return json.loads((self.web/(name+'.json')).read_text(encoding='utf-8'))

    def snapshot(self):
        return {p.name:p.read_bytes() for p in self.web.iterdir()}

    def test_local_keeps_git_files_and_remembers_earlier_removals(self):
        self.refresh()
        (self.web/'documentos.json').write_bytes(b'{"keep":true}')
        before = self.snapshot()
        dest = self.root/'.atallo'
        self.inputs(range(1,13))
        with redirect_stdout(StringIO()):
            update.main(self.es,self.gl,now=utc(2),local=True)
            update.main(self.es,self.gl,now=utc(3),local=True)
        self.assertEqual(self.snapshot(),before)
        self.assertEqual((dest/'documentos.json').read_bytes(),before['documentos.json'])
        changes = json.loads((dest/'cambios.json').read_bytes())
        self.assertEqual(len(changes['entries']),1)
        self.assertEqual(changes['entries'][0]['removed'][0]['id'],'AA000A')
        self.assertEqual(changes['entries'][0]['added'][0]['id'],'AA012A')
        self.assertEqual(json.loads((dest/'catalogo.json').read_bytes())['date'],'2026-06-03')

    def test_import_and_no_change(self):
        (self.web/'documentos.json').write_bytes(b'{"keep":true}')
        self.refresh(hour=22)
        catalog = self.read('catalogo')
        self.assertEqual(catalog['date'],'2026-06-02')
        self.assertEqual(catalog['checkedAt'],'2026-06-01T22:30:00.000Z')
        self.assertEqual(catalog['source'],update.SOURCE)
        self.assertEqual(len(catalog['items']),12)
        first = catalog['items'][0]
        self.assertEqual(first,dict(id='AA000A',year='2026',pub='1',start='2026-01-01',end='',direct=True,
            gl=dict(title='Axuda AA000A',topics=['Campo','Mar'],audience=['Persoas']),
            es=dict(title='Ayuda AA000A',topics=['Campo','Mar'],audience=['Persoas'])))
        service = self.read('servizos')['AA000A']
        self.assertEqual(set(service),{'year','pub','paper','gl','es'})
        self.assertTrue(service['paper'])
        self.assertEqual(service['gl']['formUrl'],servizos.ANNEX+'0')
        self.assertIn('titulo=Ayuda+AA000A.',service['es']['guideUrl'])
        history = dict(version=1,since='2026-06-02',entries=[])
        self.assertEqual(self.read('cambios'),history)
        self.inputs(range(11,-1,-1))
        self.edit('Campo</prefLabel><prefLabel>Mar','Mar</prefLabel><prefLabel>Campo')
        self.edit('Axuda   AA000A.','Axuda AA000A',self.gl)
        self.edit('Servizo','Outro',self.gl)
        self.refresh(day=3)
        self.assertEqual(self.read('catalogo')['checkedAt'],'2026-06-03T12:30:00.000Z')
        self.assertEqual(self.read('servizos')['AA011A']['gl']['type'],'Outro')
        self.assertEqual(self.read('cambios'),history)
        self.assertEqual(self.read('documentos'),{'keep':True})
        self.index.assert_not_called()
        self.opener.assert_not_called()

    def test_legacy_and_incremental_changes(self):
        self.refresh()
        original = self.read('catalogo')
        del original['checkedAt']
        (self.web/'catalogo.json').write_text(json.dumps(original),encoding='utf-8')
        (self.web/'cambios.json').unlink()
        self.inputs(range(1,13))
        self.edit('<fechaFin/>','<fechaFin>2027-01-01</fechaFin>')
        self.edit('Ayuda   AA002A','Outra   AA002A',self.es)
        self.edit('AA003A_2026_1','AA003A_2026_2',self.gl)
        self.edit('AA004A&amp;ano=2026&amp;numPubAno=1','AA004A&amp;ano=2027&amp;numPubAno=2')
        self.refresh(day=2)
        current = self.read('catalogo')
        entries = self.read('cambios')
        self.assertEqual(entries['since'],'2026-06-01')
        first = dict(at=current['checkedAt'],added=[current['items'][-1]],removed=[original['items'][0]],
                     updated=[dict(before=original['items'][i],after=current['items'][i-1]) for i in range(1,5)])
        self.assertEqual(entries['entries'],[first])
        self.assertFalse(current['items'][2]['direct'])
        self.assertEqual(self.read('servizos')['AA004A']['pub'],'2')
        self.refresh(day=3)
        self.assertEqual(self.read('cambios'),entries)
        self.edit('Persoas','Familias',self.gl)
        self.edit('Campo','Terra',self.es)
        self.refresh(day=4)
        latest, earlier = self.read('cambios')['entries']
        self.assertEqual(earlier,first)
        self.assertEqual(latest['at'],'2026-06-04T12:30:00.000Z')
        self.assertEqual(len(latest['updated']),1)

    def test_annex_and_portal_diffs_use_only_complete_matching_editions(self):
        self.refresh()
        item = self.read('catalogo')['items'][0]
        code = item['id']
        one = dict(id='11',title='Anexo   I.',stage='Inicio',format='pdf')
        two = dict(id='12',title='Anexo II',stage='Fin',format='web',later=True)
        def doc(annexes):
            return dict(year=item['year'],pub=item['pub'],es=dict(annexes=annexes),gl=dict(annexes=annexes))
        old = doc([two,one])
        def delta(new,**kwargs):
            return update.changes({code:item},[item],'2026-06-02T10:00:00Z',
                                  docs=({code:old},{code:new}),**kwargs)['updated']
        for value in (None, {}, dict(old,gl=None), dict(old,pub='5'), doc([{}]),doc([one,one]),
                      dict(doc([dict(one,title=' Anexo I '),two]),checked='2026-06-02')):
            self.assertEqual(delta(value),[])
        modified = doc([dict(one,stage='Fin',format='docx'),dict(two,id='13')])
        portal = self.read('servizos')
        after = dict(portal[code],gl=dict(portal[code]['gl'], serviceUrl='https://sede.xunta.gal/'))
        pair, = delta(modified,services=(portal,{code:after}))
        self.assertEqual(pair['channels'],['portal'])
        for lang in ('es','gl'):
            a,b,c = pair['annexes'][lang]
            self.assertEqual((a['id'],a['before']['stage'],a['after']['format']),('11','Inicio','docx'))
            self.assertIsNone(b['after'])
            self.assertIsNone(c['before'])
        self.assertNotIn('serviceUrl',str(pair))

    def test_unpublished_index_cannot_report_a_removed_annex(self):
        self.refresh()
        annex = dict(id='1797204',title='Anexo V',format='pdf',stage='Inicio')
        docs = self.web/'documentos.json'
        before = dict(year='2026',pub='1',gl=dict(annexes=[annex]),es=dict(annexes=[annex]))
        docs.write_bytes(update.encode({'AA000A':before}))
        self.index.side_effect = None
        self.index.return_value = update.encode({'AA000A':dict(before,es={},gl={})})
        self.request.side_effect = lambda url,**kw: Response(rdf('es' if '/es/' in url else 'gl').encode())
        replace = Path.replace
        def fail(path,target):
            if path.name == 'documentos.json':
                raise PermissionError(target)
            return replace(path,target)
        with mock.patch.object(Path,'replace',fail),redirect_stderr(StringIO()),redirect_stdout(StringIO()):
            update.main(now=utc(2))
        self.assertEqual(self.read('cambios')['entries'],[])
        with redirect_stdout(StringIO()):
            update.main(now=utc(3))
        delta, = self.read('cambios')['entries'][0]['updated']
        self.assertEqual(delta['annexes']['gl'][0]['id'],'1797204')
        self.assertIsNone(delta['annexes']['es'][0]['after'])

    def test_invalid_or_partial_editions(self):
        self.refresh()
        original = self.snapshot()
        for old,new in (('2026-01-01','2026-02-29'),('2026-01-01','20260101'),
                        ('2026-01-01','2026-01-02'),('<fechaFin/>','<fechaFin>2025-01-01</fechaFin>'),
                        ('<fechaFin/>','<fechaFin>2026-01-03</fechaFin>'),
                        ('#Proc_AA000A','#Proc_AX000A'),('codtram=AA000A','codtram=XX000A'),
                        ('numPubAno=1','numPubAno=0'),('numPubAno=1','numPubAno=2'),
                        ('ano=2026','ano=2025'),('lang=gl','lang=es'),('Axuda   AA000A.','  '),
                        ('</rdf:RDF>',''),('<rdf:RDF','<!DOCTYPE x><rdf:RDF')):
            with self.subTest(old=old,new=new):
                self.inputs()
                self.edit(old,new,self.gl)
                with self.assertRaises((ParseError,ValueError)):
                    self.refresh(day=2)
                self.assertEqual(self.snapshot(),original)
        for codes in (range(9), range(2,12), range(2,14), [0]*12):
            self.inputs(codes)
            with self.assertRaises(ValueError):
                self.refresh(day=2)
            self.assertEqual(self.snapshot(),original)
        self.inputs()
        self.gl.write_text(rdf('gl',range(1,13)),encoding='utf-8')
        with self.assertRaises(ValueError):
            self.refresh(day=2)
        self.assertEqual(self.snapshot(),original)

    def test_invalid_local_state(self):
        self.refresh()
        original = self.snapshot()
        for name,value in [('catalogo.json',b'{'),('cambios.json',b'{"version":2}'),
                           ('cambios.json',b'{"version":1,"since":"2026-01-01","entries":[{}]}')]:
            (self.web/name).write_bytes(value)
            with self.assertRaises(ValueError):
                self.refresh(day=2)
            self.assertEqual(self.snapshot(),{**original,name:value})
            (self.web/name).write_bytes(original[name])

    def test_downloads_once_per_language_without_document_index(self):
        self.request.side_effect = lambda url,**kw: Response(rdf('es' if '/es/' in url else 'gl').encode())
        with redirect_stdout(StringIO()):
            update.main(now=utc(1))
        self.assertCountEqual([call.args[0] for call in self.request.call_args_list],
                         [servizos.ORIGIN+'es/eservizos/-/rdf/',servizos.ORIGIN+'eservizos/-/rdf/'])
        self.index.assert_not_called()
        self.assertEqual(len(self.read('servizos')),len(self.read('catalogo')['items']))

    def test_download_limits(self):
        self.patched(servizos,'LIMIT',10)
        external = Response(b'<a/>')
        external.geturl = lambda: 'https://www.xunta.gal.example/'
        partial = Response(b'<a/>')
        partial.status = 206
        for response in (Response(b'<a/>',6), Response(b'<a/>',11), Response(b'<a/>       '),external,partial):
            self.request.side_effect = [response]
            with self.assertRaises(ValueError):
                servizos.load_xml('es',None)
        release = Event()
        def delayed(*args,**kwargs):
            release.wait(2)
            return Response(b'<a/>')
        self.request.side_effect = delayed
        try:
            with mock.patch.object(servizos,'TIMEOUT',0.05):
                with self.assertRaises(TimeoutError):
                    servizos.load_xml('gl',None)
        finally:
            release.set()
        with self.assertRaises(ValueError):
            servizos.XuntaRedirect().redirect_request(None,None,302,None,None,'http://www.xunta.gal/')
        self.assertEqual(self.snapshot(),{})

    def test_document_index_error_preserves_last_copy(self):
        self.refresh()
        docs = self.web/'documentos.json'
        docs.write_bytes(b'{"old":1}')
        self.index.side_effect = RuntimeError('Fallo do índice')
        self.request.side_effect = lambda url,**kw: Response(rdf('es' if '/es/' in url else 'gl',range(1,13)).encode())
        with redirect_stdout(StringIO()), redirect_stderr(StringIO()) as warnings:
            update.main(now=utc(2))
        self.assertIn('documentos',warnings.getvalue())
        self.index.assert_called_once()
        self.assertEqual(docs.read_bytes(),b'{"old":1}')
        self.assertIn('AA012A',self.read('servizos'))
        self.assertEqual(self.read('catalogo')['date'],'2026-06-02')
        self.assertEqual(self.read('cambios')['entries'][0]['added'][0]['id'],'AA012A')

    def test_documents_and_rollback(self):
        self.refresh()
        docs = self.web/'documentos.json'
        docs.write_bytes(b'{"old":1}')
        original = self.snapshot()
        self.index.side_effect = None
        self.index.return_value = b'{"new":1}'
        def network():
            self.request.side_effect = lambda url,**kw: Response(rdf('es' if '/es/' in url else 'gl',range(1,13)).encode())
            with redirect_stdout(StringIO()):
                update.main(now=utc(2))
        replace = Path.replace
        def fail(path,target):
            if path.name == failure:
                raise PermissionError(target)
            return replace(path,target)
        with mock.patch.object(Path,'replace',fail):
            for failure in ('servizos.json','cambios.json','catalogo.json'):
                with self.assertRaises(PermissionError):
                    network()
                self.assertEqual(self.snapshot(),original)
            failure = 'documentos.json'
            with redirect_stderr(StringIO()) as warnings:
                network()
            self.assertTrue(warnings.getvalue())
            self.assertEqual(docs.read_bytes(),original['documentos.json'])
            self.assertEqual(self.read('catalogo')['date'],'2026-06-02')
        network()
        self.assertEqual(self.read('documentos'),{'new':1})
        path, items, services = self.index.call_args.args
        self.assertEqual((path,items,services),(docs,self.read('catalogo')['items'],self.read('servizos')))

    def test_recover_after_process_exit(self):
        self.refresh()
        (self.web/'cambios.json').unlink()
        original = self.snapshot()
        fault = """
import os, sys
from pathlib import Path
import actualizar as update
web = Path(sys.argv[1])
replace = Path.replace
def interrupt(path, target):
    if path.name == 'catalogo.json':
        os._exit(7)
    return replace(path,target)
Path.replace = interrupt
with update.servizos.writer(web):
    update.publish(web,{name:b'new' for name in update.FILES})
"""
        child = subprocess.run([sys.executable,'-B','-c',fault,self.web],cwd=ROOT,timeout=10)
        self.assertEqual(child.returncode,7)
        self.assertEqual((self.web/'servizos.json').read_bytes(),b'new')
        self.gl.write_bytes(b'<')
        with self.assertRaises(ParseError):
            self.refresh(day=2)
        self.assertEqual(self.snapshot(),original)

    def test_cli_and_competing_writers(self):
        (self.root/'scripts').mkdir()
        for filename in ('actualizar.py','scripts/servizos.py'):
            copyfile(ROOT/filename,self.root/filename)
        def run(*args,lang='gl'):
            return subprocess.run([sys.executable,'-B',*args],cwd=self.root,capture_output=True,
                timeout=20,encoding='utf-8',env=dict(os.environ,ATALLO_LANG=lang,PYTHONIOENCODING='utf-8'))
        self.assertNotEqual(run('actualizar.py','es.xml').returncode,0)
        self.assertNotEqual(run('actualizar.py','es.xml','gl.xml').returncode,0)
        self.assertEqual(self.snapshot(),{})
        self.inputs(range(500))
        with servizos.writer(self.web):
            blocked = run('actualizar.py','es.xml','gl.xml')
            self.assertNotEqual(blocked.returncode,0)
            self.assertIn('en curso',blocked.stderr)
            services = ['scripts/servizos.py','--es','es.xml','--gl','gl.xml','--output','web/servizos.json']
            self.assertIn('en curso',run(*services).stderr)
        self.assertEqual(self.snapshot(),{})
        for lang,text in (('gl','baixas'),('es','bajas')):
            process = run('actualizar.py','es.xml','gl.xml',lang=lang)
            self.assertEqual(process.returncode,0,process.stderr)
            self.assertIn(text,process.stdout)
            self.assertEqual(len(process.stdout.splitlines()),1)
        self.assertEqual(len(self.read('catalogo')['items']),500)
        self.assertEqual(self.read('cambios')['entries'],[])
        original = self.snapshot()
        services.extend(['--catalog','web/catalogo.json'])
        process = run(*services)
        self.assertEqual(process.returncode,0,process.stderr)
        self.assertEqual(self.read('servizos'),json.loads(original['servizos.json']))
        self.edit('2026-01-01','2026-02-01')
        before = self.snapshot()
        self.assertNotEqual(run(*services).returncode,0)
        self.assertEqual(self.snapshot(),before)

    def test_madrid_without_tzdata(self):
        self.patched(update,'MADRID',None)
        for stamp,day in [('2026-03-28T22:30','2026-03-28'),('2026-03-29T22:30','2026-03-30'),
                          ('2026-10-24T22:30','2026-10-25'),('2026-10-25T22:30','2026-10-25'),
                          ('2026-12-31T23:30','2027-01-01')]:
            self.assertEqual(update.madrid_day(datetime.fromisoformat(stamp+'+00:00')),day)

if __name__ == '__main__':
    main()
