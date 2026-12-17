# Segredos

Onde cada segredo fica, quem usa e como trocar. Nenhum valor entra no repositório, em issue,
em PR, no Jira ou no Slack: quem gera e cola é o Pedro, direto no painel de cada serviço.

## Lista

| Segredo | Onde fica | Quem usa | Como trocar |
| --- | --- | --- | --- |
| `JIRA_EMAIL`, `JIRA_API_TOKEN` | GitHub (secrets) | *Jira* e *Auto-merge*, que movem o card | id.atlassian.com → Security → API tokens → novo token. Troque o secret e revogue o antigo. |

Os outros workflows usam só o `GITHUB_TOKEN` que o GitHub cria em cada execução, com as
permissões escritas no próprio job. Quem faz commit (*Selic* e *Imagens dos testes visuais*)
não deixa o token gravado no `.git` (`persist-credentials: false`): ele entra só no comando
`git push`.

O deploy no Google Cloud Run também não guarda chave: o GitHub prova quem é para o Google
(Workload Identity Federation), e o `cloud-run.yml` só tem os nomes da conta, que não são
segredo.

## Vazou um segredo

1. **Troque primeiro**, pelo passo da tabela. Apagar o commit ou a mensagem não resolve: o
   repositório é público e alguém já pode ter copiado.
2. **Revogue o antigo** no painel do serviço.
3. **Procure uso estranho** desde a hora do vazamento: Jira (histórico dos cards) e GitHub
   (Settings → Security log e a aba Actions).
4. Anote num card do Jira o que vazou, quando, o que foi trocado e o que os logs mostraram.

O GitHub barra o push de token conhecido (push protection) e avisa dos que já entraram
(secret scanning). Senha comum ele não reconhece: confira o diff antes de cada commit.

## Conferir nos painéis

A cada três meses, ou depois de mexer em algum serviço:

- **Todas as contas** (GitHub, Google Cloud, Atlassian e Slack): verificação em duas etapas ligada.
- **GitHub** → Settings → Advanced Security: secret scanning, push protection, CodeQL na
  configuração padrão, alertas do Dependabot e o aviso privado de vulnerabilidade ligados.
- **Google Cloud** → IAM: a conta `github-deploy` só com Cloud Run Admin, Artifact Registry
  Writer e Service Account User.
- **Atlassian** → API tokens: só os tokens em uso, com validade.
