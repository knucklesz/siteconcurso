
const btnAtivar = document.getElementById(
    "ativarNotificacoes"
);

const btnTestar = document.getElementById(
    "testarNotificacao"
);


// Ativar notificações

btnAtivar?.addEventListener("click", async () => {

    try {

        if (!("Notification" in window)) {

            throw new Error(
                "Notificações indisponíveis neste navegador."
            );
        }

        const permissao =
            await Notification.requestPermission();

        if (permissao === "granted") {

            alert("Notificações ativadas!");

        } else {

            alert("Permissão não concedida.");
        }

    } catch (erro) {

        alert("Erro: " + erro.message);
    }
});


// Testar notificação com o próximo artigo

btnTestar?.addEventListener("click", async () => {

    btnTestar.disabled = true;

    try {

        // Verifica a permissão

        if (

            !("Notification" in window) ||

            Notification.permission !== "granted"

        ) {

            alert("Ative as notificações primeiro.");

            return;
        }

        // Aguarda a importação dos artigos

        if (!await importacaoOficialPronta) {

            throw new Error(
                "A importação dos artigos falhou."
            );
        }

        // Verifica o Service Worker

        const registro =
            await navigator.serviceWorker.getRegistration();

        if (!registro?.active) {

            throw new Error(
                "Service Worker não está ativo."
            );
        }
// Evita conflitos com os envios automáticos

const inscricaoPush =
    await registro.pushManager.getSubscription();

if (inscricaoPush) {

    await sincronizarProgressoRemoto();

    alert(
        "As notificações automáticas estão cadastradas. " +
        "O servidor controla a sequência dos artigos."
    );

    return;

}
        // Seleciona o próximo artigo pendente

        const trecho =
            await buscarProximoArtigoOficial();

        if (!trecho) {

            alert("Não há artigos pendentes.");

            return;
        }

        // Limita o tamanho da prévia da notificação

        const previa = trecho.texto.length > 220

            ? trecho.texto.slice(0, 217) + "..."

            : trecho.texto;

        // Exibe a notificação

        await registro.showNotification(

            `${trecho.legislacao} — ${trecho.artigo}`,

            {

                body: previa,

                tag: "revisao-" + trecho.artigoId,

                data: {

                    documentoId: trecho.documentoId,

                    trechoId: trecho.id,

                    artigoId: trecho.artigoId,

                    pagina: trecho.pagina

                }
            }
        );

        // Registra o artigo como enviado

        await marcarArtigoEnviado(trecho.id);

    } catch (erro) {

        alert("Erro: " + erro.message);

        console.error(erro);

    } finally {

        btnTestar.disabled = false;
    }
});
