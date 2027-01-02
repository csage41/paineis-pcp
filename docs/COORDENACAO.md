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

## Registro 01/01 — ondas de interface publicadas de cópia antiga (causa raiz e trava)

Na rodada de interface de 01/01/2027, as ondas 2 (`b2e9f3e`, navegação por
uso), 3 (`8db50c5`, antecipação segura) e 4 (`1f68011`, sem despejo) foram
preparadas em paralelo a partir da mesma base da onda 1 (`200e44b`) e
publicadas em sequência como arquivo inteiro: cada onda seguinte revertia
silenciosamente a anterior. O head `1f68011` continha só as ondas 1 e 4, e o
smoke estava vermelho esperando o nome novo da onda 2 ("Auditoria do Dia").

Causa raiz: ondas da mesma rodada tratadas como pacotes independentes sobre a
mesma base, sem reaplicar o diff de cada uma sobre o head publicado anterior.

Trava combinada entre os dois Muses:

1. **Onda só publica sobre o head publicado imediatamente anterior** (da mesma
   rodada ou não): sincronizar, reaplicar o diff cirúrgico da onda sobre esse
   head, resolver conflitos, nunca subir o arquivo inteiro preparado sobre
   base antiga.
2. **Manifesto do smoke exige marcadores de cada onda** (`tests/features.json`,
   campo `marcadores`: "Seus mais usados", "Auditoria do Dia", "Estrutura do
   último", "formulário preservado"): cópia antiga que apague uma onda quebra
   o smoke antes de publicar. Toda onda nova registra seu marcador.
3. Restauração das ondas 2 e 3 publicada sobre `1f68011` preservando 1 e 4,
   com secundários da auditoria (drawer mobile sem esconder secundários,
   `content-visibility` em todo card, topbar mobile) e reauditoria completa
   do diff `169663e` até o head novo pelo outro Muse.

## Registro 01/01 — ordem extra de interface, ondas 5–9 (sobre o head 40d4513)

Rodada pesada de interface autorizada pelo Junior, publicada em ondas
pequenas, cada uma sobre o head publicado anterior, com as ondas 1–4
preservadas e marcadores novos no manifesto (`tests/features.json`):

5. **Próximo passo por tela** — faixa contextual no topo do conteúdo
   (`proximoPassoHtml`/`proximoPassoDados`): ação primária óbvia e passo
   seguinte do fluxo PCP; só navegação de leitura, consulta nunca ganha
   escrita nem destino admin; base de Planejamento vazia aponta a
   Importação Master (admin) ou o manual (consulta).
6. **Vazios que ensinam + paleta** — `estadoVazio` único (admin × consulta),
   vazios fracos migrados (Radar, Ocorrências, Diagnóstico, Check p/ consulta,
   SKUs sem primary duplicado); paleta sem acento/multi-termo/grupo/sinônimo
   com ranking e realce, recentes, grupos, ARIA de lista, rodapé de atalhos,
   Ctrl+K alterna, nomes atuais e Colar fechamento incluído (admin).
7. **Tokens + densidade** — raio/tipo/espaço na escala (`--r-m`, `--r-xs`,
   `--fs-*`, ritmo de 12px), selecionado no token de ação (visível no dark,
   vermelho só alarme, FAB incluído), densidade confortável/compacta do
   operador (`pcp_densidade`, sem baixar alvo de toque).
8. **Performance** — preconnect ao Supabase, `content-visibility` com altura
   intrínseca por componente, delegação única de clique do shell
   (`ligarDelegacaoShell`, sem listener acumulado), `rowsPeriodo` memoizado
   só durante o render, skeleton/`aria-busy`, topbar sem blur no mobile.
9. **QA** — `tests/test_interface.js` (funções puras extraídas do index +
   travas das ondas 1–4), gate de CI rodando as cinco suítes, cache do PWA
   renovado e `APP_VERSAO` nova. Sem screenshot renderizado neste ambiente
   (sem Chromium/Playwright): comportamento provado por teste e conferência
   no ar; aparência conferir no celular/Citrix.

Freios intactos: sem gastar, sem apagar dado/histórico, sem mudar metas,
fórmulas validadas, permissões ou segurança, Desvio de Formulação sem
reestruturação, consulta sem escrita, nenhum dado de operação no código.

## Registro 01/01 noite — tema AMOLED preto + vermelho (ordem extra do Junior)

Sobre o head `1d6e186` (ondas 5–9 intactas, marcadores no manifesto):
tema escuro vira preto AMOLED puro (`--bg`/`--side` `#000000`, superfícies
`#0a0a0a`/`#111111`/`#1a1a1a`, bordas `#222`/`#333`), vermelho como acento
e ação (`--action #d90429`, texto do acento `#ff6b7a`), texto claro
(`#f5f5f5`/`#c9c9c9`/`#a8a8a8`). **Alarme (`--bad`) é laranja `#ff8a3d`
com símbolo**, distinto do acento — não voltar o alarme para vermelho sem
revisar essa distinção. Semáforos verde/amarelo/laranja e categorias de
parada legíveis no preto (contraste calculado em
`tests/test_tema_amoled.js`, 48 verificações, no gate). Tema claro e
impressão/relatório preservados (`color-scheme` por tema, print força
claro). `APP_VERSAO` `amoled-vermelho`, cache do PWA e `theme_color` do
manifest em preto. Padrão inspirado no post que o Junior mandou, recriado
com código próprio — nada copiado nem pago. Noite da Nina (20:00):
sincronizar deste head antes de editar; não desfazer o tema nem as ondas.


## Registro 01/01 noite — empresa da Nina 20:00 (sobre 7ddf838)

Dez melhorias funcionais fora de layout/CSS (design segue do outro Muse),
em três lotes publicados + fechamento, cada um sobre o head anterior, seis
suítes verdes antes de cada publicação e suíte nova
`tests/test_noite_20270101.js` (funções puras extraídas, fixtures sintéticas):

- **Lote A** (`8eed32e`): backup completo v2 (bases + fechamentos + contagens
  + checksum), restore validado antes de qualquer DELETE e com backup do
  estado atual baixado antes da troca na nuvem, import CSV com dedupe
  (arquivo + existentes), negativos recusados e `client_uuid` estável na
  prévia, datas/meses de calendário impossíveis recusados, NaN do Master e
  validade anterior à produção recusados.
- **Lote B** (`ca578c6`): fila offline captura queda/timeout de verdade
  (`err.offline`, antes o regex nunca casava), item com erro permanente
  isolado sem travar a fila (tentativas/último erro, descarte com
  confirmação), dono da fila conferido, remoção por `client_uuid`; desfazer
  lote do Colar persistente neste aparelho por 7 dias (só ids); purge de
  logout completo das chaves de dado (tema/densidade ficam: preferência do
  aparelho).
- **Lote C** (`c9ea919`): cobertura de meta em kg + aderência pareada ao lado
  da atual, fila de qualidade com "realizado sem meta" agrupado, valor
  negativo/data futura e aceite local de 30 dias (só admin, consulta vê
  tudo, volta se o valor mudar), registro de envio local nos textos prontos
  (tipo/horário/hash, não prova entrega), checklist pré-fecho e divergência
  congelado × atual no fechamento mensal.
- **Fechamento**: pendência por classe como leitura no painel (cadastradas ×
  lançadas hoje, sem obrigação presumida), Importação Master parcial honesta
  (lote a lote rotulado; parcial não vira "falhou tudo" nem sucesso),
  `APP_VERSAO` noite-20h e cache do PWA renovado.

Pendente conhecido: o passo da suíte da noite no `gate.yml` não subiu pelo
acesso da Nina (403 ao escrever workflow) — o smoke já exige a suíte; quem
tem permissão de workflow adiciona a linha `node tests/test_noite_20270101.js`
ao gate. Nada de banco/RLS/permissão mexido; nenhum dado real no repo.
Rollback: `git revert` do SHA do lote.

## Registro 02/01 manhã — Escritório PCP: Confiabilidade (sobre e93058e)

Celson autorizou processar o head `e93058e`; as 10 aprovadas pelo CEO em
ESCRITORIO-PCP.md (seção 2027-01-02) foram implementadas sobre esse head,
sem desfazer a noite da Nina, o tema AMOLED nem as ondas 1–9:

1. Gate de CI completo: `test_noite_20270101.js` e a suíte nova
   `test_confiabilidade_20270102.js` entram no `gate.yml`; marcadores no
   manifesto (`tests/features.json`).
2. Fila offline legada sem `dono_id`: não sincroniza sozinha
   (`esc2FilaSincronizaveis`); só após revisão de sessão explícita do
   admin ("Revisar e adotar legados", carimba dono + origem). Item de
   outra conta segue fora.
3. Nova tela **Confiabilidade PCP** (Inteligência, Ctrl+K, manual):
   coerência de sessão só leitura, delta "o que mudou desde ontem",
   buracos de diarização 7d + SKU com saldo S&OP sem dia, foto de
   estoque defasada por SKU (>3d), rendimento por SKU com guarda de
   amostra (≥5 dias pareados, senão "amostra insuficiente"), idade do
   último backup (registro local `pcp_backup_registro`, gerado/verificado,
   aviso >7d, purge no logout) e índices/cache com impressão digital
   dos dados e invalidação provada por teste.
4. Importação Master: linhas rejeitadas preservam as células originais
   e exportam CSV de correção com aba/linha/motivo (botão na prévia e
   na Confiabilidade), fórmula neutralizada.
5. `APP_VERSAO` 2027-01-02 confiabilidade + amoled-vermelho, cache do
   PWA renovado. Consulta sem nenhum controle de escrita na tela nova
   (botões gated por `podeEscrever()`).

Testes locais verdes: smoke, Colar 36, Central do Dia 56, interface 177,
tema 48, noite 58, parser 12 e Confiabilidade 37 (novo). Sem screenshot
renderizado neste ambiente (sem Chromium): conferir visual no
celular/Citrix. Freios intactos: sem gastar, sem apagar dado/histórico,
sem mudar metas/fórmulas validadas/permissões/segurança, Desvio de
Formulação sem reestruturação, nenhum dado de operação no código.
Noite da Nina (20:00): sincronizar deste head; não desfazer
Confiabilidade, tema nem ondas.
