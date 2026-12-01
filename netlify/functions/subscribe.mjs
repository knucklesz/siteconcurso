
import { createClient } from "@supabase/supabase-js";

export const handler = async (event) => {

    const headers = {
        "Content-Type": "application/json"
    };

    if (event.httpMethod !== "POST") {

        return {
            statusCode: 405,
            headers,
            body: JSON.stringify({
                erro: "Método não permitido."
            })
        };
    }

    try {

        const inscricao = JSON.parse(event.body);

        if (
            typeof inscricao?.endpoint !== "string" ||
            typeof inscricao?.keys?.p256dh !== "string" ||
            typeof inscricao?.keys?.auth !== "string"
        ) {

            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({
                    erro: "Inscrição inválida."
                })
            };
        }

        const endpoint = new URL(inscricao.endpoint);

        const hostsPermitidos = [
            "fcm.googleapis.com",
            "updates.push.services.mozilla.com",
            "web.push.apple.com"
        ];

        if (
            endpoint.protocol !== "https:" ||
            endpoint.port ||
            endpoint.username ||
            endpoint.password ||
            !hostsPermitidos.some(host =>
                endpoint.hostname === host ||
                endpoint.hostname.endsWith("." + host)
            )
        ) {
            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({
                    erro: "Endpoint não permitido."
                })
            };
        }

        const supabase = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_SECRET_KEY
        );

        const { error } = await supabase
            .from("push_subscriptions")
            .upsert(
                {
                    endpoint: inscricao.endpoint,
                    p256dh: inscricao.keys.p256dh,
                    auth: inscricao.keys.auth,
                    ativo: true
                },
                {
                    onConflict: "endpoint"
                }
            );

        if (error) {
            throw error;
        }

        return {
            statusCode: 200,
            headers,
            body: JSON.stringify({
                sucesso: true,
                mensagem: "Inscrição armazenada com sucesso!"
            })
        };

    } catch (erro) {

       console.error(
    "Falha ao armazenar inscrição:",
    JSON.stringify({
        nome: erro?.name,
        mensagem: erro?.message,
        codigo: erro?.code,
        status: erro?.status,
        supabaseUrlConfigurada: Boolean(
            process.env.SUPABASE_URL
        ),
        supabaseKeyConfigurada: Boolean(
            process.env.SUPABASE_SECRET_KEY
        )
    })
);

        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                erro: "Erro ao armazenar inscrição."
            })
        };
    }
};
