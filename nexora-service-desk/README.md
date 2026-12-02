# Nexora Service Desk

**MVP acadêmico de Central de Serviços para uma fintech fictícia — ITIL 4, desenvolvimento Full Stack e Docker.**

> Projeto desenvolvido em equipe na disciplina de **Governança de TI**, da **Universidade de Uberaba (UNIUBE)**. O objetivo é relacionar práticas do ITIL 4 com uma demonstração de abertura, classificação e acompanhamento de chamados. Não há integração com sistemas financeiros reais.

## Sobre o projeto

A Nexora é uma fintech fictícia que precisa centralizar as solicitações de suporte e tratar incidentes que podem afetar serviços digitais, como o Pix. O grupo modelou a operação de **Service Desk** nas seis fases propostas na disciplina e criou um **MVP funcional** para ilustrar parte do fluxo.

O sistema demonstra o conceito de **SPOC (Single Point of Contact)**: um ponto central para registrar, classificar e acompanhar as demandas de suporte.

## Funcionalidades disponíveis no MVP

- Login de demonstração com cinco perfis: solicitante, suporte N1, suporte N2, gerência e segurança.
- Registro e acompanhamento de **incidentes** e **requisições de serviço**.
- Classificação de incidentes pela matriz **Impacto × Urgência**, com prioridades **P1 a P4**.
- Histórico e movimentação dos chamados, conforme o perfil de acesso.
- Catálogo acadêmico com **sete tipos de requisição**.
- Indicadores ilustrativos de atendimento, incluindo **SLA, FCR, MTTR e CSAT**.
- Exemplos acadêmicos de **problemas, base de erros conhecidos (KEDB), mudanças/RFC e melhoria contínua (CIR)**.

**Importante:** os fluxos completos de governança descritos no trabalho acadêmico não são todos operacionalizados pelo MVP. Os dados iniciais são fictícios e os indicadores não representam uma instituição real.

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend/API | Node.js, Express |
| Banco de dados | PostgreSQL |
| Proxy e servidor web | Nginx |
| Contêineres | Docker, Docker Compose |
| Ambiente utilizado no desenvolvimento | Ubuntu Server, VMware |
| Acesso remoto durante testes | Cloudflare Tunnel (não necessário para executar localmente) |

## Arquitetura

```mermaid
flowchart LR
    U[Usuário no navegador] -->|http://localhost:8080| W[Web: React + Nginx]
    W -->|/api| A[API: Node.js + Express]
    A -->|Rede interna do Docker| D[(PostgreSQL)]
```

A interface web é publicada **somente em `127.0.0.1`** por padrão. A API e o banco de dados não expõem portas para o computador hospedeiro.

## Como executar localmente

### Pré-requisitos

- **Docker Desktop** (Windows ou macOS) ou Docker Engine + plugin Compose (Linux).
- Docker em funcionamento e conexão à internet durante o primeiro build, para baixar dependências e imagens.
- Porta **8080** disponível (ou configure outra em `.env`).

**Não é necessário instalar Node.js, PostgreSQL ou Linux no computador que vai executar o Docker.**

### Windows — modo simples

1. Baixe ou clone este repositório e abra a pasta `nexora-service-desk`.
2. Abra o **Docker Desktop** e aguarde iniciar.
3. Execute `INICIAR_NEXORA_WINDOWS.bat` com duplo clique.
4. Abra **http://localhost:8080**.

O primeiro início gera o arquivo **`.env` local**, com senhas aleatórias, e prepara os três serviços Docker. O `.env` fica no seu computador e está excluído do Git.

### Windows — pelo PowerShell

Abra o PowerShell na pasta do projeto:

```powershell
# Gerar credenciais locais apenas na primeira execução
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup.ps1

# Construir e iniciar a aplicação
docker compose up -d --build

# Confirmar os três serviços
docker compose ps
```

### Ubuntu / Linux

```bash
bash INICIAR_NEXORA_LINUX.sh
```

Ou, manualmente:

```bash
bash scripts/setup.sh
docker compose up -d --build
docker compose ps
```

### Acessar o sistema

- Aplicação: **http://localhost:8080**
- Saúde da API: **http://localhost:8080/api/health**

| Perfil acadêmico | E-mail |
|---|---|
| Solicitante | `solicitante@nexora.local` |
| Suporte N1 | `n1@nexora.local` |
| Suporte N2 | `n2@nexora.local` |
| Gerência | `gerente@nexora.local` |
| Segurança | `seguranca@nexora.local` |

