
pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

const inputPDF = document.getElementById("arquivoPDF");
const btnImportar = document.getElementById("importarPDF");
const statusPDF = document.getElementById("statusPDF");

btnImportar.addEventListener("click", async () => {

    const arquivo = inputPDF.files[0];

    if (!arquivo) {
        alert("Selecione um arquivo PDF.");
        return;
    }

    btnImportar.disabled = true;

    try {

        statusPDF.textContent = "Processando PDF...";

        const buffer = await arquivo.arrayBuffer();

        const pdf = await pdfjsLib.getDocument({
            data: buffer
        }).promise;

        const documentoId = crypto.randomUUID();

        const trechos = [];

        for (let numero = 1; numero <= pdf.numPages; numero++) {

            statusPDF.textContent =
                `Processando página ${numero} de ${pdf.numPages}`;

            const pagina = await pdf.getPage(numero);

            const conteudo = await pagina.getTextContent();

            const texto = conteudo.items
                .map(item => item.str || "")
                .join(" ")
                .replace(/\s+/g, " ")
                .trim();

            const partes = dividirTexto(texto);

            for (const parte of partes) {

                trechos.push({
                    documentoId: documentoId,
                    pagina: numero,
                    texto: parte,
                    status: "pendente",
                    dataEnvio: null
                });
            }
        }

        if (trechos.length === 0) {
            throw new Error(
                "Nenhum texto foi encontrado no PDF."
            );
        }

        const documento = {
            id: documentoId,
            nome: arquivo.name,
            quantidadeTrechos: trechos.length,
            dataImportacao: new Date().toISOString()
        };

        await salvarPDF(documento, trechos);

        statusPDF.textContent =
            `${trechos.length} trechos cadastrados com sucesso!`;

    } catch (erro) {

        statusPDF.textContent = "Erro: " + erro.message;

        console.error(erro);

    } finally {

        btnImportar.disabled = false;
    }
});

function dividirTexto(texto) {

    const palavras = texto.split(/\s+/);
    const trechos = [];

    let trechoAtual = "";

    for (const palavra of palavras) {

        const candidato = trechoAtual
            ? trechoAtual + " " + palavra
            : palavra;

        if (candidato.length > 220 && trechoAtual) {

            trechos.push(trechoAtual);
            trechoAtual = palavra;

        } else {

            trechoAtual = candidato;
        }
    }

    if (trechoAtual.trim()) {
        trechos.push(trechoAtual.trim());
    }

    return trechos;
}
