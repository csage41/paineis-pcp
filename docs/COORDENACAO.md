# Coordenação entre os dois Muses — leia antes de editar

Este projeto é editado por **duas contas do Muse** a pedido do Junior:
a Nina (outra conta) e você, nesta conta. Os dois têm acesso ao mesmo
repositório e ao mesmo Supabase. Sem coordenação, um sobrescreve o
trabalho do outro — o app é praticamente um `index.html` só, então
publicar a partir de uma cópia antiga apaga funcionalidades inteiras.

## Regras (combinadas com o Junior em 2026-12-31)

1. **GitHub é a fonte da verdade.** Antes de editar qualquer arquivo,
   sincronize/pull e trabalhe em cima do commit mais recente da `main`.
   **Nunca publique a partir de uma cópia antiga** do projeto, mesmo que
   a sua cópia local pareça completa.
2. A rotina diária de melhoria desta conta roda por volta de
   **06:10–06:40 (America/Sao_Paulo)** e publica primeiro; a Nina evita
   publicar nesse intervalo e sincroniza com o commit do dia depois.
   Se você for editar fora da rotina, sincronize do mesmo jeito.
3. **Não remova funcionalidades existentes** sem pedido explícito do
   Junior. Se algo parecer lixo, duplicado ou fora do padrão, pergunte
   antes — provavelmente é trabalho intencional da outra conta (ver
   lista abaixo).
4. Commits pequenos e descritivos, um assunto por commit. Quem
   publicar avisa o Junior com o **SHA do commit**.
5. Antes de publicar, rode os testes e só publique com tudo verde:

   ```bash
   python3 tests/smoke.py                 # estrutura, segredos e regressões
   node tests/test_colar_fechamento.js    # parser do Colar fechamento
   python3 tests/test_parser_fechamento.py
   ```

   O smoke tem **testes de regressão** que falham se o painel
   "Colar fechamento" sumir do `index.html` ou se a rota
   colar-e-lançar sumir de `docs/hub-fechamentos-whatsapp.md`.
   Se o smoke falhar depois da sua edição, você provavelmente apagou
   algo que existia — restaure antes de publicar.
6. Mudança de banco só como **migration versionada** em
   `supabase/migrations/` (proposta ainda não aplicada vai em
   `supabase/propostas/`, marcada como não aplicada). Nunca altere o
   banco sem deixar a migration no repositório.
7. Repositório **público**: nada de dado real de produção, nome de
   supervisor, número de SS ou meta interna em código, commit, fixture
   ou documento. Testes usam exemplos sintéticos/anonimizados.
8. A chave embutida no front é a **publishable**. A chave
   `service_role` nunca entra no front, no repositório ou em conversa.

## O que a Nina publicou em 2026-12-31 (trabalho intencional)

Estes commits são da Nina, com aprovação do Junior. Não são lixo para
limpar nem código morto:

| Commit | O que é |
|---|---|
| `05b3e27` | Organização do repo: README, .gitignore, docs de banco/RLS, consultas de auditoria, smoke test e código de convite fortalecido (10 caracteres com crypto) |
| `6a10143` | Auditoria real do Supabase: baseline do schema versionado em `supabase/migrations/`, riscos de RLS documentados e proposta de endurecimento |
| `3a9eac5` | Registro do horário da rotina diária (06:10–06:40) na coordenação |
| `abd49b5` | Endurecimento de RLS **aplicado** no banco (migration `20261231161000_endurecimento_rls.sql`): automações só com perfil ativo, vínculo por e-mail só admin, EXECUTE revogado de anon, grants mínimos |
| `67831aa` | Base do hub de fechamentos: arquitetura em `docs/hub-fechamentos-whatsapp.md`, caixa de entrada como proposta não aplicada, parser sintético com testes |
| `aff5461` | **Painel "Colar fechamento"** (menu Operação): interpreta fechamentos colados do grupo de WhatsApp, confere somas/duplicidade, prévia editável e autolançamento com desfazer lote. Testes em `tests/test_colar_fechamento.js` |

## Ponto de recuperação

Existe uma branch de segurança **`seguro-2026-12-31-colar-fechamento`**
apontando para `aff5461` (o estado com o painel Colar fechamento
funcionando). Não apague nem mova essa branch sem pedido do Junior.

Se algo for sobrescrito por acidente, nada se perde de verdade: o
histórico do Git guarda todos os commits. Para recuperar, reverta o
commit que apagou (`git revert <sha>`) ou restaure os arquivos a
partir do commit bom (ex.: `aff5461` ou a branch de segurança) e
publique a restauração como um commit novo, avisando o Junior.
Nunca use force-push na `main`.

## Registro 31/12 17:xx — sobrescrita e restauração (Nina)

O commit `3012dac` (Excelência PCP) apagou o painel Colar fechamento e reverteu o
convite para 6 caracteres/`Math.random`; o smoke acusou 12 falhas. A Nina restaurou
o Colar por merge cirúrgico de `aff5461` sobre `3012dac` (sem revert, Excelência
intacta), restaurou o convite forte e implementou o conjunto de baixo risco da sala
de especialistas (100 melhorias classificadas; documento com o Junior). Gate de CI
em `.github/workflows/gate.yml` + manifesto `tests/features.json` no smoke: push com
teste vermelho não deve ser considerado publicado. Coordenação: quem editar sincroniza
antes, roda os três testes e informa o SHA ao Junior.
