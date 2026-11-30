alert("push-manager.js carregado!");

const VAPID_PUBLIC_KEY = "BAf3SJzl3egkqyIgyuuS2O0FkP4w7z8BIT_GpKKvkVl9gHMirGIHOJ_9qnQ0vUmbYrxnnlN92k8aLjxq8E9hTeQ";

function converterChaveVapid(chave) {

    const padding = "=".repeat(
        (4 - chave.length % 4) % 4
    );

    const base64 = (chave + padding)
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    const dados = atob(base64);

    return Uint8Array.from(
        dados,
        caractere => caractere.charCodeAt(0)
    );
}

async function inscreverDispositivo() {

    alert("Iniciando inscrição no Web Push...");

    // Restante do código existente

    const status = document.getElementById("statusPush");
    const botao = document.getElementById("ativarPush");

    botao.disabled = true;

    try {

        status.textContent = "Verificando compatibilidade...";

        if (!("serviceWorker" in navigator) ||
            !("PushManager" in window) ||
            !("Notification" in window)) {

            throw new Error("Web Push não suportado.");
        }

        const permissao =
            await Notification.requestPermission();

        if (permissao !== "granted") {
            throw new Error("Permissão não concedida.");
        }

        status.textContent = "Verificando Service Worker...";

        const registro =
            await navigator.serviceWorker.getRegistration();

        if (!registro || !registro.active) {
            throw new Error("Service Worker não está ativo.");
        }

        status.textContent = "Inscrevendo dispositivo...";

        let inscricao =
            await registro.pushManager.getSubscription();

        if (!inscricao) {

            inscricao = await registro.pushManager.subscribe({
                userVisibleOnly: true,

                applicationServerKey:
                    converterChaveVapid(VAPID_PUBLIC_KEY)
            });
        }

       
status.textContent =
    "Salvando inscrição no servidor...";

const resposta = await fetch(
    "/.netlify/functions/subscribe",
    {
        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify(inscricao.toJSON())
    }
);

const resultado = await resposta.json();

if (!resposta.ok || !resultado.sucesso) {

    throw new Error(
        resultado.erro ||
        "Não foi possível salvar a inscrição."
    );
}

status.textContent =
    "Notificações automáticas cadastradas com sucesso!";


        console.log("Inscrição Web Push concluída.");

        return inscricao;

    } catch (erro) {

        status.textContent = "Erro: " + erro.message;

        console.error(erro);

        return null;

    } finally {

        botao.disabled = false;
    }
}

const botaoPush = document.getElementById("ativarPush");
const mensagemPush = document.getElementById("statusPush");

if (!botaoPush) {

    alert("Botão ativarPush não encontrado!");

} else if (!mensagemPush) {

    alert("Elemento statusPush não encontrado!");

} else {

    botaoPush.addEventListener(
        "click",
        inscreverDispositivo
    );

    alert("Botão Web Push configurado!");
}
