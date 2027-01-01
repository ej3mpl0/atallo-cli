"""Fichas sintéticas. As probas non contactan coa Xunta."""
import gzip
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, mock

from scripts import documentos as docs
from scripts.requisitos import apartados
from actualizar import horarios, titulos


ITEM = dict(id='AA123A', year='2026', pub='2')
SEDE = 'https://sede.xunta.gal'
PUBLICO = SEDE + '/doc-invia/rest/anexos/'
PAPEL = SEDE + '/presenta/anonimo/AA123A_2026_2'


def html(lang='es'):
    return f"""<html lang="{lang}"><body>
    <a href="/{lang}/downloadpdf?ano=2026&amp;codtram=AA123A&amp;numPubAno=2&amp;idioma={lang}">Ficha</a>
    <a href="{PAPEL}" id="AA123AFICHA">Presencial</a>
    <li class="fase-margin"><strong>Inicio</strong></li>
    <a class="btn-tooltip" href="{PUBLICO}555/Outra solicitude.pdf">Relacionado</a>
    <a class="anexoAsociadoPestanaPresentacion" href="{PUBLICO}222/Anexo.pdf">Anexo <b>II</b></a>
    <a class="anexoAsociadoPestanaPresentacion" href="{SEDE}/presenta/anonimo-documento/333">Comunicación</a>
    <a class="anexoAsociadoPestanaPresentacion" href="{PUBLICO}765">Datos</a>
    <a class="anexoAsociadoPestanaPresentacion" href="{PUBLICO}22/../mal.pdf">Incorrecto</a>
    <a class="anexoAsociadoPestanaPresentacion" href="https://example.org/1/Anexo.pdf">Externo</a>
    <li class="fase-margin">Xustificación</li>
    <a class="anexoAsociadoPestanaDespois" href="{PUBLICO}444/Cálculo.ods">Táboa</a>
    </body></html>""".encode()


