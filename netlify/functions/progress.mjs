
import { createClient } from "@supabase/supabase-js";

export const handler = async (event) => {

    const responder = (statusCode, dados) => ({

        statusCode,

        headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store"
        },

        body: JSON.stringify(dados)

    });

    if (event.httpMethod !== "POST") {

        return responder(405, {
            erro: "Método não permitido."
        });

    }

    try {

        const inscricao = JSON.parse(
            event.body || "{}"
        );

        if (
            typeof inscricao?.endpoint !== "string" ||
            typeof inscricao?.keys?.p256dh !== "string" ||
            typeof inscricao?.keys?.auth !== "string"
        ) {

            return responder(400, {
                erro: "Inscrição inválida."
            });

        }

        const supabase = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_SECRET_KEY
        );

        const { data, error } = await supabase
            .from("push_subscriptions")
            .select(`
                proximo_artigo,
                ultimo_artigo_enviado,
                ultimo_envio
            `)
            .eq("endpoint", inscricao.endpoint)
            .eq("p256dh", inscricao.keys.p256dh)
            .eq("auth", inscricao.keys.auth)
            .eq("ativo", true)
            .maybeSingle();

        if (error) {

            throw error;

        }

        if (!data) {

            return responder(404, {
                erro: "Inscrição não encontrada."
            });

        }

        return responder(200, {

            sucesso: true,

            progresso: data

        });

    } catch (erro) {

        console.error(
            "Erro ao consultar progresso:",
            erro.code || erro.name
        );

        return responder(500, {
            erro: "Não foi possível consultar o progresso."
        });

    }

};
