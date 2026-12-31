# Hub de fechamentos do WhatsApp — colar-e-lançar (rota principal)

Estado em 2026-12-31: **painel "Colar fechamento" construído no app**
(menu Operação, só administrador). O Junior cola uma ou várias mensagens do
grupo, o parser reconhece a família do fechamento, confere somas e monta uma
prévia editável com alertas; ele confirma e os lançamentos entram em
`lancamentos` no mesmo formato do lançamento manual, com desfazer do lote
(exclusão lógica). Nenhuma migration nova foi aplicada: dedupe é por chave
(painel/data/turno/classe) contra os lançamentos existentes e hash do texto
guardado em `extra.hash`.

Famílias reconhecidas (regras derivadas de exemplos reais fornecidos pelo
dono em 2026-12-31; exemplos e dados reais NÃO ficam neste repositório
público, testes usam fixtures sintéticas em
`tests/test_colar_fechamento.js`):

- Embalagem de linguiça (+ revisão por turno) → Embalagem/Cozidas, Revisão
- Pasteurização + túnel de congelamento → Pasteurização/PAS, Congelamento
- Cozimento → Elaboração/Cozidas (volumes em `extra.campos`)
- Granel/PAS embutimento e embalagem → Embutimento e Embalagem por classe
- Embutimento de linguiças/área crua → Embutimento/Cozidas, Cutter, Moedor
- Granel e embalagem de salsicha → Embutimento/Granel, Embalagem/Granel

Anomalias com impacto viram paradas estruturadas nos painéis de parada
(Embalagem/Pasteurização) e observação nos demais; campos secundários
(reprocesso, varredura, sobrepeso, quebra, sobras, batidas, por tipo) vão em
`extra.campos`. Divergência de soma, meta ausente, % implausível, data futura
e duplicidade viram alerta visível na prévia — nunca correção silenciosa.

Limites honestos: fechamento fora dessas famílias continua manual; meta que
não vem no texto entra vazia (aderência não calcula); túnel entra em caixas
(cxs) no realizado, como postado; o parser Python em `hub/` continua sendo o
esqueleto sintético da caixa de entrada futura e diverge do parser JS do app
(que é a fonte da verdade do colar-e-lançar).

A captura automática puxando do grupo segue como evolução futura pendente de
decisão (ver Rotas de captura abaixo); a caixa de entrada proposta continua
não aplicada.

## Problema e restrições

Os supervisores postam os fechamentos diários num grupo de WhatsApp e o
Junior extrai os resultados dessas postagens para lançar manualmente nos
Painéis PCP, perdendo tempo preenchendo lançamentos que já foram postados.
Ele quer algo **puxando do grupo** de forma automática.

Restrições confirmadas em 2026-12-31:

