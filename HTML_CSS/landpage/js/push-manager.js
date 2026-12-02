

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
        window.dispatchEvent(new Event("pushInscrito"));

        await sincronizarProgressoRemoto();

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

   
}



// Configurações da sincronização

const INTERVALO_SINCRONIZACAO = 5 * 60 * 1000;

const CHAVE_ULTIMA_SINCRONIZACAO =
    "concurso_ultima_sincronizacao";

let sincronizacaoEmAndamento = null;

let ultimaSincronizacaoMemoria = 0;


// Recuperar horário da última consulta

function obterUltimaSincronizacao() {

    try {

        const horario = Number(
            localStorage.getItem(
                CHAVE_ULTIMA_SINCRONIZACAO
            )
        ) || 0;

        return Math.max(
            horario,
            ultimaSincronizacaoMemoria
        );

    } catch {

        return ultimaSincronizacaoMemoria;

    }

}


// Salvar horário da última consulta

function salvarUltimaSincronizacao() {

    const agora = Date.now();

    ultimaSincronizacaoMemoria = agora;

    try {

        localStorage.setItem(
            CHAVE_ULTIMA_SINCRONIZACAO,
            String(agora)
        );

    } catch (erro) {

        console.warn(
            "Não foi possível salvar o horário:",
            erro.message
        );

    }

}


// Controlar as solicitações de sincronização

async function sincronizarProgressoRemoto(
    forcar = true
) {

    // Reutiliza uma sincronização em andamento

    if (sincronizacaoEmAndamento) {

        console.log(
            "Sincronização já em andamento."
        );

        return sincronizacaoEmAndamento;

    }

    // Verifica o intervalo mínimo

    const ultima = obterUltimaSincronizacao();

    const tempoDecorrido = Date.now() - ultima;

    if (
        !forcar &&
        tempoDecorrido >= 0 &&
        tempoDecorrido < INTERVALO_SINCRONIZACAO
    ) {

        const restante = Math.ceil(
            (
                INTERVALO_SINCRONIZACAO -
                tempoDecorrido
            ) / 1000
        );

        console.log(
            `Sincronização automática dispensada. ` +
            `Aguarde ${restante} segundos.`
        );

        return false;

    }

    // Evita consultas sem conexão

    if (navigator.onLine === false) {

        console.log(
            "Sincronização adiada: sem conexão."
        );

        return false;

    }

    sincronizacaoEmAndamento =
        executarSincronizacaoRemota();

    try {

        return await sincronizacaoEmAndamento;

    } finally {

        sincronizacaoEmAndamento = null;

    }

}


// Executar a consulta ao servidor

async function executarSincronizacaoRemota() {

    try {

        if (!("serviceWorker" in navigator)) {

            return false;

        }

        const registro =
            await navigator.serviceWorker.getRegistration();

        if (!registro?.active) {

            return false;

        }

        const inscricao =
            await registro.pushManager.getSubscription();

        if (!inscricao) {

            console.log(
                "Dispositivo sem inscrição Web Push."
            );

            return false;

        }

        // Aguarda a importação dos artigos

        if (!await importacaoOficialPronta) {

            throw new Error(
                "Catálogo de artigos indisponível."
            );

        }

        console.log(
            "Consultando progresso no servidor..."
        );

        // Registra o horário da tentativa

        salvarUltimaSincronizacao();

        const resposta = await fetch(
            "/.netlify/functions/progress",
            {

                method: "POST",

                cache: "no-store",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(
                    inscricao.toJSON()
                )

            }
        );

        const resultado = await resposta.json();

        if (!resposta.ok || !resultado.sucesso) {

            throw new Error(
                resultado.erro ||
                "Falha na sincronização."
            );

        }

        const atualizados =
            await sincronizarProgressoOficial(
                resultado.progresso
            );

        console.log(
            "Progresso remoto:",
            resultado.progresso
        );

        console.log(
            "Artigos atualizados:",
            atualizados
        );

        return true;

    } catch (erro) {

        console.warn(
            "Sincronização indisponível:",
            erro.message
        );

        return false;

    }

}


// Sincronização automática ao abrir o aplicativo

window.addEventListener("load", () => {

    sincronizarProgressoRemoto(false);

});


// Sincronização ao recuperar a conexão

window.addEventListener("online", () => {

    sincronizarProgressoRemoto(false);

});


// Sincronização ao retornar ao aplicativo

document.addEventListener(
    "visibilitychange",
    () => {

        if (document.visibilityState === "visible") {

            sincronizarProgressoRemoto(false);

        }

    }
);

