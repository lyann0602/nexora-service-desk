# Como publicar o Nexora Service Desk no GitHub

## Antes de começar

1. **Extraia este ZIP**. Não envie o ZIP fechado como único arquivo do repositório, pois o GitHub não vai exibir o código individualmente.
2. Confirme que **não existe `.env`** na pasta que será publicada. Há apenas `.env.example`.
3. Crie um repositório no GitHub, por exemplo `nexora-service-desk`, de preferência sem adicionar um README automático, já que o projeto possui um.

## Opção A — Publicação pelo site do GitHub

1. Abra o repositório recém-criado.
2. Selecione **Add file → Upload files**.
3. Envie o conteúdo extraído, preservando a estrutura de pastas (`api/`, `web/`, `docs/`, `scripts/` e `.github/`).
4. Confira se o arquivo `README.md` está na raiz do repositório.
5. Faça o commit dos arquivos. **Arquivos ocultos** como `.gitignore` e `.env.example` devem permanecer presentes.

*Observação:* o envio pelo navegador pode ser menos prático para muitas pastas; nesse caso, use a opção B.

## Opção B — Publicação pelo Git no seu computador (recomendada)

Abra o terminal na pasta **`nexora-service-desk`** e execute:

```bash
git init
git branch -M main
git add .
git status
git commit -m "Adiciona MVP academico Nexora Service Desk"
git remote add origin https://github.com/SEU_USUARIO/nexora-service-desk.git
git push -u origin main
```

Troque `SEU_USUARIO` pelo seu nome de usuário real. Se o Git solicitar autenticação, siga as instruções do GitHub para Git Credential Manager ou autenticação via navegador; senhas de conta não são aceitas como autenticação Git via HTTPS.

Se o Git ainda não tiver `user.name` e `user.email`, configure os dois antes do commit.

## Descrição sugerida para o repositório

`MVP acadêmico de Service Desk para fintech fictícia, baseado em ITIL 4. React, TypeScript, Node.js, PostgreSQL e Docker Compose.`

## Tópicos sugeridos

`itil4`, `service-desk`, `helpdesk`, `react`, `typescript`, `nodejs`, `express`, `postgresql`, `docker`, `governanca-de-ti`, `mvp`, `academic-project`

## Depois de publicar

- Verifique se o README aparece na página inicial.
- Abra a aba **Actions** para conferir se as verificações automatizadas conseguem instalar dependências, executar os testes e compilar o frontend.
- Inclua capturas reais do sistema, se desejar, **sem exibir credenciais ou dados pessoais**.
- Use o link do repositório na seção **Projetos** do LinkedIn e na sua publicação sobre o trabalho.
- Combine com os demais integrantes se o projeto será público e qual licença, se alguma, será adicionada.
