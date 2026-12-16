
// ==========================================
// CONEXÃO COM O SUPABASE
// ==========================================

const SUPABASE_URL = "https://oybfnsdzmgpbtjeiqpsk.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_nuUY3JIvu19hQcxzTtuIYA_b1xSV9-N";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

console.log("Conexão com Supabase inicializada!");


// ==========================================
// PRÉVIA DA FOTO NO CADASTRO
// ==========================================

const campoFoto = document.getElementById("foto");
const previewImagem = document.getElementById("previewImagem");
const textoPreview = document.getElementById("textoPreview");

if (campoFoto && previewImagem) {

    campoFoto.addEventListener("change", function() {

        const arquivo = this.files[0];

        if (!arquivo) return;

        if (!arquivo.type.startsWith("image/")) {
            mostrarNotificacao("Selecione um arquivo de imagem!", "erro");
            this.value = "";
            return;
        }

        if (arquivo.size > 2 * 1024 * 1024) {
            mostrarNotificacao("A foto precisa ter no máximo 2 MB!", "erro");
            this.value = "";
            return;
        }

        const leitor = new FileReader();

        leitor.onload = function(evento) {
            previewImagem.src = evento.target.result;
            previewImagem.style.display = "block";

            if (textoPreview) {
                textoPreview.style.display = "none";
            }
        };

        leitor.readAsDataURL(arquivo);
    });
}


// ==========================================
// TESTE DE CONEXÃO COM O BANCO
// ==========================================

async function testarBanco() {

    const { data, error } = await supabaseClient
        .from("perfis")
        .select("id")
        .limit(1);

    if (error) {
        console.error("Erro ao acessar o banco:", error.message);
        return;
    }

    console.log("Banco de dados conectado com sucesso!", data);
}

testarBanco();


// ==========================================
// SISTEMA DE CADASTRO
// ==========================================

const formularioCadastro = document.getElementById("formCadastro");

if (formularioCadastro) {

    formularioCadastro.addEventListener("submit", async function(evento) {

        evento.preventDefault();

        const nickname = document.getElementById("nickname").value.trim();
        const email = document.getElementById("email").value.trim();
        const senha = document.getElementById("senha").value;
        const confirmarSenha = document.getElementById("confirmar-senha").value;

        const arquivoFoto = document.getElementById("foto").files[0];

        if (arquivoFoto && arquivoFoto.size > 2 * 1024 * 1024) {
            mostrarNotificacao("A foto precisa ter no máximo 2 MB!", "erro");
            return;
        }

        if (senha.length < 8) {
            mostrarNotificacao("A senha precisa ter pelo menos 8 caracteres!", "aviso");
            return;
        }

        if (senha !== confirmarSenha) {
            mostrarNotificacao("As senhas não são iguais!", "aviso");
            return;
        }

        if (!nickname) {
            mostrarNotificacao("Digite seu nickname!", "aviso");
            return;
        }

        const { error } = await supabaseClient.auth.signUp({

            email: email,
            password: senha,

            options: {
                emailRedirectTo: window.location.origin + "/login.html",

                data: {
                    nickname: nickname
                }
            }
        });

        if (error) {
            mostrarNotificacao("Erro no cadastro: " + error.message, "erro");
            console.error(error);
            return;
        }

        mostrarNotificacao("Cadastro realizado! Confira seu e-mail para confirmar sua conta.", "sucesso");

        formularioCadastro.reset();

        if (previewImagem) {
            previewImagem.style.display = "none";
        }

        if (textoPreview) {
            textoPreview.style.display = "block";
        }
    });
}


// ==========================================
// SISTEMA DE LOGIN
// ==========================================

const formularioLogin = document.getElementById("formLogin");

if (formularioLogin) {

    formularioLogin.addEventListener("submit", async function(evento) {

        evento.preventDefault();

        const email = document.getElementById("email").value.trim();
        const senha = document.getElementById("senha").value;

        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: senha
        });

        if (error) {
            mostrarNotificacao("Erro ao entrar: " + error.message, "erro");
            console.error(error);
            return;
        }

        const { data: perfil, error: erroPerfil } = await supabaseClient
            .from("perfis")
            .select("nickname, cargo, aprovado")
            .eq("id", data.user.id)
            .single();

        if (erroPerfil) {
            mostrarNotificacao("Não foi possível carregar seu perfil.", "erro");
            console.error(erroPerfil);

            await supabaseClient.auth.signOut();
            return;
        }

        if (!perfil.aprovado) {

            mostrarNotificacao(
                "Olá, " + perfil.nickname +
                "! Seu cadastro ainda está aguardando aprovação da liderança.",
                "aviso"
            );

            await supabaseClient.auth.signOut();
            return;
        }

        mostrarNotificacao("Bem-vindo à SA丶ᴍɪꜱᴛᴇʀʏ, " + perfil.nickname + "!", "sucesso");

        window.location.href = "index.html";
    });
}


// ==========================================
// PAINEL DE ADMINISTRAÇÃO
// ==========================================

const listaPendentes = document.getElementById("listaPendentes");
const listaMembros = document.getElementById("listaMembros");

