# Macaco Pulador — Desafio de Matemática 🐒

Jogo de plataforma lateral 16-bit em Phaser 3, sem SVG: o macaco pula em
8 plataformas em alturas diferentes e precisa pegar o número que responde
a continha da rodada — por exemplo, `7 + ? = 11`.

- **Continha por rodada:** adição, subtração e multiplicação, com número faltando
- **Tempo:** 10 segundos por conta, com barrinha de tempo que não tapa o HUD
- **Números nas plataformas:** 1 certo + 7 distratores; errar tira 5 pontos e 2 segundos
- **Bônus:** relógio (+5s) e borracha 50/50 (apaga metade das erradas)
- **Controles:** setas / WASD + Espaço (pulo duplo) e toque no celular
- **Placar:** pontos, acertos e rodada; botão "Nova partida"

## Jogar na web (GitHub Pages)

Site ao vivo (depois de ativar o Pages, veja abaixo):

**https://hskbr.github.io/monkey-mat/**

O site publicado é a pasta `docs/` — um único `index.html` autocontido
(com o Phaser embutido), então não depende de caminho de build.

### Ativar o GitHub Pages (1 minuto, só na primeira vez)

1. No GitHub, abra o repositório **hskbr/monkey-mat** → **Settings** → **Pages**.
2. Em **Build and deployment → Source**, escolha **Deploy from a branch**.
3. Branch: **main**, pasta: **/docs**. Clique em **Save**.
4. Aguarde 1–2 minutos e abra https://hskbr.github.io/monkey-mat/

Não é preciso configurar mais nada: o repositório é público e o site é
100% estático (só HTML/JS, sem servidor e sem banco de dados).

## Estrutura

```
docs/                  # site publicado no GitHub Pages (index.html autocontido)
project/               # projeto Vite + TypeScript (código-fonte do jogo)
  src/scenes/MainScene.ts
  dist/                # build do Vite, já com base '/monkey-mat/'
```

## Desenvolvimento (projeto Vite)

```bash
cd project
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/ com base '/monkey-mat/' para o GitHub Pages
```

O `vite.config.ts` já está com `base: '/monkey-mat/'`, que é o caminho
que o GitHub Pages usa para um site de projeto
(`https://hskbr.github.io/monkey-mat/`). Sem esse `base`, os arquivos
em `/assets/...` dariam 404 no Pages.