A senha inicial é **gerada individualmente para cada instalação** e está na variável `DEMO_PASSWORD` do arquivo `.env`, que **não deve ser publicado**. No PowerShell, para consultá-la localmente:

```powershell
Get-Content .env | Select-String '^DEMO_PASSWORD='
```

No Linux:

```bash
grep '^DEMO_PASSWORD=' .env
```

**Aviso:** se você alterar `DEMO_PASSWORD` após o banco já ter criado os usuários, as senhas não são redefinidas automaticamente.

## Roteiro rápido de demonstração

1. Acesse o sistema com o perfil **Solicitante**.
2. Abra um **incidente** com o título *Falha no processamento Pix*.
3. Selecione **impacto alto** e **urgência alta**.
4. Confira a classificação **P1 — crítico** e o protocolo gerado.
5. Consulte a listagem e o histórico; para demonstrar a triagem, entre com um perfil N1/N2.

Essa simulação representa uma situação acadêmica; **nenhuma transação Pix real é processada**.

## Comandos úteis

```bash
# Verificar o status dos serviços
docker compose ps

# Ver os logs dos contêineres
docker compose logs --tail=100

# Interromper sem apagar os registros
docker compose down

# Iniciar novamente
docker compose up -d
```

Se a porta 8080 estiver ocupada, crie/edite o `.env` e inclua `NEXORA_PORT=8081`. Reinicie com `docker compose down` seguido de `docker compose up -d`, e abra `http://localhost:8081`.

**Cuidado:** `docker compose down -v` apaga o volume do banco de dados, inclusive chamados registrados.

## Estrutura do repositório

```text
nexora-service-desk/
├── .github/workflows/         # Verificações automatizadas de código
├── api/                       # API, regras de negócio, SQL e testes
├── web/                       # Interface React, TypeScript e Nginx
├── docs/                      # Arquitetura, limitações e rastreabilidade
├── scripts/                   # Criação local de credenciais e testes
├── compose.yaml               # Docker Compose: web, api, db
├── .env.example               # Referência sem segredos reais
├── INICIAR_NEXORA_WINDOWS.bat # Inicialização simplificada Windows
├── INICIAR_NEXORA_LINUX.sh    # Inicialização simplificada Linux
└── README.md
```

## Testes

Testes unitários de regras de priorização, SLA e visibilidade de chamados:

```bash
node --test api/test/*.test.js
```

O projeto inclui também um teste de integração simples em `scripts/smoke-test.mjs`, que pressupõe a aplicação em execução e o arquivo `.env` local configurado.

## Documentação complementar

- [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) — componentes e fluxos técnicos.
- [`docs/MATRIZ_RASTREABILIDADE.md`](docs/MATRIZ_RASTREABILIDADE.md) — relação entre requisitos do trabalho e implementação.
- [`docs/LIMITACOES.md`](docs/LIMITACOES.md) — diferenças entre o MVP e um ambiente produtivo.
- [`SECURITY.md`](SECURITY.md) — orientações de segurança para o repositório.
- [`GUIA_PUBLICACAO_GITHUB.md`](GUIA_PUBLICACAO_GITHUB.md) — como publicar o código.

## Contexto acadêmico e créditos

Projeto realizado por uma equipe de estudantes da **Universidade de Uberaba (UNIUBE)**, na disciplina de **Governança de TI**, sob orientação do **Prof. Dr. Maxwell Gomes da Silva**.

A proposta documental segue o **ITIL 4** e foi complementada por um protótipo Full Stack desenvolvido para fins de estudo e demonstração. Este repositório **não é um produto oficial da UNIUBE, da Axelos ou da PeopleCert**.

## Limitações e segurança

O Nexora é **exclusivamente didático**, não possui homologação para operação financeira, não deve receber dados reais de clientes e **não está preparado para exposição pública**. A autenticação do MVP não substitui controles completos de produção, como MFA, SSO, gestão de segredos, proteção CSRF dedicada e auditoria integral.

Não publique arquivos `.env`, tokens, credenciais, backups de banco de dados ou documentos com dados pessoais de colegas. O projeto usa apenas dados iniciais simulados.

**Licenciamento:** este pacote não atribui uma licença de código aberto. Caso decidam disponibilizar permissões de reutilização, o grupo deve escolher e adicionar uma licença em conjunto.
