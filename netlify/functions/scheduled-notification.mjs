
import { handler as enviarNotificacoes } from "./send-notification.mjs";

export default async () => {

    console.log("Iniciando envio automático de artigos.");

    const token = process.env.PUSH_ADMIN_TOKEN;

    if (!token) {

        throw new Error(
            "PUSH_ADMIN_TOKEN não configurado."
        );

    }

    try {

        // Executa a função de envio já existente

        const resposta = await enviarNotificacoes({

            httpMethod: "POST",
            automatico: true,

            headers: {
                authorization: `Bearer ${token}`
            }

        });

        const resultado = JSON.parse(resposta.body);

        console.log("Resultado do envio automático:", resultado);

        if (
            resposta.statusCode !== 200 ||
            resultado.sucesso !== true
        ) {

            throw new Error(
                "O envio automático apresentou falhas."
            );

        }

        console.log("Envio automático finalizado.");

    } catch (erro) {

        console.error(
            "Erro no agendamento:",
            erro.message
        );

        throw erro;

    }

};
