"""Lectura baixo demanda dos apartados públicos dunha única convocatoria."""
from html.parser import HTMLParser
import json
import re
import sys
if __package__:
    from .documentos import descargar, extraer
else:
    from documentos import descargar, extraer


class Apartados(HTMLParser):
    # Os títulos e as ligazóns xa os proporciona a interface de Atallo.
    ids = {'DS002': 'audience', 'DS003': 'period', 'DS005': 'documents'}
    blocks = {'p', 'div', 'br', 'li', 'h2', 'h3', 'h4', 'h5', 'h6', 'tr', 'dt', 'dd'}
    skip = {'script', 'style', 'template', 'svg', 'noscript', 'iframe', 'object', 'button'}

    def __init__(self):
        super().__init__()
        self.lines = {}
        self.parts = []
        self.current = ''
        self.depth = self.hidden = 0
        self.skip_tag = ''

    def flush(self):
        text = ' '.join(''.join(self.parts).split())
        if text and self.current:
            self.lines[self.current].append(text)
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if self.skip_tag:
            return
        if tag in self.skip:
            self.skip_tag = tag
            return
        if tag == 'div':
            a = dict(attrs)
            if not self.current:
                name = self.ids.get(a.get('id'))
                if name and name not in self.lines:
                    self.current = name
                    self.lines[name] = []
                    self.depth = 1
                return
            self.depth += 1
            if not self.hidden and ('d-none' in (a.get('class') or '').split() or 'hidden' in a):
                self.hidden = self.depth
        if self.current and tag in self.blocks:
            self.flush()

    def handle_endtag(self, tag):
        if self.skip_tag:
            if tag == self.skip_tag:
                self.skip_tag = ''
            return
        if not self.current:
            return
        if tag in self.blocks:
            self.flush()
        if tag in ('td','th'):
            self.parts.append(' ')
        if tag == 'div':
            if self.hidden == self.depth:
                self.hidden = 0
            self.depth -= 1
            if not self.depth:
                self.current = ''

    def handle_data(self, text):
        if self.current and not self.skip_tag and not self.hidden:
            self.parts.append(text)


def apartados(raw, item, lang):
    # Comproba o tamaño, idioma, código, ano e publicación antes de extraer
    # texto. Non se envían HTML, scripts nin destinos alleos ao navegador.
    extraer(raw,item,lang)
    parser = Apartados()
    parser.feed(raw.decode('utf-8'))
    parser.close()
    if parser.current:
        raise ValueError('Apartado incompleto')
    data = {k:v for k,v in parser.lines.items() if v}
    if not data:
        raise ValueError('Ficha sen apartados')
    return data


def main(code, year, pub, lang):
    if (not re.fullmatch(r'[A-Z]{2}[0-9]{3}[A-Z]',code) or not re.fullmatch(r'[1-9][0-9]{3}',year)
            or not re.fullmatch(r'[1-9][0-9]{0,5}',pub) or lang not in ('es','gl')):
        raise ValueError('Ficha incorrecta')
    item = dict(id=code,year=year,pub=pub)
    data = apartados(descargar(item,lang,12),item,lang)
    sys.stdout.buffer.write(json.dumps(data,ensure_ascii=False).encode('utf-8'))


if __name__ == '__main__':
    try:
        main(*sys.argv[1:])
    except Exception:
        sys.exit('Ficha non dispoñible')
