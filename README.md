# 📰 Painel de Notícias (RSS Feed Aggregator)

Um agregador de notícias simples, dinâmico e responsivo desenvolvido inteiramente no Front-end. O projeto consome feeds RSS de portais de notícias do Brasil e exibe as informações em um painel de cards.

🔗 **Acesse o projeto online:** [https://carvalh0-samuel.github.io/RSS-Feed-Aggregator/](https://carvalh0-samuel.github.io/RSS-Feed-Aggregator/)

## 📷 Captura de Tela
<div align="center">
<img src="./screenshots/Screenshot_1.png" alt="Tela Principal - Home" width="700" />
</div>

## 🚀 Funcionalidades

* **Múltiplas fontes:** carregamento simultâneo dos feeds de G1, G1 DF, CNN Brasil, Metrópoles, Jovem Pan, Conexão Política, InfoMoney e Canaltech, com até 6 notícias por fonte.
* **Filtro por fonte:** a última escolha fica salva no navegador.
* **Busca por título:** ignora acentos e diferenças entre maiúsculas e minúsculas.
* **Salvar para depois:** notícias marcadas com estrela ficam na aba "★ Salvas".
* **Controle de leitura:** notícias já abertas aparecem apagadas.
* **Selo "NOVO":** destaca publicações da última hora.
* **Atualização automática:** a cada 15 minutos com a aba visível, ou pelo botão "Atualizar".
* **Tolerância a falhas:** se um feed falhar, os demais continuam carregando e o portal é indicado no cabeçalho.
* **Tratamento de imagens:** busca a foto na miniatura, no anexo ou no HTML da notícia, tenta alternativas quando um link quebra e, em último caso, exibe um quadro com o nome do portal.
* **Datas relativas:** conversão de UTC para o horário local, no formato "há 15 min".
* **Interface responsiva:** modo claro ou escuro conforme o aparelho, cores por fonte e destaque para a notícia mais recente.

## 🛠️ Tecnologias Utilizadas

* **HTML5** (semântica e acessibilidade)
* **CSS3** (Grid Layout, Flexbox, variáveis e media queries)
* **JavaScript puro** (ES6+, Fetch API, Async/Await, DOMParser, localStorage e manipulação do DOM)
* **[rss2json](https://rss2json.com/)** (converte os feeds RSS em JSON e contorna o bloqueio de CORS do navegador)
* **GitHub Pages** (hospedagem)

## ➕ Como adicionar ou trocar uma fonte

Edite a lista `feeds` no início de `js/script.js`:

```js
{ nome: 'Nome do Portal', cor: '#1864ab', url: 'https://exemplo.com/feed/' }
```

## ⚠️ Limitações

* O projeto depende da disponibilidade e dos limites do serviço rss2json, e as notícias podem chegar com atraso por causa do cache dele.
* Algumas notícias podem ficar sem foto quando o feed não envia nenhuma imagem utilizável.
* As notícias salvas e lidas ficam apenas no navegador usado, sem sincronização entre aparelhos.
