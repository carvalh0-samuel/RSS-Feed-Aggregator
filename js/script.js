const feeds = [
    { nome: 'G1', cor: '#c4170c', url: 'https://g1.globo.com/rss/g1/' },
    { nome: 'CNN Brasil', cor: '#9b0000', url: 'https://www.cnnbrasil.com.br/feed/' },
    { nome: 'Metrópoles', cor: '#b02a6f', url: 'https://www.metropoles.com/feed' },
    { nome: 'Jovem Pan', cor: '#c92a2a', url: 'https://jovempan.com.br/feed/' },
    { nome: 'Conexão Política', cor: '#1c4e80', url: 'https://conexaopolitica.com.br/feed/' },
    { nome: 'InfoMoney', cor: '#087f5b', url: 'https://www.infomoney.com.br/feed/' },
    { nome: 'G1 DF', cor: '#d9480f', url: 'https://g1.globo.com/rss/g1/df/distrito-federal/' },
    { nome: 'Canaltech', cor: '#1864ab', url: 'https://canaltech.com.br/rss/' },
    { nome: 'Gazeta do Povo', cor: '#1864ab', url: 'https://www.gazetadopovo.com.br/feed/rss/ultimas-noticias.xml' },
    { nome: 'BBC News Brasil', cor: '#b80000', url: 'http://www.bbc.co.uk/portuguese/index.xml' }
];

const NOTICIAS_POR_FONTE = 6;
const INTERVALO = 15 * 60 * 1000;

const container = document.getElementById('news-container');
const filtros = document.getElementById('filtros');
const busca = document.getElementById('busca');
const status = document.getElementById('status');
const botaoAtualizar = document.getElementById('atualizar');

function ler(chave, padrao) {
    try { return JSON.parse(localStorage.getItem('painel.' + chave)) ?? padrao; } catch { return padrao; }
}
function gravar(chave, valor) {
    try { localStorage.setItem('painel.' + chave, JSON.stringify(valor)); } catch { /* armazenamento indisponível */ }
}

let noticias = ler('noticias', []);
let favoritas = ler('favoritas', []);
let lidas = ler('lidas', []);
let filtro = ler('filtro', 'Todas');
let ultimaTentativa = 0;
let carregando = false;

function parseData(texto) {
    if (!texto) return null;
    const data = new Date(texto.replace(' ', 'T') + 'Z');
    return Number.isNaN(data.getTime()) ? null : data;
}
const tempo = n => parseData(n.pubDate)?.getTime() || 0;

function tempoRelativo(data) {
    if (!data) return 'Data não informada';
    const min = Math.max(0, Math.floor((Date.now() - data) / 60000));
    if (min < 1) return 'agora';
    if (min < 60) return `há ${min} min`;
    if (min < 1440) return `há ${Math.floor(min / 60)} h`;
    return data.toLocaleDateString('pt-BR');
}

function urlSegura(url) {
    try {
        const u = new URL(url);
        return ['http:', 'https:'].includes(u.protocol) ? u.href : null;
    } catch { return null; }
}

// Endereços que costumam ser emoji, avatar ou contador de acessos, e não a foto da notícia
const IMG_IGNORAR = /s\.w\.org|\/emoji\/|gravatar\.com|feedburner\.com|doubleclick\.net|\/pixel\.(gif|png)/i;

function normalizarImagem(url, base) {
    if (!url) return null;
    try {
        // aceita endereço relativo (/foto.jpg) e corrige &amp;
        const u = new URL(url.trim().replace(/&amp;/g, '&'), base);
        // o GitHub Pages usa https, então a imagem também precisa usar
        if (u.protocol === 'http:') u.protocol = 'https:';
        return u.protocol === 'https:' && !IMG_IGNORAR.test(u.href) ? u.href : null;
    } catch { return null; }
}

// Devolve várias opções, em ordem de preferência
function extrairImagens(item) {
    const anexo = item.enclosure || {};
    const anexoEhMidia = /^(audio|video)\//i.test(anexo.type || '');
    const candidatas = [item.thumbnail, anexoEhMidia ? null : anexo.link, anexo.thumbnail];

    for (const html of [item.content, item.description]) {
        const doc = new DOMParser().parseFromString(html || '', 'text/html');
        for (const img of doc.querySelectorAll('img')) {
            const pequena = ['width', 'height'].some(a => img.hasAttribute(a) && parseInt(img.getAttribute(a), 10) < 50);
            if (pequena) continue;
            candidatas.push(
                img.getAttribute('data-src'),
                img.getAttribute('data-lazy-src'),
                img.getAttribute('src'),
                img.getAttribute('srcset')?.trim().split(/\s+/)[0].replace(/,$/, '')
            );
        }
    }
    return [...new Set(candidatas.map(c => normalizarImagem(c, item.link)).filter(Boolean))].slice(0, 5);
}

