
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

        alert("Permissão: " + permissao);

    } catch (erro) {
        alert("Erro: " + erro.message);
    }
});

btnTestar.addEventListener("click", async () => {
    alert("Iniciando teste de notificação...");

    try {
        if (!("serviceWorker" in navigator)) {
            alert("Service Worker não suportado.");
            return;
        }

        if (Notification.permission !== "granted") {
            alert("Permissão não concedida.");
            return;
        }

        const registro =
            await navigator.serviceWorker.getRegistration();

        if (!registro) {
            alert("Service Worker não registrado.");
            return;
        }

        if (!registro.active) {
            alert("Service Worker registrado, mas inativo.");
            return;
        }

        alert(
            "Service Worker encontrado.\n" +
            "Estado: " + registro.active.state + "\n" +
            "Arquivo: " + registro.active.scriptURL
        );

        await registro.showNotification(
            "Concurso Estudo",
            {
                body: "Está na hora da sua revisão diária!",
                tag: "revisao-teste"
            }
        );

        alert("Comando de notificação executado!");

    } catch (erro) {
        alert("Erro: " + erro.message);
        console.error(erro);
    }
});
