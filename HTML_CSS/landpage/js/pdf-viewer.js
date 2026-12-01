
import * as pdfjs from
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs";

pdfjs.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";

const URL_PDF = "./Alisson.pdf";

let documentoPDF = null;
let paginaAtual = 1;
let zoom = 1;
let renderizando = false;

let artigoSelecionado = null;
let rolarParaArtigo = false;

const canvas = document.getElementById("pdfCanvas");
const contexto = canvas.getContext("2d");

const container = document.getElementById("containerPDF");
const camadaDestaque = document.getElementById("camadaDestaque");

const campoPagina = document.getElementById("numeroPagina");
const totalPaginas = document.getElementById("totalPaginas");
const status = document.getElementById("statusVisualizador");

const btnAnterior = document.getElementById("paginaAnterior");
const btnProxima = document.getElementById("proximaPagina");

const btnDiminuir = document.getElementById("diminuirZoom");
const btnAumentar = document.getElementById("aumentarZoom");

const nivelZoom = document.getElementById("nivelZoom");

const progressoLeitura =
    document.getElementById("progressoLeitura");

const porcentagemLeitura =
    document.getElementById("porcentagemLeitura");


function atualizarProgressoLeitura() {

    if (!documentoPDF) {

        return;
    }

    const porcentagem = Math.min(

        100,

        (paginaAtual / documentoPDF.numPages) * 100

    );

    progressoLeitura.style.width =
        porcentagem + "%";

    porcentagemLeitura.textContent =
        porcentagem.toFixed(1).replace(".", ",") + "%";

}


// Normaliza o texto para facilitar a comparação

function normalizarTexto(texto) {

    return String(texto || "")

        .normalize("NFKD")

        .toLowerCase()

        .replace(/[\u0300-\u036f]/g, "")

        .replace(/[º°]/g, "o")

        .replace(/[^a-z0-9]/g, "");
}


// Busca o artigo no IndexedDB

async function buscarArtigoPorId(artigoId) {

    if (!artigoId) {

        return null;
    }

    if (typeof importacaoOficialPronta !== "undefined") {

        await importacaoOficialPronta;
    }

    const banco = await abrirBanco();

    return new Promise((resolve, reject) => {

        const transacao = banco.transaction(
            "trechos",
            "readonly"
        );

        const requisicao = transacao
            .objectStore("trechos")
            .index("documentoId")
            .getAll("alisson");

        requisicao.onsuccess = () => {

            const artigo = requisicao.result.find(
                item => item.artigoId === artigoId
            );

            resolve(artigo || null);
        };

        requisicao.onerror = () => {

            reject(requisicao.error);
        };

        transacao.oncomplete = () => banco.close();

        transacao.onabort = () => banco.close();
    });
}


// Carrega o PDF e interpreta a URL

async function carregarPDF() {

    try {

        status.textContent = "Carregando PDF...";

        documentoPDF = await pdfjs.getDocument({

            url: URL_PDF,

            isEvalSupported: false

        }).promise;

        totalPaginas.textContent =
            documentoPDF.numPages;

        campoPagina.max =
            documentoPDF.numPages;

        const parametros = new URLSearchParams(
            window.location.search
        );

        const paginaSolicitada = Number(
            parametros.get("pagina")
        );

        const artigoId = parametros.get("artigo");

        if (

            Number.isInteger(paginaSolicitada) &&

            paginaSolicitada >= 1 &&

            paginaSolicitada <= documentoPDF.numPages

        ) {

            paginaAtual = paginaSolicitada;
        }

        // Verifica se um artigo foi solicitado

        if (artigoId) {

            try {

                artigoSelecionado =
                    await buscarArtigoPorId(artigoId);

                if (artigoSelecionado) {

                    console.log(
                        "Artigo selecionado:",
                        artigoSelecionado
                    );

                    if (
                        artigoSelecionado.pagina >= 1 &&
                        artigoSelecionado.pagina <=
                        documentoPDF.numPages
                    ) {

                        paginaAtual =
                            artigoSelecionado.pagina;
                    }

                    rolarParaArtigo = true;

                } else {

                    console.warn(
                        "Artigo não encontrado:",
                        artigoId
                    );
                }

            } catch (erro) {

                console.warn(
                    "Erro ao consultar artigo:",
                    erro
                );
            }
        }

        await renderizarPagina(paginaAtual);

        // Rolagem comum quando não há artigo localizado

        if (

            parametros.has("pagina") &&

            !camadaDestaque.firstElementChild

        ) {

            document.getElementById("visualizadorPDF")
                .scrollIntoView({

                    behavior: "smooth"

                });
        }

    } catch (erro) {

        status.textContent =
            "Erro ao carregar PDF: " + erro.message;

        console.error(erro);
    }
}


