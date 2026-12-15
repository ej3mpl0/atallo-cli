# Atallo · Trámites en Galicia

Atallo é un proxecto independente que axuda a buscar e preparar trámites. A web local e o terminal usan regras de busca, os datos públicos da Xunta e guías de preparación. Funcionan sen modelos de intelixencia artificial e sen chaves de API.

## Primeiros pasos

Precisas Node.js 22 ou 24 para desenvolver e executar as probas. Non tes que instalar paquetes. Se xa tes o repositorio, executa `git pull --ff-only` no seu cartafol. Para comezar desde cero, abre o terminal e executa estas ordes.

```sh
git clone https://github.com/ej3mpl0/atallo-cli.git
cd atallo-cli
node --version
node atallo.mjs buscar "Como renovo o título de familia numerosa?"
node atallo.mjs web --abrir
```

Se o navegador non se abre, copia o enderezo local que aparece no terminal e pégao na barra de enderezos do navegador. Escribe «Quero pescar» ou entra en **Catálogo**. Para parar o servidor local, volve ao terminal e preme Ctrl+C.

O idioma predeterminado é o galego. Podes indicalo tamén con `--gl`. Para usar o castelán, engade `--es` ou preme **ES** na web.

## Exemplos

```sh
node atallo.mjs --help
node atallo.mjs buscar "Licencia de pesca" --es --limite=5
node atallo.mjs ficha MT806A
node atallo.mjs preparar PR004A > borrador.txt
node atallo.mjs tramitar BS423A --abrir
node atallo.mjs tramitar PE405A --json
node atallo.mjs tramitar "Quero unha licenza de pesca" --gl --abrir
node atallo.mjs web --es --puerto=8080
node atallo.mjs abrir BS423A
node atallo.mjs catalogo --limite=2000 --json
```

- **buscar** amosa os resultados da busca. **ficha** permite consultar un trámite polo seu código e **preparar** xera unha lista de pasos en formato de texto. Os códigos oficiais teñen seis caracteres. ALQUILER, PADRON, EXPEDIENTES e VIDA son accesos informativos de Atallo.
- **web** inicia o servidor local en 127.0.0.1. Usa o servidor incluído para que funcionen os módulos, os PDF e a conexión co terminal.
- **tramitar** permite escoller entre varias opcións cando hai dúbidas. Amosa os pasos para rematar pola canle indicada na ficha e, cando están dispoñibles, as ligazóns ao servizo oficial e ao modelo en branco. Xera unha ligazón privada dun só uso para que vexas no terminal cantos pasos da lista marcaches. Tes dous minutos para abrila. Non a compartas. A sesión dura vinte minutos e podes pechala antes. Con `--abrir` ábrese só a web local. Con `--json` só se consultan datos e opcións, sen iniciar o servidor. Se indicas un código, `finishSteps` recolle as instrucións adicionais, `startUrl` contén a ligazón ao servizo e `formUrl` contén a ligazón ao modelo en branco. Se falta unha ligazón, o seu valor é `null`.
- **abrir** leva á ficha oficial. Para iniciar unha solicitude, utiliza a ligazón da web ao servizo responsable e comproba alí o prazo, os requisitos e o modelo vixente.

## Conversa e documentos

Podes preguntar polo prazo, pola documentación ou por como presentar a solicitude. En cada procedemento podes organizar os teus datos e obter unha folla de preparación. As guías específicas cobren unha selección de trámites. Para os demais, Atallo adapta os pasos xerais á información publicada. O procedemento PR004A serve para escritos dirixidos á Xunta cando non existe unha canle ou modelo específico.

Para a pesca marítima de recreo en superficie podes preparar un borrador do modelo PE405A. Para a pesca fluvial podes obter unha ficha de apoio nalgúns dos supostos do procedemento MT806A. Se queres facer unha proba, escolle os datos de exemplo. Para outros trámites tamén podes abrir un PDF local con campos de texto AcroForm compatibles. O editor non admite ficheiros asinados, cifrados ou con campos XFA. Conserva o orixinal e usa o modelo oficial cando corresponda.

