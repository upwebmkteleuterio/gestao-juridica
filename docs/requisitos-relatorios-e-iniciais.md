# Requisitos — Relatórios de produção e Módulo de iniciais

Levantamento feito a partir dos áudios do cliente (Dr. Gabriel) e das respostas do
Maicon. Status: **frente A (relatórios semanais) implementada em 19/11/2026**; frente
B (módulo de iniciais) ainda não iniciada.

## 1. O que o cliente pediu, em duas frentes

### Frente A — Relatórios de produção

- Ele não consegue medir produção semanal. Hoje o sistema só mostra o que está
  **em aberto**: o card "Capacidade operacional" (tarefas ativas por advogado) e os
  cartões da equipe ("Prazos em aberto", "Críticos < 48h").
- O número "Concluídos" do cartão da equipe é o **total histórico**, sem recorte de
  período — não serve para conferência semanal.
- Ele confere a produção semanalmente e usa isso para decidir sobre a equipe.

### Frente B — Módulo de iniciais

- Quem faz petição inicial não lança processo: o processo ainda não existe
  (em regra, são ações que ainda vão virar processo).
- Hoje o sistema exige número de processo para incluir e distribuir — é o que trava.
- Precisa de uma aba própria, com inclusão simplificada por **cliente**.
- A inicial só conta como feita quando o **protocolo** estiver anexado.

## 2. Decisões já fechadas

| Assunto | Decisão |
| --- | --- |
| Área de relatórios | Área própria ("Relatórios") no sistema — hoje não existe |
| Como o relatório é visto | Na tela, atualizando conforme os dados são preenchidos |
| Download | Baixar o relatório no mesmo filtro selecionado na tela |
| Envio automático por e-mail | Fora do escopo por enquanto (só se ele pedir depois) |
| Semana | Domingo a sábado |
| Aba de iniciais | Aba própria **e** também junto com o que já existe (as duas coisas) |
| Quem lança a inicial | Todo mundo (advogado e administração) |
| Advogados de inicial | Os mesmos já cadastrados, com marcação na ficha |
| Campos da inicial | Prazo e número de processo existem, ambos opcionais |
| Contagem no relatório | Iniciais e defesas: separado **e** somado |
| Protocolo na inicial | Só conta como feita com o protocolo anexado |
| Protocolo no prazo | Não é obrigatório (regra atual, mantida) |

## 3. Regras de negócio

### 3.1 O que é "protocolado"

Um prazo percorre: Fila de trabalho → Em redação → Em revisão → Pronto para
protocolo → **Protocolado**. Hoje o sistema considera concluído no momento em que o
card chega em "Protocolado", marcado por quem executa, **sem exigir anexo**.

Para o relatório semanal, a contagem padrão é: **conta quando o advogado marca**.
Contar somente quando houver protocolo anexado é a alternativa em aberto (item 4).

Observação: se alguém devolver o card de "Protocolado" para uma etapa anterior, ele
sai da contagem da semana (a data de conclusão é limpa).

### 3.2 Iniciais

- Inclusão por **cliente** (obrigatório), tipo da peça, responsável e observação.
- Número de processo e prazo: **opcionais**, preenchidos quando existirem.
- Anexos: petição e protocolo.
- Status: pendente para ser feita → protocolada. **Só entra como feita com o
  protocolo anexado.**

## 4. Decisões complementares (respondidas em 19/11/2026)

1. Tipos de peça da aba de iniciais: Petição inicial, Defesa/contestação, Recurso e
   Outro com campo livre (o terceiro item veio do áudio como "força" e foi
   interpretado como Recurso — confirmar).
2. Prazo: contar quando o advogado marca "Protocolado" (padrão atual do sistema),
   com uma coluna indicando quantos vieram com comprovante anexado. Se ele pedir
   outro formato depois, muda.
3. Quem enxerga a área de Relatórios: só o gestor (padrão já usado no sistema para
   áreas exclusivas).
4. Aba de iniciais: todo mundo lança; para o advogado a tela abre filtrada nas
   dele, podendo trocar para ver as de todos (escritório colaborativo).
5. Semana: domingo a sábado, fuso de São Paulo.
6. Proteção da área de relatórios: mesmo padrão do DJEN (item de menu por perfil +
   rota protegida que redireciona). Sem engenharia de segurança adicional — a
   função de agregação no banco é executável por usuário autenticado, coerente com
   o modelo colaborativo do escritório.

## 5. Escopo a orçar

### Frente A — Relatórios

1. Área "Relatórios" no menu, com a produção semanal por advogado.
2. Resumo do escritório e visão individual (prazos protocolados e iniciais
   protocoladas na semana).
3. Navegação entre semanas (domingo a sábado), incluindo semanas anteriores.
4. Filtros na tela e download do relatório no mesmo filtro (planilha, como já existe
   no painel).
5. Ver as iniciais separadas e também somadas aos prazos.

### Frente B — Módulo de iniciais

1. Aba "Iniciais": lista das demandas e inclusão, com visão junto dos prazos.
2. Cadastro por cliente, tipo da peça, responsável, observação, prazo opcional e
   número de processo opcional.
3. Anexos (petição e protocolo) e status pendente/protocolada.
4. Número de processo deixa de ser obrigatório nessa aba.
5. Atribuir/distribuir sem passar pela triagem de publicação do DJEN.
6. Marcação "faz iniciais" na ficha do advogado.

### Ajustes pequenos que atravessam as duas frentes

1. Permitir cadastro sem número de processo.
2. Recorte por semana na contagem.
3. Marcação de quem faz iniciais na ficha do advogado.

## 6. Fora de escopo por ora

- Envio automático de e-mail semanal (exigiria serviço de envio à parte).
- Mudar a regra de anexo dos prazos (o cliente pediu que não seja obrigatório).
- Substituir o card "Capacidade operacional" — ele continua mostrando carga em
  aberto, que é outra informação.