if (listaPendentes && listaMembros) {

    async function carregarPainel() {

        const { data: usuarioData, error: erroUsuario } =
            await supabaseClient.auth.getUser();

        if (erroUsuario || !usuarioData.user) {
            mostrarNotificacao("Você precisa entrar na sua conta primeiro!", "aviso");
            window.location.href = "login.html";
            return;
        }

        const { data: perfil, error: erroPerfil } =
            await supabaseClient
                .from("perfis")
                .select("nickname, cargo, aprovado")
                .eq("id", usuarioData.user.id)
                .single();

        if (
            erroPerfil ||
            !perfil ||
            !perfil.aprovado ||
            !["LIDER", "SUB-LÍDER"].includes(perfil.cargo)
        ) {
            mostrarNotificacao("Você não tem permissão para acessar este painel!", "aviso");
            window.location.href = "index.html";
            return;
        }


        // CADASTROS PENDENTES

        listaPendentes.innerHTML = "";

        const tituloPendentes = document.createElement("h2");
        tituloPendentes.textContent = "CADASTROS PENDENTES";

        listaPendentes.appendChild(tituloPendentes);

        const { data: pendentes, error: erroPendentes } =
            await supabaseClient
                .from("perfis")
                .select("id, nickname, criado_em")
                .eq("aprovado", false)
                .order("criado_em", { ascending: true });

        if (erroPendentes) {
            listaPendentes.textContent =
                "Erro ao carregar os cadastros pendentes.";

            console.error(erroPendentes);
            return;
        }

        const contadorPendentes = document.createElement("p");
        contadorPendentes.textContent =
            "Total aguardando aprovação: " + pendentes.length;

        listaPendentes.appendChild(contadorPendentes);

        if (pendentes.length === 0) {

            const mensagem = document.createElement("p");
            mensagem.textContent = "Nenhum cadastro pendente.";

            listaPendentes.appendChild(mensagem);
        }

        pendentes.forEach(function(membro) {

            const cartao = document.createElement("div");
            cartao.className = "cartao-pendente";

            const nome = document.createElement("h3");
            nome.textContent = membro.nickname;

            const cargo = document.createElement("p");
            cargo.textContent = "Cargo: MEMBRO";

            const botao = document.createElement("button");
            botao.type = "button";
            botao.textContent = "APROVAR MEMBRO";

            botao.addEventListener("click", async function() {

                botao.disabled = true;
                botao.textContent = "APROVANDO...";

                const { error } = await supabaseClient.rpc(
                    "aprovar_membro",
                    {
                        p_user_id: membro.id
                    }
                );

                if (error) {
                    mostrarNotificacao("Erro ao aprovar: " + error.message, "erro");
                    console.error(error);

                    botao.disabled = false;
                    botao.textContent = "APROVAR MEMBRO";
                    return;
                }

                mostrarNotificacao(membro.nickname + " foi aprovado!", "sucesso");

                carregarPainel();
            });

            cartao.appendChild(nome);
            cartao.appendChild(cargo);
            cartao.appendChild(botao);

            listaPendentes.appendChild(cartao);
        });


        // MEMBROS APROVADOS

        listaMembros.innerHTML = "";

        const tituloMembros = document.createElement("h2");
        tituloMembros.textContent = "MEMBROS DO CLÃ";

        listaMembros.appendChild(tituloMembros);

        const { data: membros, error: erroMembros } =
            await supabaseClient
                .from("perfis")
                .select("id, nickname, cargo")
                .eq("aprovado", true)
                .order("nickname", { ascending: true });

        if (erroMembros) {
            listaMembros.textContent = "Erro ao carregar os membros.";
            console.error(erroMembros);
            return;
        }

        const contadorMembros = document.createElement("p");
        contadorMembros.textContent =
            "Total de membros: " + membros.length;

        listaMembros.appendChild(contadorMembros);

        membros.forEach(function(membro) {

            const cartao = document.createElement("div");
            cartao.className = "cartao-pendente";

            const nome = document.createElement("h3");
            nome.textContent = membro.nickname;

            const cargo = document.createElement("p");
            cargo.textContent = "Cargo atual: " + membro.cargo;

            cartao.appendChild(nome);
            cartao.appendChild(cargo);


            // SOMENTE O LÍDER ALTERA A HIERARQUIA

            if (perfil.cargo === "LIDER") {

                if (membro.cargo === "MEMBRO") {

                    const botaoPromover = document.createElement("button");
                    botaoPromover.type = "button";
                    botaoPromover.textContent = "PROMOVER A SUB-LÍDER";

                    botaoPromover.addEventListener("click", async function() {

                        const confirmar = confirm(
                            "Deseja promover " + membro.nickname + " a SUB-LÍDER?"
                        );

                        if (!confirmar) return;

                        botaoPromover.disabled = true;
                        botaoPromover.textContent = "PROMOVENDO...";

                        const { error } = await supabaseClient.rpc(
                            "promover_sub_lider",
                            {
                                p_user_id: membro.id
                            }
                        );

                        if (error) {
                            mostrarNotificacao("Erro ao promover: " + error.message, "erro");
                            console.error(error);

                            botaoPromover.disabled = false;
                            botaoPromover.textContent = "PROMOVER A SUB-LÍDER";
                            return;
                        }

                        mostrarNotificacao(membro.nickname + " agora é SUB-LÍDER!", "sucesso");

                        carregarPainel();
                    });

                    cartao.appendChild(botaoPromover);
                }

                if (membro.cargo === "SUB-LÍDER") {

                    const botaoRebaixar = document.createElement("button");
                    botaoRebaixar.type = "button";
                    botaoRebaixar.textContent = "REMOVER SUB-LÍDER";

                    botaoRebaixar.addEventListener("click", async function() {

                        const confirmar = confirm(
                            "Deseja remover o cargo de SUB-LÍDER de " +
                            membro.nickname + "?"
                        );

                        if (!confirmar) return;

                        botaoRebaixar.disabled = true;
                        botaoRebaixar.textContent = "ATUALIZANDO...";

                        const { error } = await supabaseClient.rpc(
                            "rebaixar_sub_lider",
                            {
                                p_user_id: membro.id
                            }
                        );

                        if (error) {
                            mostrarNotificacao("Erro ao remover cargo: " + error.message, "erro");
                            console.error(error);

                            botaoRebaixar.disabled = false;
                            botaoRebaixar.textContent = "REMOVER SUB-LÍDER";
                            return;
                        }

                        mostrarNotificacao(membro.nickname + " voltou ao cargo de MEMBRO!", "sucesso");

                        carregarPainel();
                    });

                    cartao.appendChild(botaoRebaixar);
                }
            }

            listaMembros.appendChild(cartao);
        });

        console.log(
            "Painel carregado. Administrador:",
            perfil.nickname,
            "| Cargo:",
            perfil.cargo
        );
    }

    carregarPainel();
}


// ==========================================
// MEU PERFIL
// ==========================================


const formularioPerfil = document.getElementById("formPerfil");

