
const PDF_OFICIAL = {

    id: "alisson",
    nome: "Alisson.pdf",
    url: "./Alisson.pdf"

};

const VERSAO_CATALOGO = "artigos-v1";


async function importarPDFOficial() {

    const status = document.getElementById(
        "statusPDFOficial"
    );

    const informar = texto => {

        if (status) {

            status.textContent = texto;
        }

        console.log(texto);
    };

    try {

        informar("Verificando material de estudo...");

        const existente = await buscarDocumentoPorId(
            PDF_OFICIAL.id
        );

        // Verifica se os artigos já foram importados

        if (
            existente?.versaoCatalogo ===
            VERSAO_CATALOGO
        ) {

            informar(
                `Material disponível: ${existente.quantidadeTrechos} artigos.`
            );

            return true;
        }

        informar("Carregando artigos do PDF oficial...");

        // Carrega o JSON gerado pelo Python

        const resposta = await fetch(
            "./dados/artigos.json",
            {
                cache: "no-cache"
            }
        );

        if (!resposta.ok) {

            throw new Error(
                `HTTP ${resposta.status} ao carregar artigos.json`
            );
        }

        const dados = await resposta.json();

        // Validação do catálogo

        if (

            !Array.isArray(dados) ||

            !dados.length ||

            dados.some(a =>

                !a ||

                typeof a.id !== "string" ||

                a.documentoId !== "alisson" ||

                !Number.isInteger(a.ordem) ||

                !Number.isInteger(a.pagina) ||

                a.pagina < 1 ||

                a.pagina > 204 ||

                typeof a.texto !== "string" ||

                !/^Art\.\s*\d+/i.test(a.texto)

            ) ||

            new Set(
                dados.map(a => a.id)
            ).size !== dados.length ||

            new Set(
                dados.map(a => a.ordem)
            ).size !== dados.length

        ) {

            throw new Error(
                "Catálogo de artigos inválido"
            );
        }

        // Prepara os artigos para o IndexedDB

        const trechos = dados.map(
            ({ id, ...artigo }) => ({

                ...artigo,

                artigoId: id,

                status: "pendente",

                dataEnvio: null

            })
        );

        const documento = {

            ...PDF_OFICIAL,

            origem: "oficial",

            totalPaginas: 204,

            quantidadeTrechos: trechos.length,

            versaoCatalogo: VERSAO_CATALOGO,

            dataImportacao: new Date().toISOString()

        };

        // Atualiza o banco de dados

        const quantidade = await atualizarArtigosOficiais(
            documento,
            trechos
        );

        informar(
            `Material disponível: ${quantidade} artigos.`
        );

        return true;

    } catch (erro) {

        informar(
            "Erro na importação automática: " +
            erro.message
        );

        console.error(erro);

        return false;
    }
}


// Executa a importação automaticamente

const importacaoOficialPronta = importarPDFOficial();
