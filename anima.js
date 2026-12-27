// Animações da proposta de visual (sem bibliotecas).
// 1) Os blocos entram suavemente quando aparecem na tela, um depois do outro.
// 2) O item do menu da seção visível fica marcado.
// 3) Botão ◐: troca entre a versão escura e a clara e guarda a escolha.
// 4) Paralaxe leve da letra da Bru no topo.
document.addEventListener("DOMContentLoaded", () => {
  const raiz = document.documentElement;
  const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- 1) Entrada ao rolar, em cascata ----------
  const alvos = document.querySelectorAll(".titulo-secao, .sub, h3.bloco, .cartao, .galeria figure, .campanha figure, .etapa, .tipo-linha, .destaque, .sobre, .numero");
  alvos.forEach(el => {
    el.classList.add("revelar");
    // Itens vizinhos de uma mesma grade entram com 90 ms de diferença (no máximo 0,45 s)
    const irmaos = [...el.parentElement.children];
    const i = irmaos.indexOf(el) % 6;
    if (!calmo) el.style.transitionDelay = (i * 0.09) + "s";
  });
  const ver = new IntersectionObserver(entradas => {
    entradas.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add("visivel");
        ver.unobserve(e.target);
        // Depois de entrar, tira o atraso para o hover responder na hora
        setTimeout(() => { e.target.style.transitionDelay = ""; }, 1400);
      }
    });
  }, { threshold: 0.12 });
  alvos.forEach(el => ver.observe(el));

  // ---------- 2) Menu marca a seção visível ----------
  const links = document.querySelectorAll(".menu nav a");
  const secoes = [...links].map(a => document.querySelector(a.getAttribute("href"))).filter(Boolean);
  const marcar = new IntersectionObserver(entradas => {
    entradas.forEach(e => {
      if (e.isIntersecting) links.forEach(a => a.classList.toggle("ativo", a.getAttribute("href") === "#" + e.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  secoes.forEach(s => marcar.observe(s));

  // ---------- 3) Versão clara / escura ----------
  // As imagens com data-claro trocam para a versão positiva da Bru no tema claro.
  const imgs = document.querySelectorAll("img[data-claro]");
  imgs.forEach(img => { img.dataset.escuro = img.getAttribute("src"); });
  const aplicar = tema => {
    if (tema === "claro") raiz.dataset.tema = "claro"; else delete raiz.dataset.tema;
    imgs.forEach(img => { img.src = tema === "claro" ? img.dataset.claro : img.dataset.escuro; });
  };
  aplicar(raiz.dataset.tema === "claro" ? "claro" : "escuro");
  const botao = document.querySelector(".tema");
  if (botao) botao.addEventListener("click", () => {
    const novo = raiz.dataset.tema === "claro" ? "escuro" : "claro";
    aplicar(novo);
    try { localStorage.setItem("tema", novo); } catch (e) {}
  });

  // ---------- Vídeos em loop: se o arquivo ainda não existir, mostra o GIF de reserva ----------
  document.querySelectorAll("video[data-reserva]").forEach(video => {
    const trocar = () => {
      const img = document.createElement("img");
      img.className = video.className; img.src = video.dataset.reserva;
      img.alt = video.getAttribute("aria-label") || "";
      video.replaceWith(img);
    };
    const fontes = video.querySelectorAll("source");
    const ultima = fontes[fontes.length - 1];
    if (ultima) ultima.addEventListener("error", trocar); else video.addEventListener("error", trocar);
    if (video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) trocar();
  });

  // ---------- 5) Pop-up (caixa de luz) para imagens e vídeos ----------
  // Clique numa imagem: abre grande. Setas ← → (ou os botões) passam para as outras da MESMA seção.
  // Esc, clique fora ou × fecham. E-mails e peças muito altas abrem com rolagem.
  // Vídeos (Vimeo/YouTube e o loop do PARE): botão "⤢ Ampliar" no canto.
  const SELETOR_IMG = ".galeria img, .campanha img, .frames img, .etapa img, .destaque img, .tipo-linha img, .antes-depois img, .cartao .capa";
  const caixa = document.createElement("div");
  caixa.className = "caixa";
  caixa.setAttribute("role", "dialog");
  caixa.setAttribute("aria-modal", "true");
  caixa.setAttribute("aria-label", "Imagem ampliada");
  caixa.hidden = true;
  caixa.innerHTML =
    '<button class="caixa-fechar" type="button" aria-label="Fechar">×</button>' +
    '<button class="caixa-seta ant" type="button" aria-label="Anterior">‹</button>' +
    '<div class="caixa-palco"></div>' +
    '<button class="caixa-seta prox" type="button" aria-label="Próxima">›</button>' +
    '<p class="caixa-legenda"></p>';
  document.body.appendChild(caixa);
  const palco = caixa.querySelector(".caixa-palco");
  const legenda = caixa.querySelector(".caixa-legenda");
  let grupo = [], atual = 0, voltarFoco = null;

  const legendaDe = el => {
    const fig = el.closest("figure");
    const cap = fig && fig.querySelector("figcaption");
    const card = el.closest(".cartao, .etapa");
    const tit = card && card.querySelector("h3, h4");
    return (cap && cap.textContent) || (tit && tit.textContent) || el.getAttribute("alt") || el.getAttribute("aria-label") || el.title || "";
  };
  const mostrar = i => {
    atual = (i + grupo.length) % grupo.length;
    const el = grupo[atual];
    palco.innerHTML = "";
    palco.classList.remove("longa");
    let novo;
    if (el.tagName === "IFRAME") {
      novo = document.createElement("div"); novo.className = "caixa-video";
      const f = document.createElement("iframe");
      f.src = el.src + (el.src.includes("?") ? "&" : "?") + "autoplay=1";
      f.allow = "autoplay; fullscreen; picture-in-picture; encrypted-media"; f.title = el.title;
      novo.appendChild(f);
    } else if (el.tagName === "VIDEO") {
      novo = el.cloneNode(true); novo.removeAttribute("class"); novo.controls = true; novo.play && novo.play();
    } else {
      novo = document.createElement("img");
      novo.src = el.currentSrc || el.src; novo.alt = el.alt || "";
      // peça muito alta (e-mail inteiro): abre na largura e rola.
      // Mede a imagem nova depois de carregar (a da página pode ainda não ter carregado, por ser "lazy").
      const medir = () => { if (novo.naturalHeight / novo.naturalWidth > 1.9) palco.classList.add("longa"); };
      if (novo.complete && novo.naturalWidth) medir(); else novo.addEventListener("load", medir, { once: true });
    }
    palco.appendChild(novo);
    palco.scrollTop = 0;
    legenda.textContent = legendaDe(el) + (grupo.length > 1 ? "  ·  " + (atual + 1) + "/" + grupo.length : "");
    caixa.querySelectorAll(".caixa-seta").forEach(b => b.hidden = grupo.length < 2);
  };
  const abrir = (lista, el) => {
    grupo = lista; voltarFoco = document.activeElement;
    caixa.hidden = false; document.body.classList.add("sem-rolagem");
    requestAnimationFrame(() => caixa.classList.add("aberta"));
    mostrar(lista.indexOf(el));
    caixa.querySelector(".caixa-fechar").focus();
  };
  const fechar = () => {
    caixa.classList.remove("aberta"); document.body.classList.remove("sem-rolagem");
    palco.innerHTML = "";               // para vídeos que estavam tocando
    caixa.hidden = true;
    if (voltarFoco) voltarFoco.focus();
  };
  caixa.querySelector(".caixa-fechar").addEventListener("click", fechar);
  caixa.querySelector(".ant").addEventListener("click", () => mostrar(atual - 1));
  caixa.querySelector(".prox").addEventListener("click", () => mostrar(atual + 1));
  caixa.addEventListener("click", e => { if (e.target === caixa || e.target === palco) fechar(); });
  document.addEventListener("keydown", e => {
    if (caixa.hidden) return;
    if (e.key === "Escape") fechar();
    else if (e.key === "ArrowLeft") mostrar(atual - 1);
    else if (e.key === "ArrowRight") mostrar(atual + 1);
  });

  // Imagens: o grupo é a seção (as setas não pulam de Fotografia para Design, por exemplo).
  // Os seletores são lidos na hora do clique, porque o vídeo do PARE pode ter virado GIF.
  document.addEventListener("click", e => {
    let el = e.target.closest(SELETOR_IMG);
    if (!el || e.target.closest(".caixa")) return;
    // Etapa "Vistas e blueprint": as duas imagens estão empilhadas; abre sempre pela primeira (vistas)
    const par = el.closest(".alterna");
    if (par) el = par.querySelector("img");
    const secao = el.closest("section") || document.body;
    abrir([...secao.querySelectorAll(SELETOR_IMG)], el);
  });
  // Vídeos embutidos: botão de ampliar sobre cada um
  document.querySelectorAll(".video iframe").forEach(f => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "ampliar"; b.textContent = "⤢ Ampliar";
    b.setAttribute("aria-label", "Ampliar o vídeo " + (f.title || ""));
    b.addEventListener("click", () => abrir([f], f));
    f.parentElement.appendChild(b);
  });

  // ---------- 4) Paralaxe da letra da Bru ----------
  const fundo = document.querySelector(".hero .bru-fundo");
  if (fundo && !calmo) {
    let pedido = false;
    window.addEventListener("scroll", () => {
      if (pedido) return;
      pedido = true;
      requestAnimationFrame(() => {
        fundo.style.transform = "translateY(" + (window.scrollY * 0.25) + "px)";
        pedido = false;
      });
    }, { passive: true });
  }
});

/* ---------- Proteção leve das imagens ----------
   Bloqueia o clique direito ("Salvar imagem como") e o arrastar em imagens e vídeos.
   Não impede print de tela nem quem abre o código da página: é só um desestímulo. */
document.addEventListener("contextmenu", (e) => {
  if (e.target.closest("img, video, .caixa")) e.preventDefault();
});
document.addEventListener("dragstart", (e) => {
  if (e.target.closest("img, video")) e.preventDefault();
});