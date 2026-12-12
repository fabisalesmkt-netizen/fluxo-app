# Fluxo Criativo: versão 1 do web app

## O que esta versão faz

- Abre como app no celular, com ícone próprio, e funciona mesmo sem internet depois do primeiro acesso.
- Tem as abas Hoje, Diário, Ler (livros e blog), Pintar, Mover, Ouvir e Juntas, mais Planos e Loja.
- O diário fica guardado só no aparelho de cada pessoa.

## O que ainda não faz

- Não tem login nem conta de usuária.
- Não salva nada na nuvem: se a pessoa trocar de celular, perde o diário.
- Não cobra: o botão dos planos só mostra uma mensagem.
- Os textos, livros, vídeos e preços são de exemplo.

Esses são os próximos passos: login e banco de dados (Supabase) e depois o pagamento.

## Como colocar no ar de graça (GitHub Pages)

1. Crie uma conta grátis em github.com.
2. Clique no **+** no canto de cima e escolha **New repository**.
3. Dê o nome **fluxo-app**, deixe marcado **Public** e clique em **Create repository**.
4. Na página que abrir, clique em **uploading an existing file**.
5. Arraste para o GitHub todos os arquivos da pasta Meu App (os ícones ficam soltos, junto com os outros arquivos).
6. Clique em **Commit changes**.
7. Vá em **Settings**, depois **Pages** (no menu da esquerda).
8. Em **Branch**, escolha **main** e **/(root)** e clique em **Save**.
9. Espere um ou dois minutos e atualize a página. Vai aparecer o endereço do app, parecido com: `https://seu-usuario.github.io/fluxo-app/`

No plano gratuito, o GitHub Pages só funciona com o repositório público. Isso quer dizer que o código fica visível. Por enquanto não tem problema, porque não há senhas nem dados de ninguém no código.

## Como instalar no celular

- **Android (Chrome):** abra o endereço, toque nos três pontinhos e escolha **Instalar app** ou **Adicionar à tela inicial**.
- **iPhone (Safari):** abra o endereço, toque no botão de compartilhar (o quadrado com a seta) e escolha **Adicionar à Tela de Início**.

## Quando mudar alguma coisa

Depois de trocar qualquer arquivo, abra o arquivo **sw.js** e mude a linha `const VERSION = 'fluxo-v1';` para `fluxo-v2`, `fluxo-v3` e assim por diante. Isso faz os celulares baixarem a versão nova.