- Os supervisores **não** vão lançar direto no app.
- O Junior **não terá outro número** para um robô dedicado no grupo.
- A ponte de notificações pelo A56 foi **descartada por ele** ("não vai dar
  certo") e não é o caminho principal; fica registrada abaixo só como opção
  descartada por enquanto.
- A API oficial do WhatsApp não lê grupo existente criado no aplicativo.

Com isso, a única captura automática restante é um **hub como aparelho
vinculado ao número do próprio Junior, rodando no PC da casa dele**. Essa
rota quebra os termos do WhatsApp e carrega risco de banimento do número
dele. **O Junior ainda não aceitou esse risco explicitamente.** Nada será
construído nem conectado ao WhatsApp dele antes dessa decisão.

## Arquitetura (captura-agnóstica)

```text
Grupo de WhatsApp (supervisores postam como hoje)
        │  captura (rota pendente de decisão)
        ▼
Adaptador de captura
  entrega {grupo, autor, texto, hora} e nada além disso
        │  HTTPS, idempotência por hash
        ▼
Endpoint de ingestão autenticado (a decidir, ver Segurança)
        ▼
Caixa de entrada no Supabase (fechamentos_entrada, staging)
  texto original preservado, autor, grupo, hora, hash único, status
        ▼
Parser (hub/parser_fechamento.py, formato real ainda desconhecido)
        ▼
Validação (campos obrigatórios, faixas, duplicidade, data/painel)
        ├─ válido ──► lançamento em `lancamentos` (status: lançado)
        └─ inválido/incompleto ──► espera conferência (status: rejeitado)
```

A fronteira é o adaptador de captura: qualquer rota que entregue
`{grupo, autor, texto, hora}` alimenta a mesma caixa, o mesmo parser e a
mesma validação. Trocar a captura não muda o resto.

Princípios:

1. **Nada entra direto em `lancamentos`.** Tudo passa pela caixa de entrada
   com o texto original guardado; lançamento é consequência de validação.
2. **Idempotência por hash** de grupo + autor + hora da mensagem + texto
   normalizado. Reenvio, retry ou captura repetida não duplicam lançamento.
3. **Falha visível, nunca silenciosa.** Mensagem cortada, campo faltando ou
   número fora de faixa fica em espera com o motivo, para o Junior completar
   só aquele item em vez de preencher todos.
4. **Mínimo de dado.** Só o grupo dos fechamentos é capturado; qualquer
   outra conversa é descartada na captura, sem sair do ponto de coleta.

## Rotas de captura

| Rota | Estado | Observação |
|---|---|---|
| Hub como aparelho vinculado ao número do Junior, no PC de casa | **Pendente de decisão** | Única automática restante sem outro número. Risco de banimento ainda sem aceitação explícita. Salvaguardas abaixo |
| Ponte de notificações no A56 | Descartada pelo Junior por enquanto | Leria só notificações daquele grupo, sem risco de banimento, mas limitado ao que aparece em notificação. Não construir sem ele rever a decisão |
| Número dedicado no grupo | Inviável | Junior não terá outro número |
| API oficial do WhatsApp | Não lê o grupo | Groups API só cria grupos próprios, com conta comercial oficial; não entra em grupo existente do aplicativo |
| Encaminhar/colar mensagens para a Nina ou importar exportação do grupo | Disponível como ponte manual | Não é automático, mas alimenta a mesma caixa de entrada e serve para validar parser e formato enquanto a rota automática não é decidida |

### Rota pendente: hub como aparelho vinculado (PC de casa)

Como funcionaria, **se** o Junior aceitar o risco explicitamente:

- Um programa no PC da casa dele conecta como aparelho vinculado ao
  WhatsApp dele (QR code escaneado por ele, como o WhatsApp Web), usando
  biblioteca não oficial, e escuta as mensagens do grupo.
- A sessão dessa conexão equivale a uma chave da conta: quem tem a sessão
  lê conversas e pode enviar como ele. Por isso as salvaguardas são
  inegociáveis, não opcionais.

Salvaguardas obrigatórias:

1. **Somente leitura, nunca enviar.** O hub não manda mensagem, não reage,
   não marca como lida por iniciativa própria, não entra nem sai de grupo.
   Qualquer função de envio fica fora do código, não só desligada.
2. **Filtrar só o grupo.** Só mensagens do grupo configurado são gravadas
   ou enviadas à caixa de entrada; todo o resto é descartado em memória,
   sem log com conteúdo.
3. **Sessão só no PC dele.** As chaves da sessão ficam no PC de casa, nunca
   em servidor de terceiro, nunca no repositório, nunca com a Nina. Se o PC
   desligar, o hub para — e isso é aceitável, não um defeito a contornar
   hospedando a sessão fora.
4. **Caixa de entrada validada.** Captura não lança direto: passa por
   staging, parser, validação e dedupe, com texto original preservado.
5. **Desligar é simples e imediato.** Remover o aparelho vinculado no
   WhatsApp do celular encerra o hub na hora; o programa também tem um
   comando de parar e apagar a sessão local.
6. **Sem comportamento de robô.** Nada de respostas automáticas, presença
   online forçada ou leitura em massa de histórico além do necessário para
   não perder fechamento do dia.

Riscos que continuam existindo mesmo com as salvaguardas:

- **Banimento do número do Junior**, temporário ou permanente, sem aviso e
  sem garantia de recuperação. É o número pessoal/de trabalho dele, com
  todas as conversas — não um número descartável.
- Quebra a cada mudança do WhatsApp Web, exigindo atualização da biblioteca
  e, às vezes, escanear o QR de novo.
- Dado de produção da empresa passando por canal não oficial, o que pode
  virar problema de compliance com a gestão.

Sem aceitação explícita desses riscos pelo Junior, esta rota não sai do
papel.

## Caixa de entrada e estados

Tabela proposta: `public.fechamentos_entrada` (migration proposta, não
aplicada, em
[`../supabase/propostas/20261231_caixa_entrada_fechamentos_NAO_APLICADA.sql`](../supabase/propostas/20261231_caixa_entrada_fechamentos_NAO_APLICADA.sql)).

Campos principais: `user_id` (dono), `grupo`, `autor`, `texto_original`,
`mensagem_em` (hora da mensagem), `recebido_em` (hora da ingestão), `hash`
(único por dono), `status`, `payload` (jsonb interpretado), `erro`,
`lancamento_id` (quando virar lançamento).

Estados (`status`):

| Estado | Significado |
|---|---|
| `pendente` | Chegou na caixa, ainda não interpretado |
| `interpretado` | Parser extraiu os campos; aguardando validação/confirmação |
| `lancado` | Virou linha em `lancamentos` (`lancamento_id` preenchido) |
| `rejeitado` | Incompleto ou inválido; `erro` diz o motivo; espera conferência |
| `duplicado` | Hash já existia; registrado sem gerar segundo lançamento |

RLS seguindo o padrão confirmado do banco: `SELECT` via `fn_pode_ler(user_id)`
(dono ou consulta ativa vinculada), `INSERT/UPDATE/DELETE` só do dono
(`auth.uid() = user_id`), nenhum privilégio para `anon`, `authenticated` só
com DML. A ingestão **não** escreve como `anon`: ela entra autenticada (ver
Segurança), então a política de escrita do dono continua valendo.

## Parser

Esqueleto em [`../hub/parser_fechamento.py`](../hub/parser_fechamento.py),
com testes em [`../tests/test_parser_fechamento.py`](../tests/test_parser_fechamento.py).

**Aviso:** ainda não temos um exemplo real do formato de postagem dos
supervisores. O parser atual só conhece um formato sintético de
`Chave: valor` criado para exercitar a interface, números pt-BR e rejeição
de incompleto. Ele **não** parseia o formato real; as regras reais entram
quando o Junior mandar um exemplo (pode ser com números trocados).

O que o esqueleto já garante, independente do formato e da captura:

- Números pt-BR: milhar com ponto e decimal com vírgula (`1.234,56`),
  inteiro com milhar (`12.500`), decimal simples (`98,5`).
- Rejeição de mensagem incompleta: campo obrigatório faltando, número
  ilegível ou marcador de corte (`…` / `...` no fim) viram erro explícito,
  nunca chute.
- Hash de dedupe estável sobre grupo + autor + hora + texto normalizado.

## Segurança da ingestão

Decisão pendente, com recomendação. O que está proibido desde já:

- **`service_role` nunca** no hub, no repositório ou em conversa. Qualquer
  segredo embutido em programa distribuído é público.
- Nenhuma escrita anônima na caixa de entrada.

Opções de autenticação da captura:

| Opção | Como funciona | Avaliação |
|---|---|---|
| A. Sessão do usuário no hub | Login do Junior no programa de captura; insert via REST com RLS do dono | Simples, mas o ponto de captura passa a guardar uma sessão com escrita em todos os dados do dono, não só na caixa de entrada |
| B. Endpoint próprio com segredo do hub (recomendada) | Edge Function no Supabase recebe a captura, valida um segredo gerado só para aquele hub (no servidor, só o hash), aplica rate limit e insere na caixa como o dono | Segredo revogável sem trocar senha, escopo mínimo (só inserir na caixa), nenhum acesso de leitura aos dados. Exige construir e versionar a função |
| C. RPC `security definer` validando segredo | Função no banco recebe texto + segredo e insere | Evitar: concentra lógica e segredo no banco e amplia a superfície de funções executáveis, justamente o que o endurecimento de 2026-12-31 reduziu |

Recomendação: **opção B**, com estas travas:

- Segredo por ponto de captura, revogável a qualquer momento.
- Servidor guarda só o hash do segredo, nunca o valor.
- Rate limit e tamanho máximo de texto por captura.
- Endpoint só insere em `fechamentos_entrada` com `status = 'pendente'`;
  não lê, não altera e não lança nada.
- Idempotência no banco pelo hash único: reenvio retorna "já existe" sem
  duplicar.

## Privacidade

- Só o grupo de trabalho dos fechamentos é capturado; conversa pessoal e
  outros grupos ficam fora, descartados na captura.
- Supervisores devem saber que os fechamentos postados alimentam o painel
  automaticamente.
- Texto original fica na caixa de entrada sob o mesmo RLS dos demais dados
  (dono lê, consulta vinculada lê, ninguém mais).
- Este repositório é público: nenhum exemplo real de postagem, nome de
  grupo com dado interno ou número real de produção entra em código, teste
  ou doc. Exemplos são sintéticos e rotulados.

## Plano de teste (uma semana, após a decisão da captura)

1. **Antes:** Junior informa o nome exato do grupo e manda um exemplo real
   de postagem (números podem ser trocados). Parser ganha as regras reais
   com testes sobre esse formato. A caixa pode ser validada já com a ponte
   manual (encaminhar/colar ou importar exportação), sem esperar a captura
   automática.
2. **Semana sombra:** a captura alimenta a caixa e o parser interpreta, mas
   **nada lança sozinho**. Todo dia, comparar caixa x grupo: quantos
   fechamentos postados, quantos capturados íntegros, quantos cortados,
   quantos duplicados, quantos faltando e por quê.
3. **Critério para automatizar:** captura íntegra consistente na semana e
   nenhum lançamento errado em modo sombra. Abaixo disso, mantém conferência
   humana em todos ou revisa a rota.
4. **Automação gradual:** primeiro lança sozinho só o que passar em todas as
   validações; rejeitado continua esperando o Junior. Resumo diário do que
   entrou, do que foi lançado e do que ficou em espera.

## Pendências exatas

1. **Decisão da captura automática**, incluindo aceitação explícita do risco
   de banimento se for o hub como aparelho vinculado no PC de casa. Sem
   isso, nada é construído nem conectado ao WhatsApp do Junior.
2. Nome exato do grupo de WhatsApp dos supervisores.
3. Um exemplo real do formato de postagem de fechamento (números podem ser
   fictícios) para escrever as regras do parser.
4. Aprovação para aplicar a migration da caixa de entrada no Supabase.
5. Decisão da autenticação da ingestão (recomendada: opção B, Edge Function
   com segredo do hub).
6. Avisar os supervisores de que os fechamentos do grupo alimentarão o
   painel automaticamente.
