from pathlib import Path
import re
import json
import pymupdf as fitz

RAIZ = Path(__file__).resolve().parent.parent
PDF = RAIZ / 'HTML_CSS/landpage/Alisson.pdf'
SAIDA = RAIZ / 'HTML_CSS/landpage/dados/artigos.json'
PADRAO = re.compile(r'^Art\.\s*\d+[º°o]?(?:[-–][A-Z](?=[.\s]|$))?')
SECOES = dict(zip([1,19,25,27,30,40,53,54,61,65,66,68,74,75,77,79,85,89,94,96,98,104,105,108,130,133,138,156,163,169,171,172,186,194], ['LEP','JECRIM','INTERCEPTAÇÃO TELEFÔNICA','CRIMES DE TRÂNSITO','ESTATUTO DO IDOSO','LICITAÇÃO E CONTRATO','RESOLUÇÃO CNPCP Nº 1/2014','COMBATE AO CRIME ORGANIZADO','PORTARIA Nº 210/2014','RESOLUÇÃO CNPCP Nº 3/2009','RACISMO','PROCESSO ADMINISTRATIVO','RESOLUÇÃO CNPCP Nº 9/2009','LEI Nº 11.671/2008','DECRETO Nº 7.626/2011','ESTATUTO DA JUVENTUDE','CRIMES ELEITORAIS','PORTARIA Nº 1/2014','PNDH-3','LC Nº 422/2019','ORCRIM','TORTURA','LC Nº 106/2007','ECA','ABUSO DE AUTORIDADE','LAVAGEM DE DINHEIRO','CÓDIGO PENITENCIÁRIO PE','MARIA DA PENHA','ESTATUTO DO DESARMAMENTO','HEDIONDOS','PRISÃO TEMPORÁRIA','DROGAS','MEIO AMBIENTE','IMPROBIDADE ADMINISTRATIVA']))

def extrair(pdf):
    artigos = []
    atual = None
    secao = None
    with fitz.open(pdf) as doc:
        for pagina in doc:
            numero = pagina.number + 1
            if numero < 3:
                continue
            if numero - 2 in SECOES:
                secao = SECOES[numero - 2]
                atual = None
            largura, altura = pagina.rect.width, pagina.rect.height
            blocos = [b for b in pagina.get_text('blocks') if b[6] == 0 and b[1] >= altura*.055 and b[3] <= altura*.965]
            blocos.sort(key=lambda b: (b[0] >= largura/2, b[1], b[0]))
            for b in blocos:
                for linha in b[4].splitlines():
                    texto = ' '.join(linha.split())
                    if not texto:
                        continue
                    if re.match(r'^(TÍTULO|CAPÍTULO|SUBCAPÍTULO|SEÇÃO|SUBSEÇÃO)\s+[IVXLCDM]+\b', texto, re.I):
                        atual = None
                        continue
                    # Ignora títulos centralizados que ocupam um bloco próprio.
                    if b[0] % largura > 0 and (b[0] - (largura/2 if b[0]>=largura/2 else 0)) > largura*.095 and not PADRAO.match(texto):
                        continue
                    m = PADRAO.match(texto)
                    if m:
                        ordem = len(artigos)+1
                        atual = dict(id=f'alisson-art-{ordem:04d}', documentoId='alisson', legislacao=secao, artigo=m.group(), pagina=numero, paginaFinal=numero, paginaImpressa=numero-2, ordem=ordem, texto=texto, arquivo='./Alisson.pdf')
                        artigos.append(atual)
                    elif atual is not None:
                        atual['texto'] += ' ' + texto
                        atual['paginaFinal'] = numero
    return artigos

if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--pdf', type=Path, default=PDF)
    parser.add_argument('--saida', type=Path, default=SAIDA)
    args = parser.parse_args()
    artigos = extrair(args.pdf)
    args.saida.parent.mkdir(parents=True, exist_ok=True)
    args.saida.write_text(json.dumps(artigos, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'{len(artigos)} artigos extraídos: {args.saida}')
