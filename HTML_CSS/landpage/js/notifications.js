
const btnAtivar = document.getElementById(
    "ativarNotificacoes"
);

const btnTestar = document.getElementById(
    "testarNotificacao"
);

btnAtivar.addEventListener("click", async () => {
    if (!("Notification" in window) ||
        !("serviceWorker" in navigator)) {
        alert("Notificações não suportadas.");
        return;
    }

    try {
        const permissao = await Notification.requestPermission();

        if (permissao === "granted") {
            alert("Notificações ativadas!");
        } else {
            alert("Permissão não concedida.");
        }
    } catch (erro) {
        console.error(erro);
    }
});

btnTestar.addEventListener("click", async () => {
    if (!("Notification" in window) ||
        !("serviceWorker" in navigator)) {
        alert("Notificações não suportadas.");
        return;
    }

    if (Notification.permission !== "granted") {
        alert("Ative as notificações primeiro.");
        return;
    }

    try {
        const registro = await navigator.serviceWorker.ready;

        await registro.showNotification(
            "Concurso Estudo",
            {
                body: "Está na hora da sua revisão diária!",
                icon: "./imgs/android/launchericon-192x192.png",
                tag: "revisao-teste",
                data: {
                    url: "/"
                }
            }
        );
    } catch (erro) {
        console.error(erro);
        alert("Erro ao exibir a notificação.");
    }
});
