# Lume — sal de sol, vento e paciência

Site-conceito de uma **salina artesanal fictícia** em "Coroa Branca", no litoral do Rio Grande do Norte.
Nome, endereço, preços e datas são inventados. Os valores de salinidade são aproximações didáticas.

## Conceito

**A rolagem é o tempo.** A página acompanha a água do mar virando flor de sal em ~60 dias.
Um densímetro fixo mostra a salinidade em graus Baumé (°Bé), que sobe de 3,5 (água do mar) até
25,7 (o sal cristaliza) conforme você desce. O número engorda (eixo `wght` da Fraunces) à medida que a salmoura "engrossa".

- **Público:** quem cozinha com atenção, chefs e visitantes curiosos.
- **Personalidade:** lenta, luminosa, precisa. Um caderno de campo que virou revista.
- **Paleta:** do mar escuro (`#0B1E27`) ao branco do sal (`#F8F5EF`), passando pelo rosa da microalga
  *Dunaliella salina* (`#E3A29B`) e pelo sol (`#EDB54D`).
- **Tipografia:** Fraunces (títulos, eixos `opsz`/`wght`/`SOFT`), Instrument Sans (texto), JetBrains Mono (medidas).

## Estrutura

| Seção | O que faz |
|---|---|
| Hero | Horizonte em SVG; o sol nasce enquanto você rola. |
| I · Maré | Gráfico de 30 dias de maré: só os picos de lua nova e cheia passam da comporta. |
| II · Evaporação | Seção fixa: 34 tanques vistos do alto se enchem em sequência e mudam de azul para verde, rosa e branco. |
| III · Flor | Canvas interativo: mexer o cursor (ou o dedo, ou "Soprar") é vento e afunda os cristais; parado, a flor cresce. |
| IV · Colheita | Cinco horas de uma manhã. No desktop, rolagem horizontal com o céu amanhecendo; no celular, lista vertical. |
| V · Sais | Três espécimes com ilustração do cristal e régua de tamanho de grão. |
| VI · Visita | Calendário da safra e formulário (demonstrativo: nada é enviado). |

## Como abrir

Não há build nem dependências. Qualquer servidor estático serve (as fontes vêm do Google Fonts):

```powershell
python -m http.server 5173 --directory lume
```

Depois abra <http://localhost:5173>. Abrir o `index.html` direto no navegador também funciona.

## Como editar

- `index.html` — todo o texto e a estrutura das seções.
- `css/style.css` — variáveis de cor/fonte no `:root`, depois uma seção de CSS por capítulo; responsivo no fim (corte em 899px).
- `js/main.js` — um bloco por capítulo:
  - `buildPans` / `PAN_COLORS`: layout e cores dos tanques (a semente do PRNG `1987` fixa o desenho).
  - `currentBe` / `stageName`: como a rolagem vira °Bé e os nomes das fases.
  - `flor()`: física simples dos cristais (nascimento, crescimento, vento).
  - `SKY`, `minutes`: cores do céu e horários da colheita.
  - `buildSeason`: altura das barras da safra por mês.
- Produtos: edite cada `<li class="sp">` no HTML; `data-min`/`data-max` controlam a régua (mm) e `data-crystal` (`flor`, `lasca`, `grao`) escolhe a ilustração.

Acessibilidade: `prefers-reduced-motion` desliga a rolagem horizontal e as transições; o canvas tem descrição
e um botão "Soprar" para quem não usa ponteiro.
