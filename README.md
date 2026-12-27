# HARU — V6.8

Higiene feita de matéria.

Aplicativo **Next.js** (App Router, **Lenis** e **GSAP**) com o visual e o
comportamento da V6.2. Tailwind e daisyUI entram só como base de estilo. À
venda: escova de bambu (R$ 42), Par (R$ 75) e Casa (R$ 145). O suporte de
pedra saiu de venda; `/products/suporte` volta para a coleção.

O site não é um export estático: o painel, os pedidos, o frete e o Mercado Pago
precisam de um processo Node. O banco é o **Cloudflare D1**: no Worker de
produção usa o binding `DB` (uma chamada ao D1 por lote/transação); fora dele,
usa a API HTTP do Cloudflare. Em desenvolvimento, o mesmo SQL roda em SQLite
local.

## Requisitos

- Node.js 22.5 ou superior (`node:sqlite`).
- npm.

## Instalar e rodar

```bash
npm install
copy .env.example .env
npm run db:migrate
npm run dev
```

Abra `http://localhost:3000`. Sem as variáveis `CLOUDFLARE_*`, o app usa
`.data/haru.db`; para usar o D1 fora do Worker, preencha as três variáveis no
`.env`. No Worker publicado, o binding `DB` do `wrangler.jsonc` é usado
automaticamente.

## Banco

As migrações ficam em `db/migrations/` e são o schema oficial. O `wrangler.jsonc`
da raiz configura o Worker, o D1, os Cron Triggers e as migrações remotas. O runner local controla o histórico em `schema_migrations`; o D1 remoto
usa a tabela própria do Wrangler (`d1_migrations`), então cada ambiente aplica
as mesmas migrações uma única vez.

As migrações `015_order_tracking.sql` a `018_returns_refunds.sql` adicionam
histórico do pedido, cupons/promoções, fila de e-mails/recuperação de carrinho,
preferências/avaliações e devoluções/reembolsos. O catálogo (nome, preço e
disponibilidade) vive em `app/_data/products.ts`; o banco guarda apenas as
medidas de embalagem por slug em `product_packages`.
Datas de negócio usam texto ISO-8601 UTC de largura fixa; OAuth e limitadores
de taxa usam epoch em milissegundos. Informe as medidas de cada produto antes
de cotar frete real (o painel do Melhor Envio exige embalagem verificada em
produção).

```bash
# SQLite local (.data/haru.db)
npm run db:migrate

# D1 remoto
npm run db:migrate:remote

# Peso (g) e medidas (cm) da embalagem usada na cotação
npm run db:package:set -- escova 120 5 4 25 --remote
```

Variáveis do D1 (usadas fora do Worker ou se o binding não existir; o Worker
de produção prefere o binding `DB`):

| Variável | Para quê |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | Conta Cloudflare. |
| `CLOUDFLARE_D1_DATABASE_ID` | ID do banco `haru`. |
| `CLOUDFLARE_API_TOKEN` | Token com `D1 Read` e `D1 Write`. |
| `DATABASE_FILE` | Opcional: força SQLite local (ex.: `.data/haru.db`). |

## Admin

Produção: `https://admin.harunaturais.com.br`  
Local: `http://admin.localhost:3000` (acessar `localhost:3000/admin` redireciona para lá).

O domínio público redireciona `/admin` e `/admin/*` para o subdomínio
administrativo; no subdomínio, as URLs ficam sem o prefixo (`/`, `/orders`,
`/login`). O `proxy.ts` reescreve essas rotas para `app/admin/` internamente.
Em produção, o alias `www` de `SITE_URL` redireciona 308 para o domínio
canônico.

A senha é `ADMIN_PASSWORD` no `.env`. Sem `ADMIN_PASSWORD` e
`ADMIN_SESSION_SECRET`, o login responde 503.

Requisições mutáveis exigem a mesma origem (ou `ALLOWED_ORIGINS`, lista separada
por vírgula, além do apex/`www` de `SITE_URL` e de `ADMIN_URL`). O limite de
taxa só confia em `cf-connecting-ip` dentro do Worker da Cloudflare (ou com
`TRUST_CF_CONNECTING_IP=1` atrás de uma borda Cloudflare que sobrescreva o
cabeçalho); fora da Cloudflare, defina `TRUST_PROXY=1` apenas se um proxy
confiável sobrescrever `x-real-ip`/`x-forwarded-for`. Em falha do banco, o
limitador aplica uma janela local por isolate em vez de liberar tudo.

