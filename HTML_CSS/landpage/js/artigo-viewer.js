
(() => {

    let fila = Promise.resolve();
    function solicitarLeitura(clique) {
        fila = fila.catch(console.warn).then(() => abrirLeituraIndividual(clique));
    }

    async function abrirLeituraIndividual(clique) {
        const parametros = new URLSearchParams(window.location.search);
        let pendente = clique || null;
        if (!pendente && typeof operarCliquePendente === "function") {
            try { pendente = await operarCliquePendente("ler"); }
            catch (erro) { console.warn(erro); }
        }
        // Cliques antigos não devem substituir uma leitura atual.
        if (pendente && Date.now() - pendente.data > 300000) {
            try { await operarCliquePendente("confirmar", pendente.token); } catch (erro) { console.warn(erro); }
            pendente = null;
        }
        if (!pendente && parametros.get("modo") === "pdf") return;
        let artigoId = pendente?.artigoId || parametros.get("artigoId") || parametros.get("artigo");
        if (!artigoId && !parametros.has("pagina")) {
            try { artigoId = localStorage.getItem("ultimoArtigoAcessado"); } catch (erro) { console.warn(erro); }
        }
        if (!artigoId) return;
        if (!pendente && document.getElementById("leituraIndividual")) return;

        try {

            // Consulta o catálogo original dos artigos.

            const resposta = await fetch(
                "./dados/artigos.json"
            );

            if (!resposta.ok) {

                throw new Error(
                    "Não foi possível carregar os artigos."
                );
            }

            const artigos = await resposta.json();

            const artigo = artigos.find(item =>
                item.id === artigoId
            );

            if (!artigo) {

                console.warn("Artigo não encontrado.");

                return;
            }

            // Memoriza o último artigo acessado.

try {

    localStorage.setItem(
        "ultimoArtigoAcessado",
        artigo.id
    );

} catch (erro) {

    console.warn(
        "Não foi possível memorizar o artigo:",
        erro
    );

}

            // Cria a interface de leitura individual.

            const painel = document.createElement("section");

            painel.id = "leituraIndividual";

            painel.innerHTML = `
                <div class="leitura-conteudo">

                    <header class="leitura-cabecalho">

                        <div>
                            <span>Concurso Estudo</span>
                            <small>Revisão de legislação</small>
                        </div>

                    </header>

                    <main class="leitura-principal">

                        <p class="leitura-categoria">
                            LEITURA INDIVIDUAL
                        </p>

                        <article class="leitura-cartao">

                            <p id="leituraLegislacao"></p>

                            <h1 id="leituraTitulo"></h1>

                            <div id="leituraTexto"></div>

                            <footer id="leituraPagina"></footer>

                        </article>

                        <button
                            id="abrirPDFCompleto"
                            type="button"
                        >
                            Visualizar PDF completo
                        </button>

                        <button
                            id="voltarMaterial"
                            type="button"
                        >
                            Voltar ao material de estudo
                        </button>

                    </main>

                </div>
            `;

            document.getElementById("leituraIndividual")?.remove();
            document.body.appendChild(painel);

            // Reutiliza o ícone e os controles do painel original.
            const sinoOriginal = document.getElementById("abrirNotificacoes");
            if (sinoOriginal) {
                const sino = sinoOriginal.cloneNode(true);
                sino.id = "abrirNotificacoesLeitura";
                sino.addEventListener("click", () => sinoOriginal.click());
                painel.querySelector(".leitura-cabecalho").appendChild(sino);
            }

            const legislacao = artigo.legislacao === "LEP"
                ? "Lei de Execução Penal"
                : artigo.legislacao;

            document.getElementById(
                "leituraLegislacao"
            ).textContent = legislacao;

            document.getElementById(
                "leituraTitulo"
            ).textContent = artigo.artigo;

            let texto = artigo.texto.trim();

            // Evita repetir o número do artigo.

            if (
                artigo.artigo &&
                texto.startsWith(artigo.artigo)
            ) {

                texto = texto
                    .slice(artigo.artigo.length)
                    .replace(/^\s*[-–—.:]\s*/, "")
                    .trim();
            }

            document.getElementById(
                "leituraTexto"
            ).textContent = texto;

            const paginaFinal =
                artigo.paginaFinal || artigo.pagina;

            document.getElementById(
                "leituraPagina"
            ).textContent = paginaFinal === artigo.pagina
                ? `Página ${artigo.pagina} do PDF original`
                : `Páginas ${artigo.pagina} a ${paginaFinal} do PDF original`;

            // Abre o visualizador original.

            document.getElementById(
                "abrirPDFCompleto"
            ).addEventListener("click", () => {

                const destino = new URL(
                    window.location.href
                );

                destino.searchParams.set(
                    "modo",
                    "pdf"
                );

                destino.searchParams.set(
                    "pagina",
                    artigo.pagina
                );

                destino.searchParams.set(
    "artigo",
    artigo.id
);

destino.searchParams.set(
    "artigoId",
    artigo.id
);

                window.location.assign(destino.href);

            });

            // Retorna à abertura normal do aplicativo.

            document.getElementById(
    "voltarMaterial"
).addEventListener("click", () => {

    window.location.assign("/?modo=pdf");

});

            // Oculta a interface original sem removê-la.

            document.body.classList.add(
                "modo-leitura-individual"
            );

            window.scrollTo(0, 0);
            if (pendente) {
                const atual = new URL(window.location.href);
                atual.searchParams.delete("modo");
                atual.searchParams.set("artigoId", artigo.id);
                atual.searchParams.set("artigo", artigo.id);
                atual.searchParams.set("pagina", artigo.pagina);
                history.replaceState(history.state, "", atual.href);
                try { await operarCliquePendente("confirmar", pendente.token); } catch (erro) { console.warn(erro); }
            }

            console.log(
                "Leitura individual ativada:",
                artigo.id
            );

        } catch (erro) {

            console.error(
                "Erro na leitura individual:",
                erro.message
            );

            // Em caso de falha, mantém o PDF original.

        }
    }

    if (navigator.serviceWorker) {
        navigator.serviceWorker.addEventListener("message", event => {
            if (event.data?.tipo === "ABRIR_ARTIGO_NOTIFICADO") solicitarLeitura(event.data.clique);
        });
    }
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") solicitarLeitura();
    });
    window.addEventListener("pageshow", () => solicitarLeitura());
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => solicitarLeitura());
    } else solicitarLeitura();
})();