// Organiza os itens de texto nas duas colunas

function organizarItens(itens, larguraPagina) {

    const esquerda = [];
    const direita = [];

    for (const item of itens) {

        if (

            typeof item.str !== "string" ||

            !item.str.trim()

        ) {

            continue;
        }

        const x = item.transform[4];

        if (x < larguraPagina / 2) {

            esquerda.push(item);

        } else {

            direita.push(item);
        }
    }

    function ordenar(a, b) {

        const diferencaY =
            b.transform[5] - a.transform[5];

        if (Math.abs(diferencaY) > 2) {

            return diferencaY;
        }

        return a.transform[4] - b.transform[4];
    }

    esquerda.sort(ordenar);
    direita.sort(ordenar);

    return [...esquerda, ...direita];
}


// Monta um texto contínuo e registra a posição
// de cada fragmento original do PDF

function mapearTexto(itens) {

    let textoCompleto = "";

    const mapa = [];

    for (const item of itens) {

        const texto = normalizarTexto(item.str);

        if (!texto) {

            continue;
        }

        const inicio = textoCompleto.length;

        textoCompleto += texto;

        mapa.push({

            item,

            inicio,

            fim: textoCompleto.length

        });
    }

    return {

        textoCompleto,

        mapa

    };
}


// Localiza o trecho do artigo no texto da página

function localizarTrecho(textoPagina, textoArtigo, continuacao) {

    if (!textoPagina || !textoArtigo) {

        return null;
    }

    // Primeiro tenta encontrar o artigo completo

    const posicaoCompleta =
        textoPagina.indexOf(textoArtigo);

    if (posicaoCompleta !== -1) {

        return {

            inicio: posicaoCompleta,

            fim: posicaoCompleta + textoArtigo.length

        };
    }

    // Na primeira página, procura o início do artigo

    if (!continuacao) {

        const tamanhoMaximo =
            Math.min(100, textoArtigo.length);

        for (

            let tamanho = tamanhoMaximo;

            tamanho >= Math.min(30, tamanhoMaximo);

            tamanho -= 5

        ) {

            const inicio = textoPagina.indexOf(
                textoArtigo.slice(0, tamanho)
            );

            if (inicio === -1) {

                continue;
            }

            let quantidade = tamanho;

            while (

                quantidade < textoArtigo.length &&

                inicio + quantidade < textoPagina.length &&

                textoPagina[inicio + quantidade] ===
                textoArtigo[quantidade]

            ) {

                quantidade++;
            }

            return {

                inicio,

                fim: inicio + quantidade

            };
        }

        return null;
    }

    // Nas páginas seguintes, procura a maior
    // correspondência contínua com o artigo

    let melhor = null;

    const tamanhoBusca = 35;

    for (

        let i = 0;

        i <= textoArtigo.length - tamanhoBusca;

        i += 10

    ) {

        const fragmento = textoArtigo.slice(
            i,
            i + tamanhoBusca
        );

        const inicio = textoPagina.indexOf(fragmento);

        if (inicio === -1) {

            continue;
        }

        let esquerda = 0;
        let direita = tamanhoBusca;

        while (

            inicio - esquerda > 0 &&

            i - esquerda > 0 &&

            textoPagina[inicio - esquerda - 1] ===
            textoArtigo[i - esquerda - 1]

        ) {

            esquerda++;
        }

        while (

            inicio + direita < textoPagina.length &&

            i + direita < textoArtigo.length &&

            textoPagina[inicio + direita] ===
            textoArtigo[i + direita]

        ) {

            direita++;
        }

        const comprimento = esquerda + direita;

        if (!melhor || comprimento > melhor.comprimento) {

            melhor = {

                inicio: inicio - esquerda,

                fim: inicio + direita,

                comprimento

            };
        }
    }

    return melhor;
}