As páginas administrativas verificam a sessão individualmente, além do layout.
Rotacionar `ADMIN_PASSWORD` ou `ADMIN_SESSION_SECRET` revoga as sessões admin
existentes. O cookie de analítica é emitido e assinado pelo servidor; eventos
de carrinho/produto são validados contra o catálogo, e contato só é gravado a
partir de cliente autenticado.

O painel mostra:

- resumo com pedidos aprovados no mês, aguardando pagamento, pagos para
  enviar, ticket médio e últimos pedidos
- pedidos com busca, filtros por pagamento/envio/período, paginação, exportação
  CSV e detalhe com dados do cliente, itens, etiqueta/rastreio, nota fiscal,
  devoluções, reembolsos, histórico de e-mails e alertas para cancelar etiqueta
  e NF-e após cancelamento/reembolso
- devoluções e cancelamentos: fila com filtros por status/tipo, aprovação,
  recusa, recebimento, reembolso pelo Mercado Pago e encerramento
- cupons e promoções: percentual, valor fixo ou frete grátis, validade,
  limite de uso, regra de primeiro pedido e limite de frete grátis
- clientes com total de pedidos, total gasto, busca, exportação CSV e histórico
- newsletter com confirmados/pendentes/descadastrados, busca e exportação CSV
- e-mails: log de entregas, processamento manual do agendador, recuperação de
  carrinho, avaliações pós-compra e descadastros
- sessões que abriram o site, cestas com produto e sem compra, e quem viu
  produto sem comprar

## Frete

A cotação usa o **Melhor Envio**. Sem credenciais ou remetente configurados, a
loja usa a estimativa por zona por CEP, e o checkout deixa claro que o valor é
estimado.

Quando o Melhor Envio está configurado:

1. `POST /api/shipping/quote` cota os itens da cesta.
2. O checkout mostra as opções e exige uma escolha.
3. `/api/pay/quote` e `/api/pay/process` recotam o frete no servidor.
4. O valor do Mercado Pago inclui o frete; o pedido guarda serviço e preço.

Rotas administrativas de etiqueta (`/api/shipments/...`) usam o cookie do
admin. O OAuth do Melhor Envio começa em `POST /api/melhor-envio/connect` e
volta em `/api/melhor-envio/callback`.

## Mercado Pago

| Variável | Para quê |
| --- | --- |
| `MP_PUBLIC_KEY` | Chave pública. |
| `MP_ACCESS_TOKEN` | Token do servidor. Nunca no navegador nem no Git. |
| `MP_MODE` | `test` ou `live`. |
| `MP_PUBLIC_BASE` | URL `https` pública usada no `notification_url` do webhook, em teste e em produção. Sem ela o checkout não registra webhook e só o polling atualiza o pedido. |
| `MP_WEBHOOK_SECRET` | Obrigatório em produção: confere o HMAC e a janela de tempo (5 min) do webhook. A URL cadastrada no Mercado Pago é `https://<MP_PUBLIC_BASE>/api/pay/webhook`; sem o segredo, o webhook é recusado em produção. |

Chave que começa com `TEST-` fica em teste mesmo com `MP_MODE=live`. Cobrança
real só acontece com chave de produção e `MP_MODE=live`. Sem chave, a loja e o
admin abrem; o pagamento responde que a credencial falta. O cupom `HARU10`
(10%) só vale em teste e incide sobre os produtos, não sobre o frete.

No painel do Mercado Pago, o webhook é do tipo pagamento e aponta para
`https://<MP_PUBLIC_BASE>/api/pay/webhook`. O mesmo `MP_PUBLIC_BASE` é usado
com credenciais de teste e de produção. O checkout envia uma chave de
idempotência estável por tentativa; repetir a mesma tentativa devolve o mesmo
pagamento e pedido, sem cobrar duas vezes.

O preço cobrado é o do catálogo no servidor (`p1` 4200, `p2` 7500, `p4` 14500
centavos). O valor que o navegador manda é ignorado.

## Cupons e promoções

