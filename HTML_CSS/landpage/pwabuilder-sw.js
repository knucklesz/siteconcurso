importScripts("./js/database.js");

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

self.addEventListener("notificationclick", (event) => {

    event.notification.close();

    event.waitUntil((async () => {

        const dados = event.notification.data || {};

        // Registra o clique na notificação

try {

    await registrarArtigoAberto(dados);

} catch (erro) {

    console.error(
        "Erro ao registrar abertura:",
        erro
    );

}

        const url = new URL(
            "/",
            self.location.origin
        );

        const pagina = Number(dados.pagina);

        // Identifica a página do artigo

        if (Number.isInteger(pagina) && pagina >= 1) {

            url.searchParams.set(
                "pagina",
                String(pagina)
            );

        }

        // Identifica o artigo para destaque

        if (dados.artigoId) {

            url.searchParams.set(
                "artigo",
                dados.artigoId
            );

        }

        // Verifica se o aplicativo já está aberto

        const janelas = await self.clients.matchAll({

            type: "window",

            includeUncontrolled: true

        });

        const janela = janelas.find(cliente =>

            new URL(cliente.url).origin === url.origin &&

            new URL(cliente.url).pathname === "/"

        );

        // Reutiliza a janela existente

        if (janela) {

            try {

                const destino = await janela.navigate(
                    url.href
                );

                if (destino) {

                    await destino.focus();

                    return;

                }

            } catch (erro) {

                console.warn(erro);

            }

        }

        // Abre uma nova janela

        await self.clients.openWindow(url.href);

    })());

});
