
const NOME_BANCO = "LeituraDiaria";
const VERSAO_BANCO = 1;


// Abrir banco de dados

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


// Salvar PDFs importados manualmente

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


// Buscar documento pelo identificador

async function buscarDocumentoPorId(id) {

    const banco = await abrirBanco();

    return new Promise((resolve, reject) => {

        const transacao = banco.transaction(
            ["documentos"],
            "readonly"
        );

        const requisicao = transacao
            .objectStore("documentos")
            .get(id);

        requisicao.onsuccess = () => {

            resolve(requisicao.result || null);
        };

        requisicao.onerror = () => {

            reject(requisicao.error);
        };

        transacao.oncomplete = () => banco.close();

        transacao.onabort = () => banco.close();
    });
}


// Marcar artigo como enviado

async function marcarArtigoEnviado(id) {

    const banco = await abrirBanco();

    return new Promise((resolve, reject) => {

        const transacao = banco.transaction(
            ["trechos"],
            "readwrite"
        );

        const store = transacao.objectStore("trechos");

        const requisicao = store.get(id);

        requisicao.onsuccess = () => {

            const trecho = requisicao.result;

            if (!trecho) {

                transacao.abort();
                return;
            }

            trecho.status = "enviado";

            trecho.dataEnvio =
                new Date().toISOString();

            store.put(trecho);
        };

        transacao.oncomplete = () => {

            banco.close();
            resolve();
        };

        transacao.onabort = () => {

            banco.close();

            reject(
                transacao.error ||
                new Error("Não foi possível atualizar o artigo.")
            );
        };
    });
}


// Atualizar os artigos do PDF oficial

async function atualizarArtigosOficiais(documento, artigos) {

    const banco = await abrirBanco();

    return new Promise((resolve, reject) => {

        const tx = banco.transaction(
            ["documentos", "trechos"],
            "readwrite"
        );

        const docs = tx.objectStore("documentos");

        const store = tx.objectStore("trechos");

        let quantidade = artigos.length;

        tx.oncomplete = () => {

            banco.close();
            resolve(quantidade);
        };

        tx.onabort = () => {

            banco.close();

            reject(
                tx.error ||
                new Error("Importação cancelada")
            );
        };

        const consulta = docs.get(documento.id);

        consulta.onsuccess = () => {

            const antigo = consulta.result;

            // Evita importar novamente o mesmo catálogo

            if (
                antigo?.versaoCatalogo ===
                documento.versaoCatalogo
            ) {

                quantidade = antigo.quantidadeTrechos;
                return;
            }

            // Remove somente os trechos antigos do PDF oficial

            const cursor = store
                .index("documentoId")
                .openCursor(
                    IDBKeyRange.only(documento.id)
                );

            cursor.onsuccess = () => {

                const item = cursor.result;

                if (item) {

                    item.delete();
                    item.continue();

                    return;
                }

                // Armazena os novos artigos

                for (const artigo of artigos) {

                    store.add(artigo);
                }

                docs.put(documento);
            };
        };
    });
}


// Buscar o próximo artigo pendente

async function buscarProximoArtigoOficial() {

    const banco = await abrirBanco();

    return new Promise((resolve, reject) => {

        const tx = banco.transaction(
            "trechos",
            "readonly"
        );

        const req = tx
            .objectStore("trechos")
            .index("documentoId")
            .getAll("alisson");

        req.onsuccess = () => {

            const artigos = req.result

                .filter(trecho =>

                    trecho.status === "pendente" &&

                    Number.isInteger(trecho.ordem) &&

                    /^Art\.\s*\d+/i.test(trecho.texto)

                )

                .sort((a, b) => a.ordem - b.ordem);

            resolve(artigos[0] || null);
        };

        req.onerror = () => {

            reject(req.error);
        };

        tx.oncomplete = () => banco.close();

        tx.onabort = () => banco.close();
    });
}


// Registrar o recebimento de um artigo via Web Push