if (formularioPerfil) {

    // CAMPOS DE REDES SOCIAIS

    const areaRedesSociais = document.createElement("div");
    areaRedesSociais.className = "campos-redes-sociais";

    areaRedesSociais.innerHTML = `
        <h3>MINHAS REDES SOCIAIS</h3>

        <label for="instagramPerfil">Instagram</label>
        <input
            type="text"
            id="instagramPerfil"
            placeholder="https://www.instagram.com/seuusuario"
            maxlength="300"
        >

        <label for="tiktokPerfil">TikTok</label>
        <input
            type="text"
            id="tiktokPerfil"
            placeholder="https://www.tiktok.com/@seuusuario"
            maxlength="300"
        >

        <p>Deixe em branco se não quiser divulgar alguma rede.</p>
    `;

    const botaoEnviarPerfil = formularioPerfil.querySelector(
        'button[type="submit"], input[type="submit"]'
    );

    if (botaoEnviarPerfil) {
        formularioPerfil.insertBefore(areaRedesSociais, botaoEnviarPerfil);
    } else {
        formularioPerfil.appendChild(areaRedesSociais);
    }


    // VALIDAR LINKS DAS REDES SOCIAIS

    function linkSocialValido(link, dominio) {

        if (!link) return true;

        try {
            const url = new URL(link);

            return (
                url.protocol === "https:" &&
                (
                    url.hostname === dominio ||
                    url.hostname.endsWith("." + dominio)
                )
            );

        } catch {
            return false;
        }
    }


    // CARREGAR MEU PERFIL

    async function carregarMeuPerfil() {

        const { data: usuarioData, error: erroUsuario } =
            await supabaseClient.auth.getUser();

        if (erroUsuario || !usuarioData.user) {
            mostrarNotificacao("Faça login para acessar seu perfil!", "aviso");
            window.location.href = "login.html";
            return;
        }

        const { data: perfil, error } = await supabaseClient
            .from("perfis")
            .select("nickname, foto_url, biografia, instagram_url, tiktok_url")
            .eq("id", usuarioData.user.id)
            .single();

        if (error) {
            mostrarNotificacao("Não foi possível carregar seu perfil.", "erro");
            console.error(error);
            return;
        }

        document.getElementById("nicknamePerfil").value = perfil.nickname;
        document.getElementById("biografia").value = perfil.biografia || "";

        document.getElementById("instagramPerfil").value =
            perfil.instagram_url || "";

        document.getElementById("tiktokPerfil").value =
            perfil.tiktok_url || "";

        const fotoAtual = document.getElementById("fotoAtual");
        const textoFotoAtual = document.getElementById("textoFotoAtual");

        if (perfil.foto_url) {
            fotoAtual.src = perfil.foto_url;
            fotoAtual.style.display = "block";
            textoFotoAtual.style.display = "none";
        } else {
            fotoAtual.style.display = "none";
            textoFotoAtual.style.display = "block";
        }
    }

    carregarMeuPerfil();

    // PRÉVIA DA NOVA FOTO

    const campoNovaFoto = document.getElementById("novaFoto");

    if (campoNovaFoto) {

        campoNovaFoto.addEventListener("change", function() {

            const arquivo = this.files[0];

            if (!arquivo) return;

            if (!arquivo.type.startsWith("image/")) {
                mostrarNotificacao("Selecione uma imagem válida!", "aviso");
                this.value = "";
                return;
            }

            if (arquivo.size > 2 * 1024 * 1024) {
                mostrarNotificacao("A foto precisa ter no máximo 2 MB!", "aviso");
                this.value = "";
                return;
            }

            const leitor = new FileReader();

            leitor.onload = function(evento) {

                const fotoAtual = document.getElementById("fotoAtual");

                fotoAtual.src = evento.target.result;
                fotoAtual.style.display = "block";

                document.getElementById("textoFotoAtual").style.display = "none";
            };

            leitor.readAsDataURL(arquivo);
        });
    }


    // SALVAR ALTERAÇÕES DO PERFIL

    formularioPerfil.addEventListener("submit", async function(evento) {

        evento.preventDefault();

        const nickname = document
    .getElementById("nicknamePerfil")
    .value.trim();

        const biografia = document
    .getElementById("biografia")
    .value.trim();

     // REDES SOCIAIS

        const instagram = document
    .getElementById("instagramPerfil")
    .value.trim();

        const tiktok = document
    .getElementById("tiktokPerfil")
    .value.trim();

     // VALIDAR INSTAGRAM

    if (!linkSocialValido(instagram, "instagram.com")) {
    mostrarNotificacao("Informe um link válido do Instagram!", "aviso");
    return;
}

     // VALIDAR TIKTOK

    if (!linkSocialValido(tiktok, "tiktok.com")) {
    mostrarNotificacao("Informe um link válido do TikTok!", "aviso");
    return;
}

        const arquivo = campoNovaFoto ? campoNovaFoto.files[0] : null;

        if (!nickname) {
            mostrarNotificacao("Digite seu nickname!", "aviso");
            return;
        }

        if (biografia.length > 300) {
            mostrarNotificacao("A biografia pode ter no máximo 300 caracteres!", "aviso");
            return;
        }

        const { data: usuarioData, error: erroUsuario } =
            await supabaseClient.auth.getUser();

        if (erroUsuario || !usuarioData.user) {
            mostrarNotificacao("Faça login novamente!", "aviso");
            return;
        }

        const usuario = usuarioData.user;

        let atualizacao = {
         nickname: nickname,
         biografia: biografia,
         instagram_url: instagram || null,
         tiktok_url: tiktok || null
        };

        if (arquivo) {

            const extensao = arquivo.name.split(".").pop();

            const caminhoFoto =
                usuario.id + "/" + Date.now() + "." + extensao;

            const { error: erroUpload } =
                await supabaseClient.storage
                    .from("fotos-perfis")
                    .upload(caminhoFoto, arquivo, {
                        contentType: arquivo.type,
                        upsert: false
                    });

            if (erroUpload) {
                mostrarNotificacao("Erro ao enviar foto: " + erroUpload.message, "erro");
                console.error(erroUpload);
                return;
            }

            const { data: urlData } =
                supabaseClient.storage
                    .from("fotos-perfis")
                    .getPublicUrl(caminhoFoto);

            atualizacao.foto_url = urlData.publicUrl;
        }

        const { error: erroAtualizacao } =
            await supabaseClient
                .from("perfis")
                .update(atualizacao)
                .eq("id", usuario.id);

        if (erroAtualizacao) {
            mostrarNotificacao(
                "Erro ao salvar perfil: " + erroAtualizacao.message,
                "erro"
            );

            console.error(erroAtualizacao);
            return;
        }

        mostrarNotificacao("Perfil atualizado com sucesso! 💚", "sucesso");

        await carregarMeuPerfil();
    });
}


// ==========================================
// CONTROLE DO MENU DE LOGIN, PERFIL E ADMINISTRAÇÃO
// ==========================================


async function atualizarMenuUsuario() {

    const linkMeuPerfil = document.getElementById("linkMeuPerfil");
    const linkLogin = document.getElementById("linkLogin");
    const linkAdministracao = document.getElementById("linkAdministracao");
    const botaoSair = document.getElementById("botaoSair");
    
    // ESCONDER OS LINKS INICIALMENTE

    if (linkMeuPerfil) linkMeuPerfil.style.display = "none";
    if (linkAdministracao) linkAdministracao.style.display = "none";
    if (botaoSair) botaoSair.style.display = "none";

    // VERIFICAR USUÁRIO LOGADO

    const { data: { user }, error } =
        await supabaseClient.auth.getUser();

    if (error || !user) {

        if (linkLogin) linkLogin.style.display = "inline-block";

        return;
    }

    // USUÁRIO ESTÁ LOGADO

    if (botaoSair) {
        botaoSair.style.display = "inline-block";

        botaoSair.onclick = async function (evento) {

            evento.preventDefault();

            const { error } = await supabaseClient.auth.signOut();

            if (error) {
                alert("Não foi possível sair da conta. Tente novamente.");
                console.error(error);
                return;
            }

            window.location.href = "login.html";
        };
    }

    // BUSCAR PERFIL DO USUÁRIO

    const { data: perfil, error: erroPerfil } =
        await supabaseClient
            .from("perfis")
            .select("cargo, aprovado")
            .eq("id", user.id)
            .maybeSingle();

    if (erroPerfil || !perfil || !perfil.aprovado) {

        if (linkLogin) linkLogin.style.display = "inline-block";

        return;
    }

    // MOSTRAR MEU PERFIL

    if (linkMeuPerfil) {
        linkMeuPerfil.style.display = "inline-block";
    }

    if (linkLogin) {
        linkLogin.style.display = "none";
    }

    // MOSTRAR ADMINISTRAÇÃO PARA LIDERANÇA

    if (
        linkAdministracao &&
        ["LIDER", "SUB-LÍDER"].includes(perfil.cargo)
    ) {
        linkAdministracao.style.display = "inline-block";
    }
}

