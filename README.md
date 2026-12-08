# Macaco Pulador — Desafio de Matemática 🐒

Jogo de plataforma lateral 16-bit em Phaser 3, sem SVG: o macaco pula em
8 plataformas em alturas diferentes e precisa pegar o número que responde
a continha da rodada — por exemplo, `7 + ? = 11`.

- **Continha por rodada:** adição e subtração, com número faltando (ex.: `7 + ? = 11`)
- **Tempo:** 10 segundos por conta, com barrinha de tempo no rodapé, sem tapar o HUD
- **Números nas plataformas:** 1 certo + 7 distratores; acertar dá 100 pontos + bônus de tempo; errar tira 2 segundos
- **Bônus:** relógio (+4s) e 50/50 (apaga metade das erradas)
- **Vidas:** 3 por partida; ao acabar, tela de fim de jogo — aperte R ou toque para jogar de novo
- **Controles:** setas / WASD + Espaço (pulo duplo) e toque no celular

## Jogar na web (GitHub Pages)

**https://hskbr.github.io/monkey-mat/**

O site publicado é a pasta `docs/` — a build do projeto Vite
(`index.html` + `assets/index-*.js`, com o Phaser empacotado junto),
sem scripts `data:` nem imagens externas.

### Ativar o GitHub Pages (1 minuto, só na primeira vez)

1. No GitHub, abra o repositório **hskbr/monkey-mat** → **Settings** → **Pages**.
2. Em **Build and deployment → Source**, escolha **Deploy from a branch**.
3. Branch: **main**, pasta: **/docs**. Clique em **Save**.
4. Aguarde 1–2 minutos e abra https://hskbr.github.io/monkey-mat/

Não é preciso configurar mais nada: o repositório é público e o site é
100% estático (só HTML/JS, sem servidor e sem banco de dados).

## Estrutura

```
docs/                  # site publicado no GitHub Pages (build do Vite)
  index.html
  assets/index-*.js    # jogo + Phaser empacotados
project/               # projeto Vite + TypeScript (código-fonte do jogo)
  src/main.ts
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

Para publicar uma atualização: rode `npm run build` e copie `dist/`
para `docs/` (mesmos arquivos), mantendo `docs/.nojekyll`.