O admin gerencia cupons em `/coupons` (`/api/admin/coupons` e
`/api/admin/coupons/[id]`) e configura o limite de frete grátis em
`/api/admin/coupons/settings`. O checkout valida o cupom no servidor em
`/api/pay/quote` e `/api/pay/process`; o navegador nunca define o desconto.

- Tipos: percentual, valor fixo e frete grátis.
- Limites: valor mínimo do pedido, quantidade máxima de usos, primeira compra
  e período de validade (ISO UTC).
- Resgates ficam em `coupon_redemptions`, associados ao pedido por
  `order_id`/`order_reference`, e são liberados quando o pedido é cancelado ou
  integralmente reembolsado.
- O frete grátis é calculado sobre o subtotal depois do desconto; a mesma regra
  vale para `/api/shipping/quote` e para a cotação do pagamento.
- Replays idempotentes devolvem o pedido já criado sem revalidar a
  disponibilidade do cupom.

## Conta, pedidos e pós-compra

A conta sem senha fica em `/conta`, com histórico paginado, detalhe em
`/conta/pedidos/[referencia]`, linha do tempo (`order_events`), rastreio e
recompra. O detalhe permite solicitar cancelamento antes do envio e devolução
em até 7 dias após a entrega, com seleção de itens, motivo, detalhes e código
de devolução.

Rotas novas do cliente:

- `GET/POST/PATCH /api/account/orders/[reference]/returns`: devoluções,
  cancelamentos e código de logística reversa.
- `GET/POST /api/preferences`: preferências de e-mail assinadas por HMAC
  (`?e=&t=`, com `optout=1` para descadastro).
- `POST /api/feedback`: avaliação pós-compra assinada (`/avaliar/[reference]`).
- `POST /api/cart/recovery/[token]`: restaura a sacola
  (`/carrinho/recuperar/[token]`) e marca o link como aberto.

A página `/preferencias` controla cuidados, avaliações e lembretes de carrinho;
e-mails transacionais do pedido continuam sendo enviados. A página
`/avaliar/[reference]` aceita nota de 1 a 5 e comentário opcional, e o admin vê
as avaliações em `/emails`.

## Devoluções, cancelamentos e reembolsos

- Cancelamento: pedidos pagos e ainda não enviados. O cliente solicita, o admin
  aprova e reembolsa integralmente pelo Mercado Pago.
- Devolução: pedidos entregues dentro de 7 dias corridos, conforme o CDC
  (art. 49). O cliente escolhe itens e motivo; o admin aprova, orienta a
  postagem, marca o recebimento e reembolsa.
- O valor do reembolso usa o preço dos itens, desconto do cupom rateado e frete
  quando todos os itens são devolvidos, limitado ao total ainda não reembolsado.
- Reembolsos ficam em `order_refunds` com status `pending`, `processing`,
  `succeeded`, `failed` ou `cancelled`, ID de reembolso do Mercado Pago, erro e
  chave de idempotência persistida. Triggers do banco impedem que a soma dos
  reembolsos ativos ultrapasse o total do pedido.
- Depois de cancelar/reembolsar, o admin vê um alerta no pedido para cancelar a
  etiqueta ativa e a NF-e autorizada, quando houver.

## E-mails, cron e recuperação de carrinho

Os e-mails transacionais de pedido (recebido, pagamento aprovado, enviado,
entregue, cancelado, reembolsado, devolução solicitada/aprovada/recebida/
reembolsada/recusada) são enviados na hora e deduplicados por `email_deliveries`.
Falhas transitórias ficam pendentes com tentativa e chave de idempotência do
Resend.

O agendador (`app/_lib/emailJobs.ts`) também:

- envia cuidados 3 dias após a entrega e pedido de avaliação 7 dias após a
  entrega, respeitando descadastros;
- salva carrinhos de clientes autenticados em `cart_recoveries` e envia lembretes
  após 1 hora e 24 horas, sem repetir, expirando após 14 dias e cancelando
  quando o pedido é criado ou o e-mail é descadastrado;
- é executado por `GET/POST /api/cron` (requer `CRON_SECRET` via
  `x-cron-secret`/Bearer; em produção sem segredo, exige sessão admin; em
  desenvolvimento fica aberto) e pelo botão "Processar agora" do admin em
  `/emails` (`POST /api/admin/emails/run`).

