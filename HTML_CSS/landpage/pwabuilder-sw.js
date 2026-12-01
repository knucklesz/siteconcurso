importScripts("./js/database.js?v=ios1");

// Instalação do Service Worker

self.addEventListener("install", (event) => {

    console.log("Service Worker instalado");

    event.waitUntil(self.skipWaiting());

});


// Ativação do Service Worker

self.addEventListener("activate", (event) => {

    console.log("Service Worker ativado");

    event.waitUntil(self.clients.claim());

});


// Recebimento de notificações Web Push

self.addEventListener("push", (event) => {

    console.log("Evento push recebido!");

    event.waitUntil((async () => {

        try {

            let dados = {};

            if (event.data) {

                try {

                    dados = event.data.json() || {};

                } catch {

                    dados = {
                        body: event.data.text()
                    };

                }

            }

            console.log("Artigo recebido:", dados.artigoId);

            const titulo =
                dados.title || "Concurso Estudo";

            const texto =
                dados.body || "Está na hora de estudar!";

            await self.registration.showNotification(
                titulo,
                {
                    body: texto,

                    tag: dados.artigoId
                        ? `artigo-${dados.artigoId}`
                        : "revisao-diaria",

                    renotify: true,

                    requireInteraction: true,

                    data: {
                        pagina: dados.pagina,
                        paginaFinal: dados.paginaFinal,
                        artigoId: dados.artigoId,
                        documentoId: dados.documentoId,
                        legislacao: dados.legislacao,
                        artigo: dados.artigo,
                        ordem: dados.ordem,
                        url: dados.url
                    }
                }
            );

            console.log("Notificação exibida com sucesso!");

            // Registra o recebimento no IndexedDB

try {

    const registrado =
        await registrarArtigoRecebido(dados);

    console.log(
        "Recebimento registrado:",
        registrado
    );

} catch (erro) {

    console.error(
        "Erro ao registrar recebimento:",
        erro
    );

}

        } catch (erro) {

            console.error(
                "Erro ao exibir notificação:",
                erro
            );

            throw erro;

        }

    })());

});


// Abertura do artigo ao pressionar a notificação
self.addEventListener("notificationclick", event => {
    event.notification.close();
    const dados = event.notification.data || {};
    const url = new URL("/", self.location.origin);
    const pagina = Number(dados.pagina);
    const artigoId = typeof dados.artigoId === "string" ? dados.artigoId : "";
    if (Number.isInteger(pagina) && pagina >= 1) url.searchParams.set("pagina", String(pagina));
    if (artigoId) {
        url.searchParams.set("artigo", artigoId);
        url.searchParams.set("artigoId", artigoId);
    }
    const clique = { artigoId, token: Date.now() + "-" + Math.random(), data: Date.now() };
    // Inicia a gravação e a abertura em paralelo, sem esperar o histórico.
    const gravacao = artigoId ? operarCliquePendente("salvar", clique).catch(console.warn) : Promise.resolve();
    const abertura = (async () => {
        const janelas = await self.clients.matchAll({type: "window", includeUncontrolled: true});
        const janela = janelas.find(c => new URL(c.url).origin === url.origin && new URL(c.url).pathname === "/");
        if (janela) {
            try {
                await janela.focus();
                if (artigoId) {
                    await gravacao;
                    janela.postMessage({tipo: "ABRIR_ARTIGO_NOTIFICADO", clique});
                }
                const destino = await janela.navigate(url.href);
                if (destino) return;
            } catch (erro) { console.warn(erro); }
        }
        const destino = await self.clients.openWindow(url.href);
        await gravacao;
        if (destino && artigoId) destino.postMessage({tipo: "ABRIR_ARTIGO_NOTIFICADO", clique});
    })();
    const historico = registrarArtigoAberto(dados).catch(console.warn);
    event.waitUntil(Promise.allSettled([gravacao, abertura, historico]));
});