// Cria o retângulo amarelo sobre um fragmento

function criarDestaque(
    item,
    viewport,
    estilo,
    inicioRelativo,
    fimRelativo
) {

    const matriz = pdfjs.Util.transform(

        viewport.transform,

        item.transform

    );

    const altura = Math.hypot(
        matriz[2],
        matriz[3]
    );

    const largura =
        item.width * viewport.scale;

    const ascendente = estilo?.ascent ??
        (estilo?.descent != null
            ? 1 + estilo.descent
            : 0.8);

    const x =
        matriz[4] + largura * inicioRelativo;

    const y =
        matriz[5] - altura * ascendente;

    const destaque = document.createElement("div");

    destaque.className = "destaque-artigo";

    destaque.style.left = x + "px";

    destaque.style.top = y + "px";

    destaque.style.width = Math.max(
        1,
        largura * (fimRelativo - inicioRelativo)
    ) + "px";

    destaque.style.height =
        altura * 1.15 + "px";

    camadaDestaque.appendChild(destaque);

    return destaque;
}


// Localiza e destaca o artigo na página atual

async function destacarArtigo(pagina, viewport) {

    camadaDestaque.replaceChildren();

    if (!artigoSelecionado) {

        return false;
    }

    const paginaInicial =
        artigoSelecionado.pagina;

    const paginaFinal =
        artigoSelecionado.paginaFinal || paginaInicial;

    if (

        pagina.pageNumber < paginaInicial ||

        pagina.pageNumber > paginaFinal

    ) {

        return false;
    }

    const conteudo = await pagina.getTextContent();

    const tamanhoOriginal = pagina.getViewport({

        scale: 1

    });

    const itens = organizarItens(

        conteudo.items,

        tamanhoOriginal.width

    );

    const { textoCompleto, mapa } =
        mapearTexto(itens);

    const textoArtigo = normalizarTexto(
        artigoSelecionado.texto
    );

    const trecho = localizarTrecho(

        textoCompleto,

        textoArtigo,

        pagina.pageNumber > paginaInicial

    );

    if (!trecho) {

        console.warn(
            "Não foi possível localizar o artigo:",
            artigoSelecionado.artigo
        );

        return false;
    }

    let primeiroDestaque = null;

    for (const registro of mapa) {

        if (

            registro.fim <= trecho.inicio ||

            registro.inicio >= trecho.fim

        ) {

            continue;
        }

        const tamanho =
            registro.fim - registro.inicio;

        const inicioRelativo = Math.max(

            0,

            (trecho.inicio - registro.inicio) / tamanho

        );

        const fimRelativo = Math.min(

            1,

            (trecho.fim - registro.inicio) / tamanho

        );

        const destaque = criarDestaque(

            registro.item,

            viewport,

            conteudo.styles[registro.item.fontName],

            inicioRelativo,

            fimRelativo

        );

        if (!primeiroDestaque) {

            primeiroDestaque = destaque;
        }
    }

    // Rola automaticamente até o primeiro destaque

    if (primeiroDestaque && rolarParaArtigo) {

        requestAnimationFrame(() => {

            primeiroDestaque.scrollIntoView({

                behavior: "smooth",

                block: "center",

                inline: "center"

            });
        });

        rolarParaArtigo = false;
    }

    console.log(

        "Fragmentos destacados:",

        camadaDestaque.children.length

    );

    return Boolean(primeiroDestaque);
}


// Renderiza a página do PDF