O Worker na Cloudflare usa `cloudflare-worker.mjs` como entrypoint: ele
reexporta o handler do OpenNext e adiciona o evento `scheduled` para o Cron
Trigger de 15 em 15 minutos configurado em `wrangler.jsonc`, chamando
`/api/cron` pelo service binding `WORKER_SELF_REFERENCE`. Alternativamente,
configure um cron externo para chamar `https://harunaturais.com.br/api/cron`
com o mesmo segredo.

Variáveis novas (além dos IDs já existentes):

| Variável | Para quê |
| --- | --- |
| `RESEND_TEMPLATE_PEDIDO_ENTREGUE` | Template de pedido entregue. |
| `RESEND_TEMPLATE_PEDIDO_CANCELADO` | Template de pedido cancelado. |
| `RESEND_TEMPLATE_PEDIDO_REEMBOLSADO` | Template de pedido reembolsado. |
| `RESEND_TEMPLATE_DEVOLUCAO_SOLICITADA` | Template de solicitação de devolução recebida. |
| `RESEND_TEMPLATE_DEVOLUCAO_APROVADA` | Template de devolução/cancelamento aprovado. |
| `RESEND_TEMPLATE_DEVOLUCAO_RECEBIDA` | Template de produto devolvido recebido. |
| `RESEND_TEMPLATE_DEVOLUCAO_REEMBOLSADA` | Template de devolução reembolsada. |
| `RESEND_TEMPLATE_DEVOLUCAO_RECUSADA` | Template de solicitação recusada. |
| `RESEND_TEMPLATE_CUIDADOS` | Template de cuidados pós-compra. |
| `RESEND_TEMPLATE_AVALIACAO` | Template de avaliação pós-compra. |
| `RESEND_TEMPLATE_CARRINHO_1` | Template do primeiro lembrete de carrinho. |
| `RESEND_TEMPLATE_CARRINHO_2` | Template do segundo lembrete de carrinho. |
| `EMAIL_TOKEN_SECRET` | Segredo dos links de preferências/avaliação (fallback: `ADMIN_SESSION_SECRET`). |
| `CRON_SECRET` | Segredo do endpoint `/api/cron` e do Cron Trigger. |

## Nota fiscal (NFelo)

