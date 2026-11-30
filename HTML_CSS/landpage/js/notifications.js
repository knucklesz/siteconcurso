
const btnAtivar = document.getElementById(
    "ativarNotificacoes"
);

const btnTestar = document.getElementById(
    "testarNotificacao"
);

btnAtivar.addEventListener("click", async () => {

    try {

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

btnTestar.addEventListener("click", async () => {

    try {

        if (Notification.permission !== "granted") {
            alert("Ative as notificações primeiro.");
            return;
        }

        const registro =
            await navigator.serviceWorker.getRegistration();

        if (!registro || !registro.active) {
            alert("Service Worker não está ativo.");
            return;
        }

        const trecho = await buscarTrechoAleatorio();

        if (!trecho) {
            alert("Importe um PDF primeiro.");
            return;
        }

        await registro.showNotification(
            "Concurso Estudo - Página " + trecho.pagina,
            {
                body: trecho.texto,

                tag: "revisao-" + trecho.id,

                data: {
                    documentoId: trecho.documentoId,
                    trechoId: trecho.id,
                    pagina: trecho.pagina
                }
            }
        );

    } catch (erro) {

        alert("Erro: " + erro.message);

        console.error(erro);
    }
});