function imagemReserva(nome, cor) {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='200'><rect width='400' height='200' fill='${cor}'/><text x='200' y='109' fill='#fff' font-family='sans-serif' font-size='26' font-weight='bold' text-anchor='middle'>${nome}</text></svg>`;
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

// Tenta uma opção por vez e só usa a reserva quando todas falham
function criarImagem(n, cor) {
    const fila = (n.imagens || [n.imagem]).map(u => normalizarImagem(u, n.link)).filter(Boolean);
    const img = criar('img');
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer'; // alguns portais bloqueiam imagem aberta a partir de outro site
    const proxima = () => {
        const url = fila.shift();
        if (!url) img.onload = img.onerror = null;
        img.src = url || imagemReserva(n.fonte, cor);
    };
    img.onerror = proxima;
    img.onload = () => { if (img.naturalWidth < 50 || img.naturalHeight < 50) proxima(); };
    proxima();
    return img;
}

// O texto pode vir com entidades HTML (ex.: &amp;)
const decodificar = texto => new DOMParser().parseFromString(texto || '', 'text/html').body.textContent;

async function buscarFeed(feed) {
    const url = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}`;
    const resposta = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    const dados = await resposta.json();
    if (dados.status !== 'ok') throw new Error(dados.message || 'feed inválido');
    return dados.items.slice(0, NOTICIAS_POR_FONTE).map(item => ({
        titulo: decodificar(item.title),
        link: urlSegura(item.link) || '#',
        imagens: extrairImagens(item),
        pubDate: item.pubDate,
        fonte: feed.nome
    }));
}

async function carregarNoticias() {
    if (carregando) return;
    carregando = true;
    ultimaTentativa = Date.now();
    status.textContent = 'Atualizando...';
    botaoAtualizar.disabled = true;

    const resultados = await Promise.allSettled(feeds.map(buscarFeed));
    const falhas = [];
    const novas = resultados.flatMap((r, i) => {
        if (r.status === 'fulfilled') return r.value;
        console.error(`Erro no feed ${feeds[i].nome}:`, r.reason);
        falhas.push(feeds[i].nome);
        return noticias.filter(n => n.fonte === feeds[i].nome); // mantém as anteriores
    });

    noticias = novas.sort((a, b) => tempo(b) - tempo(a));
    gravar('noticias', noticias);
    carregando = false;
    botaoAtualizar.disabled = false;

    if (falhas.length === feeds.length) {
        status.textContent = 'Não foi possível atualizar. Tente novamente.';
    } else {
        const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        status.textContent = `Atualizado às ${hora}` + (falhas.length ? ` · falhou: ${falhas.join(', ')}` : '');
    }
    desenhar();
}

function criar(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto) el.textContent = texto;
    return el;
}

function criarCard(n) {
    const card = criar('article', 'card');
    const cor = feeds.find(f => f.nome === n.fonte)?.cor || '#0078d7';
    card.style.setProperty('--cor', cor);
    if (lidas.includes(n.link)) card.classList.add('lida');

    const img = criarImagem(n, cor);

    const link = criar('a', '', n.titulo);
    link.href = n.link;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const marcarLida = () => {
        if (!lidas.includes(n.link)) {
            lidas = [...lidas, n.link].slice(-500);
            gravar('lidas', lidas);
        }
        card.classList.add('lida');
    };
    link.addEventListener('click', marcarLida);
    link.addEventListener('auxclick', e => { if (e.button === 1) marcarLida(); });

    const salva = favoritas.some(f => f.link === n.link);
    const estrela = criar('button', 'estrela', salva ? '★' : '☆');
    estrela.type = 'button';
    estrela.setAttribute('aria-pressed', salva);
    estrela.setAttribute('aria-label', 'Salvar para depois');
    estrela.addEventListener('click', () => {
        favoritas = salva ? favoritas.filter(f => f.link !== n.link) : [n, ...favoritas];
        gravar('favoritas', favoritas);
        desenhar();
    });

    const titulo = criar('h3');
    titulo.append(link);
    const data = parseData(n.pubDate);
    const conteudo = criar('div', 'card-content');
    conteudo.append(criar('span', 'fonte', n.fonte), titulo, criar('p', 'data', tempoRelativo(data)));

    card.append(img, conteudo, estrela);
    if (data && Date.now() - data < 3600000) card.append(criar('span', 'novo', 'NOVO'));
    return card;
}

const semAcento = texto => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function desenhar() {
    const termo = semAcento(busca.value.trim());
    let lista = filtro === 'Salvas' ? favoritas : noticias;
    if (filtro !== 'Todas' && filtro !== 'Salvas') lista = lista.filter(n => n.fonte === filtro);
    lista = lista.filter(n => semAcento(n.titulo).includes(termo));
    lista = [...new Map(lista.map(n => [n.link, n])).values()];

    const cards = lista.map(criarCard);
    if (cards.length && filtro === 'Todas' && !termo) cards[0].classList.add('destaque');
    if (!cards.length) cards.push(criar('p', 'vazio', carregando ? 'Carregando notícias...' : 'Nenhuma notícia por aqui.'));
    container.replaceChildren(...cards);
}

function desenharFiltros() {
    filtros.replaceChildren(...['Todas', 'Salvas', ...feeds.map(f => f.nome)].map(valor => {
        const botao = criar('button', '', valor === 'Salvas' ? '★ Salvas' : valor);
        botao.type = 'button';
        botao.setAttribute('aria-pressed', valor === filtro);
        botao.addEventListener('click', () => {
            filtro = valor;
            gravar('filtro', filtro);
            [...filtros.children].forEach(b => b.setAttribute('aria-pressed', b === botao));
            desenhar();
        });
        return botao;
    }));
}

function atualizarSeAntigo() {
    if (!document.hidden && Date.now() - ultimaTentativa >= INTERVALO) carregarNoticias();
}

busca.addEventListener('input', desenhar);
botaoAtualizar.addEventListener('click', carregarNoticias);
document.addEventListener('visibilitychange', atualizarSeAntigo);
setInterval(atualizarSeAntigo, 60000);
// Mantém "há X min" em dia sem tirar o foco de quem navega pelo teclado
setInterval(() => { if (!document.hidden && !container.contains(document.activeElement)) desenhar(); }, 60000);

desenharFiltros();
carregarNoticias();
desenhar();