atualizarMenuUsuario();

// CONTROLE DE ACESSO AO GRUPO DO WHATSAPP

const linkWhatsApp = document.getElementById("linkWhatsApp");

if (linkWhatsApp) {

    linkWhatsApp.addEventListener("click", async function (evento) {

        evento.preventDefault();

        const { data: { user }, error } =
            await supabaseClient.auth.getUser();

        if (error || !user) {
            window.location.href = "login.html";
            return;
        }

        window.location.href = linkWhatsApp.href;

    });

}

// ==========================================
// MEMBROS NA PÁGINA INICIAL
// ==========================================

const listaMembrosSite = document.getElementById("listaMembrosSite");

if (listaMembrosSite) {

    async function carregarMembrosSite() {

        const { data: membros, error } = await supabaseClient
            .from("perfis")
            .select("id, nickname, foto_url, cargo")
            .eq("aprovado", true)
            .order("nickname", { ascending: true });

        if (error) {
            console.error("Erro ao carregar membros:", error);

            listaMembrosSite.textContent =
                "Não foi possível carregar os integrantes.";

            return;
        }

        listaMembrosSite.innerHTML = "";

        if (membros.length === 0) {
            listaMembrosSite.textContent =
                "Ainda não existem membros aprovados.";

            return;
        }

        membros.forEach(function(membro) {

            const cartao = document.createElement("div");
            cartao.className = "cartao-membro";
            cartao.style.cursor = "pointer";

            cartao.addEventListener("click", function() {
                window.location.href =
                    "visualizar-perfil.html?id=" +
                    encodeURIComponent(membro.id);
            });

            if (membro.cargo === "LIDER") {
                cartao.classList.add("cartao-lider");
            } else if (membro.cargo === "SUB-LÍDER") {
                cartao.classList.add("cartao-sub-lider");
            } else {
                cartao.classList.add("cartao-membro-comum");
            }

            const foto = document.createElement("div");
            foto.className = "foto-membro";

            if (membro.foto_url) {
                const imagem = document.createElement("img");
                imagem.src = membro.foto_url;
                imagem.alt = "Foto de " + membro.nickname;
                foto.appendChild(imagem);
            } else {
                foto.textContent = "🏎️";
            }

            const cargo = document.createElement("span");
            cargo.className = "cargo";

            if (membro.cargo === "LIDER") {
                cargo.textContent = "👑 LÍDER";
            } else if (membro.cargo === "SUB-LÍDER") {
                cargo.textContent = "⚡ SUB-LÍDER";
            } else {
                cargo.textContent = "🏎️ MEMBRO";
            }

            const nome = document.createElement("h3");
            nome.textContent = "SA丶" + membro.nickname;

            const descricao = document.createElement("p");

            if (membro.cargo === "LIDER") {
                descricao.textContent = "Fundador do clã";
            } else if (membro.cargo === "SUB-LÍDER") {
                descricao.textContent = "Equipe de liderança";
            } else {
                descricao.textContent = "Integrante oficial";
            }

            cartao.appendChild(foto);
            cartao.appendChild(cargo);
            cartao.appendChild(nome);
            cartao.appendChild(descricao);

            listaMembrosSite.appendChild(cartao);
        });
    }

    carregarMembrosSite();
}


// ==========================================
// PÁGINA COMPLETA DE MEMBROS
// ==========================================

const listaMembrosCompleta = document.getElementById("listaMembrosCompleta");

if (listaMembrosCompleta) {

    const pesquisaMembros = document.getElementById("pesquisaMembros");
    const filtroCargo = document.getElementById("filtroCargo");

    let todosOsMembros = [];

    async function carregarTodosOsMembros() {

        const { data: membros, error } = await supabaseClient
            .from("perfis")
            .select("id, nickname, foto_url, cargo")
            .eq("aprovado", true)
            .order("nickname", { ascending: true });

        if (error) {
            console.error("Erro ao carregar membros:", error);

            listaMembrosCompleta.textContent =
                "Não foi possível carregar os integrantes.";

            return;
        }

        todosOsMembros = membros;

        mostrarMembros(todosOsMembros);
    }


    function mostrarMembros(membros) {

        listaMembrosCompleta.innerHTML = "";

        if (membros.length === 0) {
            listaMembrosCompleta.textContent =
                "Nenhum integrante encontrado.";

            return;
        }

        membros.forEach(function(membro) {

            const cartao = document.createElement("div");

            cartao.className = "cartao-membro";
            cartao.style.cursor = "pointer";

            cartao.addEventListener("click", function() {
                window.location.href =
                    "visualizar-perfil.html?id=" +
                    encodeURIComponent(membro.id);
            });

            if (membro.cargo === "LIDER") {
                cartao.classList.add("cartao-lider");
            } else if (membro.cargo === "SUB-LÍDER") {
                cartao.classList.add("cartao-sub-lider");
            } else {
                cartao.classList.add("cartao-membro-comum");
            }

            const foto = document.createElement("div");
            foto.className = "foto-membro";

            if (membro.foto_url) {
                const imagem = document.createElement("img");
                imagem.src = membro.foto_url;
                imagem.alt = "Foto de " + membro.nickname;
                foto.appendChild(imagem);
            } else {
                foto.textContent = "🏎️";
            }

            const cargo = document.createElement("span");
            cargo.className = "cargo";

            if (membro.cargo === "LIDER") {
                cargo.textContent = "👑 LÍDER";
            } else if (membro.cargo === "SUB-LÍDER") {
                cargo.textContent = "⚡ SUB-LÍDER";
            } else {
                cargo.textContent = "🏎️ MEMBRO";
            }

            const nome = document.createElement("h3");
            nome.textContent = "SA丶" + membro.nickname;

            const descricao = document.createElement("p");

            if (membro.cargo === "LIDER") {
                descricao.textContent = "Fundador do clã";
            } else if (membro.cargo === "SUB-LÍDER") {
                descricao.textContent = "Equipe de liderança";
            } else {
                descricao.textContent = "Integrante oficial";
            }

            cartao.appendChild(foto);
            cartao.appendChild(cargo);
            cartao.appendChild(nome);
            cartao.appendChild(descricao);

            listaMembrosCompleta.appendChild(cartao);
        });
    }


    function filtrarMembros() {

        const pesquisa = pesquisaMembros.value
            .trim()
            .toLowerCase();

        const cargoSelecionado = filtroCargo.value;

        const membrosFiltrados = todosOsMembros.filter(function(membro) {

            const nomeCombina = membro.nickname
                .toLowerCase()
                .includes(pesquisa);

            const cargoCombina =
                cargoSelecionado === "TODOS" ||
                membro.cargo === cargoSelecionado;

            return nomeCombina && cargoCombina;
        });

        mostrarMembros(membrosFiltrados);
    }

    pesquisaMembros.addEventListener("input", filtrarMembros);
    filtroCargo.addEventListener("change", filtrarMembros);

    carregarTodosOsMembros();
}


