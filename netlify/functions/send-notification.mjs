import { devido } from "./preferencias-lib.mjs";

import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import * as wp from "web-push";

import artigosJson from "../../HTML_CSS/landpage/dados/artigos.json"
    with { type: "json" };

const webpush = wp.default ?? wp;

const artigos = artigosJson
    .filter(artigo => /^Art\./i.test(artigo.texto.trim()))
    .sort((a, b) => a.ordem - b.ordem);


export const handler = async (event) => {

    const responder = (statusCode, dados) => ({
        statusCode,
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(dados)
    });

    // Validação do método HTTP

    if (event.httpMethod !== "POST") {

        return responder(405, {
            erro: "Método não permitido."
        });

    }

    // Validação do token administrativo

    const token = process.env.PUSH_ADMIN_TOKEN;

    if (
        !token ||
        event.headers.authorization !== `Bearer ${token}`
    ) {

        return responder(401, {
            erro: "Acesso não autorizado."
        });

    }

    try {

        // Conexão com o Supabase

        const supabase = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_SECRET_KEY
        );

        // Configuração Web Push

        webpush.setVapidDetails(
            process.env.VAPID_SUBJECT,
            process.env.VAPID_PUBLIC_KEY,
            process.env.VAPID_PRIVATE_KEY
        );

        if (artigos.length === 0) {

            throw new Error("Nenhum artigo encontrado.");

        }

        // Consulta das inscrições

        const { data: inscricoes, error } = await supabase
            .from("push_subscriptions")
            .select(`
                id,
                endpoint,
                p256dh,
                auth,
                proximo_artigo,
                ultimo_artigo_enviado,
                ultimo_envio,
                preferencias
            `).eq("ativo", true);

        if (error) {

            throw error;

        }

        // Contadores

        let enviados = 0;
        let falhas = 0;
        let falhasProgresso = 0;
        let concluidos = 0;
        let ignorados = 0;
        let falhasBloqueio = 0;
        let falhasLiberacao = 0;

        const resultados = [];
        const automatico = event.automatico === true;
        const agora = new Date();
        let foraHorario = 0;

        // Processamento das inscrições

        for (const inscricao of inscricoes) {

            if (inscricao.preferencias?.ativa === false || (automatico && !devido(inscricao.preferencias, agora, inscricao.ultimo_envio))) { foraHorario++; continue; }
            const ordemAtual =
                inscricao.proximo_artigo ?? 1;

            const indice = artigos.findIndex(
                artigo => artigo.ordem >= ordemAtual
            );

            if (indice === -1) {

                concluidos++;
                continue;

            }

            // Identificador exclusivo do bloqueio

            const bloqueioToken = randomUUID();

            // Aquisição atômica do bloqueio

            const {
                data: bloqueado,
                error: erroBloqueio
            } = await supabase.rpc(
                "bloquear_envio_push",
                {
                    p_id: inscricao.id,
                    p_ordem: ordemAtual,
                    p_token: bloqueioToken
                }
            );

            if (erroBloqueio) {

                falhasBloqueio++;

                console.error(
                    "Erro ao adquirir bloqueio:",
                    erroBloqueio.code
                );

                continue;

            }

            if (bloqueado !== true) {

                ignorados++;

                console.log(
                    "Inscrição ocupada ou progresso alterado."
                );

                continue;

            }

            console.log(
                "Bloqueio adquirido. Ordem:",
                ordemAtual
            );

            try {

                const {data: atual, error: erroAtual} = await supabase.from("push_subscriptions").select("preferencias,ultimo_envio,ativo").eq("id",inscricao.id).eq("bloqueio_token",bloqueioToken).maybeSingle();
                if (erroAtual) { falhas++; continue; }
                if (!atual?.ativo || atual.preferencias?.ativa === false || (automatico && !devido(atual.preferencias, agora, atual.ultimo_envio))) { foraHorario++; continue; }
                const artigo = artigos[indice];

                const proximaOrdem =
                    artigos[indice + 1]?.ordem ??
                    artigo.ordem + 1;

                const parametros = new URLSearchParams({
                    pagina: String(artigo.pagina),
                    artigo: artigo.artigo,
                    artigoId: artigo.id,
                    documentoId: artigo.documentoId
                });

                const textoNotificacao =
                    artigo.texto.length > 350
                        ? artigo.texto.slice(0, 347) + "..."
                        : artigo.texto;

                const mensagem = JSON.stringify({

                    title: `${artigo.legislacao} — ${artigo.artigo}`,

                    body: textoNotificacao,

                    url: `/?${parametros.toString()}`,

                    artigoId: artigo.id,

                    documentoId: artigo.documentoId,

                    legislacao: artigo.legislacao,

                    artigo: artigo.artigo,

                    pagina: artigo.pagina,

                    paginaFinal: artigo.paginaFinal,

                    ordem: artigo.ordem

                });

                const subscription = {

                    endpoint: inscricao.endpoint,

                    keys: {
                        p256dh: inscricao.p256dh,
                        auth: inscricao.auth
                    }

                };

                // Envio da notificação

                try {

                    await webpush.sendNotification(
                        subscription,
                        mensagem,
                        {
                            timeout: 10000
                        }
                    );

                    enviados++;

                } catch (erro) {

                    falhas++;

                    console.error("Falha no envio:", {
                        codigo: erro.statusCode,
                        mensagem: erro.message
                    });

                    continue;

                }

                // Atualização do progresso

                const {
                    data: progresso,
                    error: erroAtualizacao
                } = await supabase
                    .from("push_subscriptions")
                    .update({

                        proximo_artigo: proximaOrdem,

                        ultimo_artigo_enviado: artigo.ordem,

                        ultimo_envio: new Date().toISOString(),

                        bloqueio_token: null,

                        bloqueio_expira_em: null

                    })
                    .eq("id", inscricao.id)
                    .eq("proximo_artigo", ordemAtual)
                    .eq("bloqueio_token", bloqueioToken)
                    .select("id");

                if (
                    erroAtualizacao ||
                    !progresso?.length
                ) {

                    falhasProgresso++;

                    console.error(
                        "Notificação enviada, mas progresso não atualizado.",
                        erroAtualizacao?.code
                    );

                    continue;

                }

                resultados.push({

                    legislacao: artigo.legislacao,

                    artigo: artigo.artigo,

                    pagina: artigo.pagina,

                    ordem: artigo.ordem,

                    proximo_artigo: proximaOrdem

                });

                console.log(
                    `Enviado: ${artigo.legislacao} - ${artigo.artigo}`
                );

            } finally {

                // Liberação segura do bloqueio restante

                const {
                    error: erroLiberacao
                } = await supabase
                    .from("push_subscriptions")
                    .update({

                        bloqueio_token: null,

                        bloqueio_expira_em: null

                    })
                    .eq("id", inscricao.id)
                    .eq("bloqueio_token", bloqueioToken);

                if (erroLiberacao) {

                    falhasLiberacao++;

                    console.error(
                        "Erro ao liberar bloqueio:",
                        erroLiberacao.code
                    );

                }

            }

        }

        // Resultado da execução

        return responder(200, {

            sucesso:
                falhas === 0 &&
                falhasProgresso === 0 &&
                falhasBloqueio === 0 &&
                falhasLiberacao === 0,

            totalArtigos: artigos.length,
            foraHorario,

            dispositivos: inscricoes.length,

            enviados,

            falhas,

            falhasProgresso,

            falhasBloqueio,

            falhasLiberacao,

            ignorados,

            concluidos,

            resultados

        });

    } catch (erro) {

        console.error("Erro no envio:", {
            mensagem: erro.message,
            codigo: erro.code
        });

        return responder(500, {
            erro: "Falha ao enviar notificações."
        });

    }

};