async function renderizarPagina(numero) {

    if (!documentoPDF || renderizando) {

        return;
    }

    if (

        numero < 1 ||

        numero > documentoPDF.numPages

    ) {

        return;
    }

    renderizando = true;

    atualizarBotoes();

    camadaDestaque.replaceChildren();

    try {

        status.textContent =
            "Carregando página " + numero + "...";

        const pagina =
            await documentoPDF.getPage(numero);

        const tamanhoOriginal = pagina.getViewport({

            scale: 1

        });

        const larguraDisponivel = Math.max(

            100,

            container.clientWidth - 30

        );

        const escalaBase =
            larguraDisponivel / tamanhoOriginal.width;

        const viewport = pagina.getViewport({

            scale: escalaBase * zoom

        });

        const densidade = Math.min(

            window.devicePixelRatio || 1,

            2

        );

        canvas.width = Math.ceil(
            viewport.width * densidade
        );

        canvas.height = Math.ceil(
            viewport.height * densidade
        );

        canvas.style.width =
            viewport.width + "px";

        canvas.style.height =
            viewport.height + "px";

        await pagina.render({

            canvasContext: contexto,

            viewport: viewport,

            transform: [

                densidade, 0,

                0, densidade,

                0, 0

            ]

        }).promise;

       paginaAtual = numero;

campoPagina.value = paginaAtual;

nivelZoom.textContent =
    Math.round(zoom * 100) + "%";

atualizarProgressoLeitura();

        status.textContent = "";

        // Recria os destaques após renderizar o PDF

        if (artigoSelecionado) {

            try {

                const encontrado = await destacarArtigo(

                    pagina,

                    viewport

                );

                if (encontrado) {

                    status.textContent =

                        artigoSelecionado.legislacao +

                        " — " +

                        artigoSelecionado.artigo;

                } else if (

                    numero >= artigoSelecionado.pagina &&

                    numero <= (
                        artigoSelecionado.paginaFinal ||
                        artigoSelecionado.pagina
                    )

                ) {

                    status.textContent =
                        "Artigo selecionado, mas não localizado para destaque.";
                }

            } catch (erro) {

                console.error(
                    "Erro no destaque:",
                    erro
                );

                status.textContent =
                    "Não foi possível destacar o artigo.";
            }
        }

    } catch (erro) {

        status.textContent =
            "Erro ao renderizar página: " + erro.message;

        console.error(erro);

    } finally {

        renderizando = false;

        atualizarBotoes();
    }
}


// Atualiza os controles do visualizador

function atualizarBotoes() {

    btnAnterior.disabled =

        renderizando ||

        !documentoPDF ||

        paginaAtual <= 1;

    btnProxima.disabled =

        renderizando ||

        !documentoPDF ||

        paginaAtual >= documentoPDF.numPages;

    btnDiminuir.disabled =

        renderizando ||

        !documentoPDF ||

        zoom <= 0.5;

    btnAumentar.disabled =

        renderizando ||

        !documentoPDF ||

        zoom >= 3;

    campoPagina.disabled =

        renderizando ||

        !documentoPDF;
}


// Navegação entre páginas

btnAnterior.addEventListener("click", () => {

    renderizarPagina(paginaAtual - 1);

});

btnProxima.addEventListener("click", () => {

    renderizarPagina(paginaAtual + 1);

});

campoPagina.addEventListener("change", () => {

    const numero = Number(campoPagina.value);

    if (

        documentoPDF &&

        Number.isInteger(numero) &&

        numero >= 1 &&

        numero <= documentoPDF.numPages

    ) {

        renderizarPagina(numero);

    } else {

        campoPagina.value = paginaAtual;
    }
});


// Controle de zoom

btnAumentar.addEventListener("click", () => {

    zoom = Math.min(3, zoom + 0.25);

    renderizarPagina(paginaAtual);

});

btnDiminuir.addEventListener("click", () => {

    zoom = Math.max(0.5, zoom - 0.25);

    renderizarPagina(paginaAtual);

});


// Inicialização

atualizarBotoes();

carregarPDF();