// ==========================================
// PERFIL PÚBLICO DO INTEGRANTE
// ==========================================

const perfilPublico = document.getElementById("perfilPublico");

if (perfilPublico) {

    async function carregarPerfilPublico() {

        const parametros = new URLSearchParams(window.location.search);
        const idMembro = parametros.get("id");

        if (!idMembro) {
            perfilPublico.textContent = "Perfil não encontrado.";
            return;
        }

        const { data: membro, error } = await supabaseClient
            .from("perfis")
            .select("id, nickname, foto_url, cargo, biografia, instagram_url, tiktok_url")
            .eq("id", idMembro)
            .eq("aprovado", true)
            .maybeSingle();

        if (error || !membro) {
            console.error("Erro ao carregar perfil:", error);

            perfilPublico.textContent =
                "Integrante não encontrado.";

            return;
        }

        let nomeCargo = "🏎️ MEMBRO";
        let descricao = "Integrante oficial";
        let classeCargo = "cartao-membro-comum";
        let corCargo = "#19F51B";

        if (membro.cargo === "LIDER") {
            nomeCargo = "👑 LÍDER";
            descricao = "Fundador do clã";
            classeCargo = "cartao-lider";
            corCargo = "#FFD700";

        } else if (membro.cargo === "SUB-LÍDER") {
            nomeCargo = "⚡ SUB-LÍDER";
            descricao = "Equipe de liderança";
            classeCargo = "cartao-sub-lider";
            corCargo = "#35A9FF";
        }

        const cartao = document.createElement("div");
        cartao.className = "cartao-perfil-publico " + classeCargo;


        // FOTO

        const foto = document.createElement("div");
        foto.className = "foto-perfil-publico";

        const imagem = document.createElement("img");
        imagem.alt = "Foto de " + membro.nickname;
        imagem.src = membro.foto_url || "assets/logo.webp";

        foto.appendChild(imagem);


        // CARGO

        const cargo = document.createElement("span");
        cargo.className = "cargo-perfil-publico";
        cargo.style.color = corCargo;
        cargo.textContent = nomeCargo;


        // NICKNAME

        const nome = document.createElement("h1");
        nome.textContent = "SA丶" + membro.nickname;


        // DESCRIÇÃO DO CARGO

        const texto = document.createElement("p");
        texto.className = "descricao-perfil-publico";
        texto.textContent = descricao;


        // BIOGRAFIA

        const biografia = document.createElement("p");
        biografia.className = "biografia-publica";

        biografia.textContent =
            membro.biografia ||
            "Este integrante ainda não adicionou uma biografia.";


        // DETALHES

        const detalhes = document.createElement("div");
        detalhes.className = "detalhes-perfil-publico";

        const detalheNickname = document.createElement("p");
        detalheNickname.textContent = "Nickname: " + membro.nickname;

        const detalheCargo = document.createElement("p");
        detalheCargo.textContent = "Cargo: " + nomeCargo;

        const detalheClan = document.createElement("p");
        detalheClan.textContent = "Equipe: SA丶ᴍɪꜱᴛᴇʀʏ";

        detalhes.appendChild(detalheNickname);
        detalhes.appendChild(detalheCargo);
        detalhes.appendChild(detalheClan);
        // REDES SOCIAIS

        const redesSociais = document.createElement("div");
        redesSociais.className = "redes-sociais-publicas";

        const tituloRedes = document.createElement("h3");
        tituloRedes.textContent = "REDES SOCIAIS";

        redesSociais.appendChild(tituloRedes);

         // INSTAGRAM

        if (membro.instagram_url) {
       const linkInstagram = document.createElement("a");

       linkInstagram.href = membro.instagram_url;
       linkInstagram.target = "_blank";
       linkInstagram.rel = "noopener noreferrer";

       const logoInstagram = document.createElement("img");

       logoInstagram.src = "https://cdn.simpleicons.org/instagram/E4405F";
       logoInstagram.alt = "Instagram";
       logoInstagram.className = "logo-rede-social";

       linkInstagram.appendChild(logoInstagram);

      const nomeInstagram = document.createElement("span");
      nomeInstagram.textContent = "Instagram";

      linkInstagram.appendChild(nomeInstagram);

      redesSociais.appendChild(linkInstagram);

    }

       // TIKTOK

    if (membro.tiktok_url) {
    const linkTikTok = document.createElement("a");

    linkTikTok.href = membro.tiktok_url;
    linkTikTok.target = "_blank";
    linkTikTok.rel = "noopener noreferrer";

    const logoTikTok = document.createElement("img");

     logoTikTok.src = "https://cdn.simpleicons.org/tiktok/FFFFFF";
     logoTikTok.alt = "TikTok";
     logoTikTok.className = "logo-rede-social";

     linkTikTok.appendChild(logoTikTok);

     const nomeTikTok = document.createElement("span");
     nomeTikTok.textContent = "TikTok";

     linkTikTok.appendChild(nomeTikTok);

     redesSociais.appendChild(linkTikTok);
}

      // CASO NÃO TENHA REDES CADASTRADAS

      if (!membro.instagram_url && !membro.tiktok_url) {
      const mensagemRedes = document.createElement("p");

      mensagemRedes.textContent =
        "Este integrante ainda não adicionou suas redes sociais.";

      redesSociais.appendChild(mensagemRedes);
    
    }


        // BOTÃO VOLTAR

        const voltar = document.createElement("a");
        voltar.href = "membros.html";
        voltar.className = "voltar-membros";
        voltar.textContent = "← VOLTAR AOS MEMBROS";


        // MONTAR PERFIL

        cartao.appendChild(foto);
        cartao.appendChild(cargo);
        cartao.appendChild(nome);
        cartao.appendChild(texto);
        cartao.appendChild(biografia);
        cartao.appendChild(detalhes);
        cartao.appendChild(voltar);
        cartao.appendChild(redesSociais);

        perfilPublico.innerHTML = "";
        perfilPublico.appendChild(cartao);
    }

    carregarPerfilPublico();
}


