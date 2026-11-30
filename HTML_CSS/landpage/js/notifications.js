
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

document.getElementById("diagnosticarNotificacoes")
    .addEventListener("click", async () => {

    const saida = document.getElementById("diagnostico");

    let relatorio = [];

    relatorio.push(
        "HTTPS: " + window.isSecureContext
    );

    relatorio.push(
        "Notification API: " + ("Notification" in window)
    );

    relatorio.push(
        "Push API: " + ("PushManager" in window)
    );

    relatorio.push(
        "Service Worker: " + ("serviceWorker" in navigator)
    );

    if ("Notification" in window) {
        relatorio.push(
            "Permissão: " + Notification.permission
        );
    }

    try {
        const registro =
            await navigator.serviceWorker.getRegistration();

        if (registro) {
            relatorio.push("Registro encontrado: SIM");

            relatorio.push(
                "Service Worker ativo: " + !!registro.active
            );

            relatorio.push(
                "Estado: " +
                (registro.active?.state || "Inativo")
            );

            relatorio.push(
                "Escopo: " + registro.scope
            );
        } else {
            relatorio.push("Registro encontrado: NÃO");
        }

    } catch (erro) {
        relatorio.push("Erro: " + erro.message);
    }

    saida.textContent = relatorio.join("\n");
});