**Revisa que o PDF estea ben.** Comproba en todas as páxinas os nomes, as datas, os enderezos, os campos baleiros, as opcións marcadas, os anexos e as declaracións. As follas de apoio e os borradores carecen de validez administrativa. Non os presentes como se fosen a solicitude oficial.

A identificación, o pagamento, a sinatura e o rexistro fanse no servizo oficial. Garda o xustificante da presentación. Atallo non ten acceso á túa sesión de Chave365 nin recupera datos da túa conta da Xunta.

## Privacidade

Evita incluír datos persoais nas buscas ou nas ordes porque poden quedar no historial do terminal. Non escribas contrasinais nin códigos SMS en Atallo. O perfil é opcional. Podes reutilizar os datos na mesma lapela do navegador ata que borres o perfil, recargues a páxina ou saias dela. O navegador tamén che pode ofrecer a opción de cubrir os campos automaticamente.

Os PDF prepáranse no teu dispositivo. Os ficheiros que gardes e os datos que copies no portapapeis poden quedar no dispositivo mesmo despois de saíres de Atallo.

O servidor está pensado para unha soa persoa nun equipo de confianza. Non o expoñas á rede. Recibe as buscas locais e, cando vinculas a web co terminal, tamén recibe o código do trámite e os pasos que marcaches. A sesión usa unha cookie HttpOnly con SameSite=Strict. Os datos do perfil e os documentos seleccionados non se envían á API local. Ao abrir unha ligazón externa, pasarás ao servizo de destino.

### API local

Envía as peticións POST en formato JSON desde a mesma orixe, co mesmo protocolo, o mesmo nome de servidor e o mesmo porto.

| Ruta | Corpo | Resultado |
| --- | --- | --- |
| `/api/buscar` | `{"q":"licenza de pesca","lang":"gl"}` | Resultados ou catálogo se a consulta está baleira |
| `/api/vincular` | `{"code":"…"}` | Uso único da ligazón |
| `/api/estado` | `{}` | Código, idioma e marcas da sesión |
| `/api/progreso` | `{"id":"BS423A","checks":[true,false,false,false]}` | Estado actualizado |
| `/api/cerrar` | `{}` | Revogación da sesión |

## Actualización e probas

```sh
node atallo.mjs actualizar
python3 scripts/servizos.py --catalog web/catalogo.json --output web/servizos.json
node --test
node comparar.mjs
```

A actualización require Python 3.9 ou posterior e conexión a Internet. Descarga o ficheiro RDF da Xunta nos dous idiomas e comproba a coherencia das edicións antes de substituír `web/catalogo.json`. Reinicia o servidor para aplicar os cambios. A segunda orde actualiza as ligazóns e os datos complementarios. As guías e os modelos revísanse por separado. A web usa a información complementaria só cando coinciden o código, o ano e a publicación. Comproba sempre as condicións na ficha oficial.

As probas cobren o buscador, a selección do idioma, os recursos da web e a sesión local. A comparación usa a mostra sintética de `consultas.json` para comprobar os códigos suxeridos.

## Fontes e licenzas

- [Xunta de Galicia · Guía de procedementos e servizos](https://abertos.xunta.gal/catalogo/administracion-publica/-/dataset/0035/guia-procedementos-servizos-xunta-galicia). RDF en [galego](https://www.xunta.gal/eservizos/-/rdf/) e [castelán](https://www.xunta.gal/es/eservizos/-/rdf/). Seleccionáronse, combináronse e normalizáronse os datos para JSON. Os datos adaptados distribúense baixo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [Ficha PE405A](https://sede.xunta.gal/gl/detalle-procedemento?codtram=PE405A), [ficha MT806A](https://sede.xunta.gal/gl/detalle-procedemento?codtram=MT806A) e [presentación na sede](https://sede.xunta.gal/gl/como-podo/presentar-unha-solicitude).
- DM Sans e Source Serif 4 baixo SIL Open Font License. Consulta [OFL-DMSans.txt](web/OFL-DMSans.txt) e [OFL-SourceSerif.txt](web/OFL-SourceSerif.txt).
- pdf-lib e as súas dependencias inclúen os seus avisos de autoría e licenzas en [pdf-lib-licenses.txt](web/pdf-lib-licenses.txt).