// ==========================================
// SISTEMA DE EVENTOS E INSCRIÇÕES
// ==========================================

const areaCriarEvento = document.getElementById("areaCriarEvento");
const formularioEvento = document.getElementById("formularioEvento");
const listaEventos = document.getElementById("listaEventos");

if (listaEventos) {

    let usuarioAtual = null;
    let perfilAtual = null;
    let podeGerenciarEventos = false;


    // VERIFICAR USUÁRIO E PERMISSÕES

    async function verificarPermissaoEventos() {

        const { data: usuarioData, error: erroUsuario } =
            await supabaseClient.auth.getUser();

        if (erroUsuario) {
            console.error("Erro ao verificar usuário:", erroUsuario);
            return;
        }

        usuarioAtual = usuarioData.user;

        if (!usuarioAtual) return;

        const { data: perfil, error } = await supabaseClient
            .from("perfis")
            .select("nickname, cargo, aprovado")
            .eq("id", usuarioAtual.id)
            .maybeSingle();

        if (error) {
            console.error("Erro ao carregar perfil:", error);
            return;
        }

        if (!perfil || !perfil.aprovado) return;

        perfilAtual = perfil;

        podeGerenciarEventos =
            perfil.cargo === "LIDER" ||
            perfil.cargo === "SUB-LÍDER";

        if (podeGerenciarEventos && areaCriarEvento) {
            areaCriarEvento.hidden = false;
        }
    }


    // FORMATAR DATA

    function formatarDataEvento(data) {

        return new Date(data).toLocaleString("pt-BR", {
            dateStyle: "short",
            timeStyle: "short"
        });
    }


    // CARREGAR PARTICIPANTES — LIDERANÇA

    async function carregarParticipantes(evento, areaInscritos) {

        const titulo = document.createElement("h3");
        titulo.textContent = "PARTICIPANTES INSCRITOS";

        areaInscritos.appendChild(titulo);

        const { data: inscricoes, error } = await supabaseClient
            .from("inscricoes_eventos")
            .select("usuario_id")
            .eq("evento_id", evento.id);

        if (error) {
            console.error("Erro ao carregar participantes:", error);

            const mensagem = document.createElement("p");
            mensagem.textContent =
                "Não foi possível carregar os participantes.";

            areaInscritos.appendChild(mensagem);
            return;
        }

        const contador = document.createElement("p");
        contador.textContent =
            "Total de inscritos: " + inscricoes.length;

        areaInscritos.appendChild(contador);

        if (inscricoes.length === 0) {
            const mensagem = document.createElement("p");
            mensagem.textContent = "Ninguém se inscreveu ainda.";

            areaInscritos.appendChild(mensagem);
            return;
        }

        const ids = inscricoes.map(function(inscricao) {
            return inscricao.usuario_id;
        });

        const { data: participantes, error: erroPerfis } =
            await supabaseClient
                .from("perfis")
                .select("id, nickname, cargo")
                .in("id", ids);

        if (erroPerfis) {
            console.error("Erro ao buscar nomes:", erroPerfis);

            const mensagem = document.createElement("p");
            mensagem.textContent =
                "Não foi possível carregar os nomes dos participantes.";

            areaInscritos.appendChild(mensagem);
            return;
        }

        participantes.forEach(function(participante) {

            const nome = document.createElement("p");

            nome.textContent =
                "🏎️ " + participante.nickname +
                " — " + participante.cargo;

            areaInscritos.appendChild(nome);
        });
    }


    // PAINEL INTERNO DE EDIÇÃO DE EVENTOS

    function abrirPainelEdicao(evento) {

        const painelAnterior = document.getElementById("painelEdicaoEvento");

        if (painelAnterior) {
            painelAnterior.remove();
        }

        const dataAtual = new Date(evento.data_evento);

        const dataLocal = new Date(
            dataAtual.getTime() -
            dataAtual.getTimezoneOffset() * 60000
        ).toISOString().slice(0, 16);

        const painel = document.createElement("section");
        painel.id = "painelEdicaoEvento";
        painel.className = "painel-edicao-evento";

        painel.innerHTML = `
            <h2>EDITAR EVENTO</h2>

            <p class="subtitulo-edicao">
                Altere as informações do evento selecionado.
            </p>

            <form id="formEdicaoEvento">

                <label for="editarTitulo">Nome do evento</label>
                <input
                    type="text"
                    id="editarTitulo"
                    maxlength="100"
                    required
                >

                <label for="editarDescricao">Descrição</label>
                <textarea
                    id="editarDescricao"
                    maxlength="1000"
                    rows="5"
                    required
                ></textarea>

                <label for="editarData">Data e horário</label>
                <input
                    type="datetime-local"
                    id="editarData"
                    required
                >

                <label for="editarStatus">Status do evento</label>
                <select id="editarStatus" required>
                    <option value="PROXIMO">PRÓXIMO</option>
                    <option value="EM ANDAMENTO">EM ANDAMENTO</option>
                    <option value="ENCERRADO">ENCERRADO</option>
                </select>

                <div class="acoes-edicao-evento">

                    <button type="submit" class="botao-salvar-edicao">
                        SALVAR ALTERAÇÕES
                    </button>

                    <button
                        type="button"
                        id="cancelarEdicaoEvento"
                        class="botao-cancelar-edicao"
                    >
                        CANCELAR
                    </button>

                </div>

                <p
                    id="mensagemEdicaoEvento"
                    class="mensagem-edicao-evento"
                    aria-live="polite"
                ></p>

            </form>
        `;


        // PREENCHER OS CAMPOS

        painel.querySelector("#editarTitulo").value = evento.titulo;
        painel.querySelector("#editarDescricao").value = evento.descricao;
        painel.querySelector("#editarData").value = dataLocal;
        painel.querySelector("#editarStatus").value = evento.status;


        // MOSTRAR O PAINEL

        listaEventos.parentNode.insertBefore(painel, listaEventos);

        painel.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });


        // CANCELAR EDIÇÃO

        painel.querySelector("#cancelarEdicaoEvento").addEventListener("click", function() {
            painel.remove();
        });


        // SALVAR EDIÇÃO

        painel.querySelector("#formEdicaoEvento").addEventListener("submit", async function(eventoForm) {

            eventoForm.preventDefault();

            const mensagem = painel.querySelector("#mensagemEdicaoEvento");
            const botaoSalvar = painel.querySelector(".botao-salvar-edicao");

            if (!podeGerenciarEventos || !usuarioAtual) {
                mensagem.textContent =
                    "Você não tem permissão para editar eventos.";

                mensagem.className = "mensagem-edicao-evento erro";
                return;
            }

            const novoTitulo = painel.querySelector("#editarTitulo").value.trim();
            const novaDescricao = painel.querySelector("#editarDescricao").value.trim();
            const novaData = painel.querySelector("#editarData").value;
            const novoStatus = painel.querySelector("#editarStatus").value;

            if (!novoTitulo || !novaDescricao || !novaData) {
                mensagem.textContent = "Preencha todos os campos!";
                mensagem.className = "mensagem-edicao-evento erro";
                return;
            }

            const dataConvertida = new Date(novaData);

            if (
                !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(novaData) ||
                Number.isNaN(dataConvertida.getTime())
            ) {
                mensagem.textContent = "Informe uma data válida!";
                mensagem.className = "mensagem-edicao-evento erro";
                return;
            }

            const statusPermitidos = [
                "PROXIMO",
                "EM ANDAMENTO",
                "ENCERRADO"
            ];

            if (!statusPermitidos.includes(novoStatus)) {
                mensagem.textContent = "Status inválido!";
                mensagem.className = "mensagem-edicao-evento erro";
                return;
            }

            botaoSalvar.disabled = true;
            botaoSalvar.textContent = "SALVANDO...";

            mensagem.textContent = "";
            mensagem.className = "mensagem-edicao-evento";

            const { error } = await supabaseClient
                .from("eventos")
                .update({
                    titulo: novoTitulo,
                    descricao: novaDescricao,
                    data_evento: dataConvertida.toISOString(),
                    status: novoStatus
                })
                .eq("id", evento.id);

            if (error) {

                console.error("Erro ao editar evento:", error);

                mensagem.textContent =
                    "Erro ao salvar: " + error.message;

                mensagem.className = "mensagem-edicao-evento erro";

                botaoSalvar.disabled = false;
                botaoSalvar.textContent = "SALVAR ALTERAÇÕES";

                return;
            }

            mensagem.textContent =
                "EVENTO ATUALIZADO COM SUCESSO! 💚";

            mensagem.className = "mensagem-edicao-evento sucesso";

            botaoSalvar.textContent = "SALVO!";

            // Atualiza os cartões sem remover o painel
            await carregarEventos();
        });
    }


    // CARREGAR EVENTOS

    async function carregarEventos() {

        listaEventos.innerHTML = "<p>Carregando eventos...</p>";

        const { data: eventos, error } = await supabaseClient
            .from("eventos")
            .select("*")
            .order("data_evento", { ascending: true });

        if (error) {
            console.error("Erro ao carregar eventos:", error);

            listaEventos.textContent =
                "Não foi possível carregar os eventos.";

            return;
        }

        listaEventos.innerHTML = "";

        if (!eventos || eventos.length === 0) {
            listaEventos.textContent =
                "Nenhum evento publicado no momento.";

            return;
        }


        // CRIAR CARTÕES

        for (const evento of eventos) {

            const cartao = document.createElement("div");
            cartao.className = "cartao-evento";

            const status = document.createElement("span");
            status.className = "status-evento";
            status.textContent = evento.status;

            const titulo = document.createElement("h2");
            titulo.textContent = evento.titulo;

            const descricao = document.createElement("p");
            descricao.textContent = evento.descricao;

            const data = document.createElement("p");
            data.textContent =
                "📅 " + formatarDataEvento(evento.data_evento);

            cartao.appendChild(status);
            cartao.appendChild(titulo);
            cartao.appendChild(descricao);
            cartao.appendChild(data);

            const eventoFuturo =
                new Date(evento.data_evento).getTime() > Date.now();

            const aceitaInscricoes =
                evento.status === "PROXIMO" && eventoFuturo;


            // INSCRIÇÕES DOS MEMBROS

            if (
                usuarioAtual &&
                perfilAtual &&
                perfilAtual.aprovado
            ) {

                if (aceitaInscricoes) {

                    const { data: minhaInscricao, error: erroMinhaInscricao } =
                        await supabaseClient
                            .from("inscricoes_eventos")
                            .select("id")
                            .eq("evento_id", evento.id)
                            .eq("usuario_id", usuarioAtual.id)
                            .maybeSingle();

                    if (erroMinhaInscricao) {

                        console.error(
                            "Erro ao verificar inscrição:",
                            erroMinhaInscricao
                        );

                        const mensagem = document.createElement("p");
                        mensagem.textContent =
                            "Não foi possível verificar sua inscrição.";

                        cartao.appendChild(mensagem);

                    } else {

                        const botao = document.createElement("button");
                        botao.type = "button";

                        if (minhaInscricao) {
                            botao.textContent = "CANCELAR INSCRIÇÃO";
                            botao.className = "botao-inscricao-cancelar";
                        } else {
                            botao.textContent = "INSCREVER-SE";
                            botao.className = "botao-inscricao";
                        }

                        botao.addEventListener("click", async function() {

                            botao.disabled = true;
                            botao.textContent = "AGUARDE...";

                            let resultado;

                            if (minhaInscricao) {

                                resultado = await supabaseClient
                                    .from("inscricoes_eventos")
                                    .delete()
                                    .eq("evento_id", evento.id)
                                    .eq("usuario_id", usuarioAtual.id);

                            } else {

                                resultado = await supabaseClient
                                    .from("inscricoes_eventos")
                                    .insert({
                                        evento_id: evento.id,
                                        usuario_id: usuarioAtual.id
                                    });
                            }

                            if (resultado.error) {

                                console.error(resultado.error);

                                if (resultado.error.code === "23505") {
                                    mostrarNotificacao(
                                        "Você já está inscrito neste evento!",
                                        "aviso"
                                    );
                                } else {
                                    mostrarNotificacao(
                                        "Erro na inscrição: " + resultado.error.message,
                                        "erro"
                                    );
                                }

                                botao.disabled = false;

                                botao.textContent = minhaInscricao
                                    ? "CANCELAR INSCRIÇÃO"
                                    : "INSCREVER-SE";

                                return;
                            }

                            mostrarNotificacao(
                                minhaInscricao
                                    ? "Inscrição cancelada com sucesso!"
                                    : "Você está inscrito no evento! 💚",
                                "sucesso"
                            );

                            await carregarEventos();
                        });

                        cartao.appendChild(botao);
                    }

                } else {

                    const mensagem = document.createElement("p");

                    mensagem.textContent =
                        evento.status === "ENCERRADO"
                            ? "Este evento já foi encerrado."
                            : "As inscrições não estão disponíveis.";

                    cartao.appendChild(mensagem);
                }

            } else if (!usuarioAtual && aceitaInscricoes) {

                const mensagem = document.createElement("p");

                mensagem.textContent =
                    "Faça login e tenha seu cadastro aprovado para participar.";

                cartao.appendChild(mensagem);

            } else if (!usuarioAtual) {

                const mensagem = document.createElement("p");

                mensagem.textContent =
                    "Faça login para acompanhar os eventos.";

                cartao.appendChild(mensagem);
            }


            // PARTICIPANTES VISÍVEIS PARA A LIDERANÇA

            if (podeGerenciarEventos) {

                const areaInscritos = document.createElement("div");
                areaInscritos.className = "lista-inscritos-evento";

                cartao.appendChild(areaInscritos);

                await carregarParticipantes(evento, areaInscritos);
            }


            // AÇÕES DA LIDERANÇA

            if (podeGerenciarEventos) {

                const acoes = document.createElement("div");
                acoes.className = "acoes-evento";


                // EDITAR

                const botaoEditar = document.createElement("button");
                botaoEditar.type = "button";
                botaoEditar.className = "botao-editar-evento";
                botaoEditar.textContent = "EDITAR";

                botaoEditar.addEventListener("click", function() {
                    abrirPainelEdicao(evento);
                });


                // EXCLUIR

                const botaoExcluir = document.createElement("button");
                botaoExcluir.type = "button";
                botaoExcluir.className = "botao-excluir-evento";
                botaoExcluir.textContent = "EXCLUIR";

                botaoExcluir.addEventListener("click", async function() {

                    const confirmar = confirm(
                        "Deseja realmente excluir o evento '" +
                        evento.titulo + "'?"
                    );

                    if (!confirmar) return;

                    botaoExcluir.disabled = true;
                    botaoExcluir.textContent = "EXCLUINDO...";

                    const { error } = await supabaseClient
                        .from("eventos")
                        .delete()
                        .eq("id", evento.id);

                    if (error) {

                        mostrarNotificacao("Erro ao excluir: " + error.message, "erro");
                        console.error(error);

                        botaoExcluir.disabled = false;
                        botaoExcluir.textContent = "EXCLUIR";
                        return;
                    }

                    mostrarNotificacao("Evento excluído com sucesso!", "sucesso");

                    await carregarEventos();
                });

                acoes.appendChild(botaoEditar);
                acoes.appendChild(botaoExcluir);

                cartao.appendChild(acoes);
            }

            listaEventos.appendChild(cartao);
        }
    }


    // PUBLICAR EVENTO

    if (formularioEvento) {

        formularioEvento.addEventListener("submit", async function(evento) {

            evento.preventDefault();

            if (!podeGerenciarEventos || !usuarioAtual) {
                mostrarNotificacao("Você não tem permissão para publicar eventos.", "erro");
                return;
            }

            const titulo = document
                .getElementById("tituloEvento")
                .value.trim();

            const descricao = document
                .getElementById("descricaoEvento")
                .value.trim();

            const data = document
                .getElementById("dataEvento")
                .value;

            if (!titulo || !descricao || !data) {
                mostrarNotificacao("Preencha todos os campos!", "aviso");
                return;
            }

            const dataConvertida = new Date(data);

            if (
                Number.isNaN(dataConvertida.getTime()) ||
                dataConvertida.getTime() <= Date.now()
            ) {
                mostrarNotificacao("Escolha uma data futura válida!", "aviso");
                return;
            }

            const botao = formularioEvento.querySelector("button");

            botao.disabled = true;
            botao.textContent = "PUBLICANDO...";

            const { error } = await supabaseClient
                .from("eventos")
                .insert({
                    titulo: titulo,
                    descricao: descricao,
                    data_evento: dataConvertida.toISOString(),
                    criado_por: usuarioAtual.id
                });

            if (error) {

                mostrarNotificacao("Erro ao publicar: " + error.message, "erro");
                console.error(error);

                botao.disabled = false;
                botao.textContent = "PUBLICAR EVENTO";
                return;
            }

            mostrarNotificacao("Evento publicado com sucesso! 💚", "sucesso");

            formularioEvento.reset();

            botao.disabled = false;
            botao.textContent = "PUBLICAR EVENTO";

            await carregarEventos();
        });
    }


    // INICIAR SISTEMA

    async function iniciarSistemaEventos() {

        await verificarPermissaoEventos();

        await carregarEventos();
    }

    iniciarSistemaEventos();
}