async function registrarArtigoRecebido(dados) {

    if (!dados?.artigoId || !dados?.documentoId) {
        return false;
    }

    const banco = await abrirBanco();

    return new Promise((resolve, reject) => {

        const tx = banco.transaction(
            "trechos",
            "readwrite"
        );

        const store = tx.objectStore("trechos");

        let encontrado = false;

        const req = store
            .index("documentoId")
            .openCursor(
                IDBKeyRange.only(dados.documentoId)
            );

        req.onsuccess = () => {

            const cursor = req.result;

            if (!cursor) return;

            const trecho = cursor.value;

            if (trecho.artigoId === dados.artigoId) {

                trecho.status = "enviado";

                trecho.recebidoPush = true;

                trecho.dataRecebimento ??=
                    new Date().toISOString();

                cursor.update(trecho);

                encontrado = true;

                return;

            }

            cursor.continue();

        };

        tx.oncomplete = () => {

            banco.close();

            resolve(encontrado);

        };

        tx.onabort = () => {

            banco.close();

            reject(tx.error);

        };

    });

}


// Registrar a abertura da notificação

async function registrarArtigoAberto(dados) {

    if (!dados?.artigoId || !dados?.documentoId) {
        return false;
    }

    const banco = await abrirBanco();

    return new Promise((resolve, reject) => {

        const tx = banco.transaction(
            "trechos",
            "readwrite"
        );

        let encontrado = false;

        const req = tx
            .objectStore("trechos")
            .index("documentoId")
            .openCursor(
                IDBKeyRange.only(dados.documentoId)
            );

        req.onsuccess = () => {

            const cursor = req.result;

            if (!cursor) return;

            const trecho = cursor.value;

            if (trecho.artigoId === dados.artigoId) {

                trecho.dataAbertura =
                    new Date().toISOString();

                cursor.update(trecho);

                encontrado = true;

                return;

            }

            cursor.continue();

        };

        tx.oncomplete = () => {

            banco.close();

            resolve(encontrado);

        };

        tx.onabort = () => {

            banco.close();

            reject(tx.error);

        };

    });

}


// Sincronizar o progresso remoto com o IndexedDB
// Versão otimizada

async function sincronizarProgressoOficial(progresso) {

    const proximaOrdem = progresso.proximo_artigo;

    if (
        !Number.isInteger(proximaOrdem) ||
        proximaOrdem < 1
    ) {

        throw new Error(
            "Progresso remoto inválido."
        );

    }

    const banco = await abrirBanco();

    return new Promise((resolve, reject) => {

        const tx = banco.transaction(
            "trechos",
            "readwrite"
        );

        let atualizados = 0;

        const req = tx
            .objectStore("trechos")
            .index("documentoId")
            .openCursor(
                IDBKeyRange.only("alisson")
            );

        req.onsuccess = () => {

            const cursor = req.result;

            if (!cursor) return;

            const trecho = cursor.value;

            if (
                Number.isInteger(trecho.ordem) &&
                trecho.ordem < proximaOrdem
            ) {

                let alterado = false;

                // Atualiza somente quando necessário

                if (trecho.status !== "enviado") {

                    trecho.status = "enviado";

                    alterado = true;

                }

                if (trecho.enviadoServidor !== true) {

                    trecho.enviadoServidor = true;

                    alterado = true;

                }

                // Atualiza a data do último envio

                if (
                    trecho.ordem ===
                    progresso.ultimo_artigo_enviado
                ) {

                    const dataEnvio =
                        progresso.ultimo_envio ||
                        trecho.dataEnvio ||
                        null;

                    if (
                        trecho.dataEnvio !== dataEnvio
                    ) {

                        trecho.dataEnvio = dataEnvio;

                        alterado = true;

                    }

                }

                // Grava apenas registros modificados

                if (alterado) {

                    cursor.update(trecho);

                    atualizados++;

                }

            }

            cursor.continue();

        };

        tx.oncomplete = () => {

            banco.close();

            resolve(atualizados);

        };

        tx.onabort = () => {

            banco.close();

            reject(tx.error);

        };

    });

}


// Caixa de entrada local para cliques em notificações (sem migrar LeituraDiaria).
function operarCliquePendente(acao, valor) {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open("ConcursoDirecionamento", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("cliques");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
            const banco = req.result;
            const tx = banco.transaction("cliques", acao === "ler" ? "readonly" : "readwrite");
            const store = tx.objectStore("cliques");
            let resultado = null;
            if (acao === "salvar") store.put(valor, "ultimo");
            else {
                const leitura = store.get("ultimo");
                leitura.onsuccess = () => {
                    resultado = leitura.result || null;
                    if (acao === "confirmar" && resultado?.token === valor) store.delete("ultimo");
                };
            }
            tx.oncomplete = () => { banco.close(); resolve(resultado); };
            tx.onabort = () => { banco.close(); reject(tx.error); };
        };
    });
}
