
const NOME_BANCO = "LeituraDiaria";
const VERSAO_BANCO = 1;

function abrirBanco() {
    return new Promise((resolve, reject) => {

        const requisicao = indexedDB.open(
            NOME_BANCO,
            VERSAO_BANCO
        );

        requisicao.onupgradeneeded = () => {
            const banco = requisicao.result;

            if (!banco.objectStoreNames.contains("documentos")) {
                banco.createObjectStore("documentos", {
                    keyPath: "id"
                });
            }

            if (!banco.objectStoreNames.contains("trechos")) {
                const store = banco.createObjectStore("trechos", {
                    keyPath: "id",
                    autoIncrement: true
                });

                store.createIndex("documentoId", "documentoId");
                store.createIndex("pagina", "pagina");
                store.createIndex("status", "status");
            }
        };

        requisicao.onsuccess = () => {
            resolve(requisicao.result);
        };

        requisicao.onerror = () => {
            reject(requisicao.error);
        };
    });
}

async function salvarPDF(documento, trechos) {

    const banco = await abrirBanco();

    return new Promise((resolve, reject) => {

        const transacao = banco.transaction(
            ["documentos", "trechos"],
            "readwrite"
        );

        transacao.objectStore("documentos").add(documento);

        const store = transacao.objectStore("trechos");

        for (const trecho of trechos) {
            store.add(trecho);
        }

        transacao.oncomplete = () => {
            banco.close();
            resolve();
        };

        transacao.onabort = () => {
            banco.close();
            reject(transacao.error);
        };
    });
}

async function buscarTrechoAleatorio() {

    const banco = await abrirBanco();

    return new Promise((resolve, reject) => {

        const transacao = banco.transaction(
            ["trechos"],
            "readonly"
        );

        const requisicao = transacao
            .objectStore("trechos")
            .getAll();

        requisicao.onsuccess = () => {

            const trechos = requisicao.result;

            if (trechos.length === 0) {
                resolve(null);
                return;
            }

            const indice = Math.floor(
                Math.random() * trechos.length
            );

            resolve(trechos[indice]);
        };

        requisicao.onerror = () => {
            reject(requisicao.error);
        };

        transacao.oncomplete = () => banco.close();
        transacao.onabort = () => banco.close();
    });
}