class Documentos(TestCase):
    def test_manual_refresh_does_not_count_cached_entries_or_date_old_files(self):
        with TemporaryDirectory() as temp, mock.patch('builtins.print'), mock.patch.object(docs.time,'sleep'):
            root = Path(temp)
            target = root/'documentos.json'
            target.write_text(json.dumps({'AA123A':{'year':'2026','pub':'2','gl':{},'es':{}}}))
            (root/'servizos.json').write_text('{"AA123A": {}}')
            (root/'catalogo.json').write_text(json.dumps({'items':[ITEM]}))
            before = target.read_bytes()
            with mock.patch.object(docs,'WEB',root), mock.patch.object(docs,'descargar') as get:
                get.side_effect = [html('gl'),OSError('sen rede')]
                with self.assertRaisesRegex(SystemExit,'Índice incompleto'):
                    docs.main(['--completo'])
                self.assertEqual(target.read_bytes(),before)
                get.side_effect = [html('gl'),html()]
                with mock.patch('actualizar.madrid_day',return_value='2027-01-03'):
                    docs.main(['--completo'])
                self.assertEqual(json.loads(target.read_text())['AA123A']['checked'],'2027-01-03')
                for lang in ('es','gl'):
                    (root/f'AA123A-{lang}.html.gz').write_bytes(gzip.compress(html(lang)))
                docs.main(['--completo','--carpeta',temp])
                self.assertNotIn('checked',json.loads(target.read_text())['AA123A'])

    def test_priority_rotates_undated_entries_but_starts_with_new_editions(self):
        rows = [dict(ITEM,id='AA12'+str(i)+'A') for i in range(3)]
        servizos = {r['id']:{} for r in rows}
        prev = {r['id']:dict(r,gl={},es={}) for r in rows}
        def order(day):
            with mock.patch.object(docs.time,'sleep'),mock.patch.object(docs,'descargar',side_effect=OSError()) as get:
                docs.actualizar_indice(rows,servizos,prev,hoxe=day)
                return [call.args[0]['id'] for call in get.call_args_list]
        self.assertNotEqual(order('2027-01-01')[0],order('2027-01-02')[0])
        del prev['AA121A']
        self.assertEqual(order('2027-01-01')[0],'AA121A')
        self.assertEqual(order('2027-01-02')[0],'AA121A')

    def test_rotate_undated_documents_and_stamp_only_complete_downloads(self):
        old = {'AA123A':dict(ITEM,gl={},es={})}
        with mock.patch.object(docs.time,'sleep'),mock.patch.object(docs,'descargar') as get:
            get.side_effect = [html('gl'),OSError()]
            self.assertEqual(docs.actualizar_indice([ITEM],{'AA123A':{}},old,hoxe='2027-01-01'),old)
            get.side_effect = [html('gl'),html()]
            current = docs.actualizar_indice([ITEM],{'AA123A':{}},old,hoxe='2027-01-02')
            self.assertEqual(current['AA123A']['checked'],'2027-01-02')
            get.reset_mock()
            self.assertEqual(docs.actualizar_indice([ITEM],{'AA123A':{}},current,hoxe='2027-01-03'),current)
            get.assert_not_called()

    def test_only_complete_truncated_titles_matching_the_edition_and_prefix(self):
        body = b'<meta property="og:title" content="AA123A - Ayuda para el comedor.">'
        info = docs.extraer(html()+body, ITEM, 'es')
        self.assertEqual(info['title'],'Ayuda para el comedor')
        self.assertNotIn('title',docs.extraer(html()+body.replace(b'AA123A',b'AA321Z'),ITEM,'es'))
        item = dict(ITEM,es={'title':'Ayuda para…'},gl={'title':'Axuda'})
        index = {'AA123A':dict(ITEM,es=info,gl={'title':'Axuda para o comedor'})}
        for delta in [dict(year='2027'),dict(pub='3'),dict(es={'title':'Otra ayuda…'})]:
            row = dict(item,**delta)
            titulos([row],index,{})
            self.assertTrue(row['es']['title'].endswith('…'))
        titulos([item],index,{})
        self.assertEqual(item['es']['title'],info['title'])
        self.assertEqual(item['gl']['title'],'Axuda')
        row = dict(item,es={'title':'Ayuda para…'})
        titulos([row],{},{'AA123A':item})
        self.assertEqual(row,item)

    def test_requirements_are_text_of_this_edition_only(self):
        body = """<div id="DS002"><div class="d-none">Título</div>
          <div><p>Familias <strong>de Galicia</strong></p><script>oculto()</script></div></div>
          <div id="DS003"><div><p>Un mes<br>día 15</p></div></div>
          <div id="DS005"><ul><li>Fotocopia</li><li>Impreso &amp; anexo</li></ul></div>
          <div id="DS007">Outros trámites</div>""".encode()
        self.assertEqual(apartados(html()+body,ITEM,'es'),dict(
            audience=['Familias de Galicia'],period=['Un mes','día 15'],documents=['Fotocopia','Impreso & anexo']))
        for raw in [html('gl')+body,html(),html()+b'<div id="DS005">inicio']:
            with self.assertRaises(ValueError):
                apartados(raw,ITEM,'es')

    def test_times_only_for_the_same_edition_dates_and_language_pair(self):
        periods = (b'<span class="days-range tramiteEnPlazo ">01/06/2026 09:00 - 15/07/2026 14:00</span>'
                   b'<span class="days-range">01/06/2026 10:00 - 15/07/2026 21:00</span>')
        item = dict(ITEM,start='2026-06-01',end='2026-07-15')
        with TemporaryDirectory() as name:
            path = Path(name)
            for lang in ['gl','es']:
                (path/f'AA123A-{lang}.html.gz').write_bytes(gzip.compress(html(lang)+periods))
            services = {'AA123A':{}}
            index = docs.actualizar_indice([item],services,{},carpeta=path)
            row = item.copy()
            horarios([row],index,{})
            self.assertEqual((row['startTime'],row['endTime']),('09:00','14:00'))
            for delta in [dict(year='2027'),dict(pub='3'),dict(end='2026-07-31')]:
                row = dict(item,**delta)
                horarios([row],index,{})
                self.assertNotIn('endTime',row)
            (path/'AA123A-es.html.gz').write_bytes(gzip.compress(html()+periods.replace(b'14:00',b'15:00')))
            index = docs.actualizar_indice([item],services,{},carpeta=path)
            self.assertNotIn('schedule',index[item['id']])

    def test_extract_real_actions_and_phases(self):
        info = docs.extraer(html(), ITEM, 'es')
        self.assertTrue(info['print'])
        self.assertEqual(info['annexes'], [
            dict(id='222',format='pdf',stage='Inicio',title='Anexo II'),
            dict(id='333',format='web',stage='Inicio',title='Comunicación'),
            dict(id='765',format='file',stage='Inicio',title='Datos'),
            dict(id='444',format='ods',stage='Xustificación',title='Táboa',later=True,filename='Cálculo.ods')
        ])
        for other in (html().replace(b'AA123AFICHA',b'XX111AFICHA'),html().replace(b'2026_2',b'2026_3')):
            self.assertNotIn('print',docs.extraer(other, ITEM, 'es'))

    def test_mismatch_and_size(self):
        for raw in (html('gl'),html().replace(b'codtram=AA123A',b'codtram=AB101A'),
                    html().replace(b'ano=2026',b'ano=2001'),html().replace(b'numPubAno=2',b'numPubAno=3'),
                    b'x'*(docs.LIMIT+1)):
            with self.assertRaises(ValueError):
                docs.extraer(raw, ITEM, 'es')

    def test_refresh_and_offline_original(self):
        with TemporaryDirectory() as name:
            path = Path(name)
            item = ITEM.copy()
            services = {'AA123A':{'es':{'formUrl':PUBLICO+'1234'}}}
            sample = b'%PDF-1.6 test'
            for lang in ['gl','es']:
                (path/f'AA123A-{lang}.html.gz').write_bytes(gzip.compress(html(lang)))
            (path/'AA123A-es.pdf').write_bytes(sample)
            index = docs.actualizar_indice([item],services,{},carpeta=path,modelos=path)
            info = index[item['id']]
            self.assertEqual(info['es']['model'],dict(id='1234',sha256=hashlib.sha256(sample).hexdigest()))
            self.assertNotIn('model',info['gl'])
            with mock.patch.object(docs,'descargar',side_effect=AssertionError('rede')):
                self.assertEqual(docs.actualizar_indice([item],services,index),index)
            # Outra convocatoria non herda os documentos se a descarga falla.
            item['year'] = '2027'
            self.assertEqual(docs.actualizar_indice([item],services,index,carpeta=path),{})
            self.assertEqual(docs.actualizar_indice([],services,index),{})

    def test_bad_document_response_does_not_replace_valid_index(self):
        old={'AA123A':{'year':'2026','pub':'2','gl':{'print':True},'es':{}}}
        with mock.patch.object(docs,'descargar',side_effect=OSError('sen rede')),mock.patch('builtins.print'):
            self.assertEqual(docs.actualizar_indice([ITEM],{'AA123A':{}},old,completo=True),old)