NF-e modelo 55 pelo [NFelo](https://nfelo.com.br/docs). A nota é emitida no
admin, na página do pedido (bloco "Nota fiscal"): emitir, sincronizar e cancelar.

| Variável | Uso |
| --- | --- |
| `NFELO_API_KEY` | `sk_test_…` emite em homologação (sem valor fiscal); `sk_live_…` em produção. |
| `NFELO_WEBHOOK_SECRET` | Segredo do webhook, em Integrações → Webhook no NFelo. |
| `NFELO_PRODUCT_CODES` | Opcional. JSON com o código do produto no NFelo, ex.: `{"p1":"COD","p2":"COD","p4":"COD"}`; sem ele, vai o id do catálogo (`p1`, `p2`, `p4`). |

Webhook: `https://harunaturais.com.br/api/nfelo/webhook` (eventos
`invoice.authorized`, `invoice.rejected`, `invoice.cancelled`).

- NCM, CFOP e tributos vêm do cadastro do produto no NFelo, não do código.
- O CPF/CNPJ vem do pagamento no Mercado Pago ou é digitado no admin.
- Em produção, só sai nota de pedido em produção com pagamento aprovado ou autorizado.
- O cupom entra rateado no preço unitário. A API do NFelo não tem campo de
  frete: a nota sai só com os produtos.
- Nota rejeitada é reprocessada com a mesma série e número. DANFE e XML ficam
  no painel do NFelo; a API não os entrega.

## E-mail (Resend)

Pedidos disparam e-mails por templates publicados no Resend: `pedido-recebido`
(no checkout, aguardando pagamento), `pagamento-aprovado` (webhook/consulta do
Mercado Pago), `pedido-enviado` (quando o admin marca o envio), `entregue`,
`cancelado`, `reembolsado` e os avisos de devolução. Cuidados, avaliação e
lembretes de carrinho são agendados e passam pelo log `email_deliveries`.
O envio é best-effort: falha de e-mail não derruba checkout, webhook nem
painel, e fica no log do servidor e no admin em `/emails` com o ID do Resend.

As Cartas usam dupla confirmação: o formulário grava em `newsletter_signups`
(migrações `006_newsletter.sql` a `012_model_cleanup.sql`), envia
`cartas-confirmacao` e só confirma no clique do link. O descadastro usa o mesmo
token em `/api/newsletter/unsubscribe` (GET só mostra a confirmação; o POST
altera o status).

## Conta sem senha

O cliente entra informando e-mail e WhatsApp no checkout; o servidor envia um
link de uso único (template `acesso-link`) e só o `POST` do botão na página de
confirmação cria a sessão (cookie `haru_sessao`, HttpOnly, 30 dias). Perfil
(nome, WhatsApp, endereço) e carrinho ficam no D1 (`007_customers.sql`). Se o
carrinho local tiver itens, ele prevalece e substitui o do servidor; se estiver
vazio, o carrinho salvo é carregado. O pagamento (`/api/pay/process`) exige
sessão e usa o e-mail da conta; o checkbox "Salvar meus dados" no pagamento
grava o perfil. Tokens de login e de sessão ficam apenas em hash no banco.

| Variável | Para quê |
| --- | --- |
| `RESEND_API_KEY` | Chave só de envio restrita a `mail.harunaturais.com.br`. |
| `RESEND_FROM_MAIL` | Remetente dos pedidos (`HARU <pedidos@mail...>`). |
| `RESEND_FROM_ACESSO` | Remetente do link de acesso (`HARU <acesso@mail...>`); opcional. |
| `RESEND_TEMPLATE_ACESSO` | Template do link de acesso à conta (`acesso-link`). |
| `RESEND_TEMPLATE_*` | IDs dos templates publicados no Resend (pedidos, devoluções, cuidados, avaliação e carrinho). |
| `EMAIL_TOKEN_SECRET` | Assina links de preferências/avaliação (fallback: `ADMIN_SESSION_SECRET`). |
| `CRON_SECRET` | Autentica `/api/cron` e o Cron Trigger do Worker. |
| `RESEND_CARTAS_API_KEY` | Chave só de envio restrita a `news.harunaturais.com.br`. |
| `RESEND_FROM_CARTAS` | Remetente das Cartas (`HARU <cartas@news...>`). |
| `SITE_URL` | URL pública da loja nos links dos e-mails. |

A chave de acesso total (`RESEND_SETUP_KEY`) só serve para configuração; nunca
deve ir para o Worker. No deploy, os segredos e o `db:migrate:remote` precisam
ser aplicados pelo dono da conta.

## Build

```bash
npm run build
npm run start
```

## Cloudflare

O deploy usa o **OpenNext** para Cloudflare Workers.

```bash
npm run preview   # build + wrangler dev
npm run deploy    # build + publica o Worker
```

O `preview` sobe o `workerd`, que só existe para glibc: em hosts musl (Alpine)
ele falha com `spawn .../workerd ENOENT`. Nesse caso, rode o preview pelo
Docker (Debian/glibc):

```bash
docker compose up --build   # http://localhost:8787
docker compose down -v      # limpa node_modules/.next/.open-next do container
```

No preview, os segredos vêm do `.dev.vars` (veja `.env.example`).

O fluxo em `.github/workflows/nextjs.yml` publica em `main` usando os secrets
`CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`. Segredos de runtime
(`ADMIN_PASSWORD`, `MP_ACCESS_TOKEN`, chaves do Resend etc.) ficam no Worker
(`wrangler secret put` ou painel da Cloudflare), não no repositório. O D1 do
Worker usa o binding `DB`; as variáveis `CLOUDFLARE_*` de API só são
necessárias fora do Worker.

## O que ainda falta

- Apontar o domínio `harunaturais.com.br` para o Worker na Cloudflare.
- Chaves de produção do Mercado Pago e `MP_PUBLIC_BASE`.
- Credenciais de produção do Melhor Envio e medidas conferidas de cada produto.
- Nota fiscal.
- Publicar no Resend os templates novos e preencher os IDs em `wrangler.jsonc`/segredos.
- Configurar `EMAIL_TOKEN_SECRET` e `CRON_SECRET` no Worker (`wrangler secret put`).