// ==========================================
// EVENTOS EM DESTAQUE NA PÁGINA INICIAL
// ==========================================

const listaEventosInicio = document.getElementById("listaEventosInicio");

if (listaEventosInicio) {

    async function carregarEventosInicio() {

        const agora = new Date().toISOString();

        const { data: eventos, error } = await supabaseClient
            .from("eventos")
            .select("titulo, descricao, data_evento, status")
            .eq("status", "PROXIMO")
            .gte("data_evento", agora)
            .order("data_evento", { ascending: true })
            .limit(3);

        if (error) {

            console.error("Erro ao carregar eventos em destaque:", error);

            listaEventosInicio.textContent =
                "Não foi possível carregar os próximos eventos.";

            return;
        }

        listaEventosInicio.innerHTML = "";

        if (!eventos || eventos.length === 0) {

            listaEventosInicio.textContent =
                "Nenhum evento próximo no momento. Fique de olho nas novidades!";

            return;
        }

        eventos.forEach(function(evento) {

            const cartao = document.createElement("article");
            cartao.className = "cartao-evento-inicio";

            const status = document.createElement("span");
            status.className = "status-evento";
            status.textContent = evento.status;

            const titulo = document.createElement("h3");
            titulo.textContent = evento.titulo;

            const descricao = document.createElement("p");
            descricao.textContent = evento.descricao;

            const data = document.createElement("p");

            data.textContent = "📅 " +
                new Date(evento.data_evento).toLocaleString("pt-BR", {
                    dateStyle: "short",
                    timeStyle: "short"
                });

            cartao.appendChild(status);
            cartao.appendChild(titulo);
            cartao.appendChild(descricao);
            cartao.appendChild(data);

            listaEventosInicio.appendChild(cartao);
        });
    }

    carregarEventosInicio();
}


// =====================================
// SISTEMA DE NOTIFICAÇÕES PERSONALIZADAS
// =====================================

function mostrarNotificacao(mensagem, tipo = "sucesso") {

    let notificacao = document.getElementById("notificacaoSite");

    if (!notificacao) {
        notificacao = document.createElement("div");
        notificacao.id = "notificacaoSite";
        notificacao.className = "notificacao-site";

        document.body.appendChild(notificacao);
    }

    notificacao.className = `notificacao-site ${tipo}`;
    notificacao.textContent = mensagem;

    notificacao.classList.add("mostrar");

    clearTimeout(notificacao.timeout);

    notificacao.timeout = setTimeout(() => {
        notificacao.classList.remove("mostrar");
    }, 3500);
}
