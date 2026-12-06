# Moeda das contas e ordem dos métodos de pagamento

## Objetivo
Permitir identificar a moeda de cada conta e escolher a ordem das opções de pagamento. Nesta fase, não haverá conversão cambial nem totais multimoeda.

## 1. Identificar a moeda da conta
- Acrescentar o campo **Moeda** ao criar ou editar uma conta, com **EUR — Euro** e **BRL — Real brasileiro**.
- Usar EUR como opção inicial para novas contas e como compatibilidade para contas antigas sem código.
- Guardar a escolha na própria folha Google Sheets. O campo `Currency` já existe; o formulário atualmente grava sempre EUR.
- Mostrar o código junto ao nome da conta e apresentar o saldo individual com a moeda escolhida, incluindo o saldo inicial.
- Explicar no formulário que mudar o código não converte valores nem altera movimentações anteriores.

## 2. Limites desta fase
- Contas BRL ficam disponíveis para cadastro e identificação, mas não para novas movimentações ou transferências enquanto os cálculos multimoeda não forem adaptados. Mostrar essa limitação claramente, sem confundir a moeda com o estado Ativa/Inativa.
- Impedir a mudança de EUR para BRL, ou vice-versa, em contas com movimentações existentes; isso evita reinterpretar valores antigos. Indicar que deverá criar uma conta separada na moeda pretendida.
- Não incluir saldos de contas não EUR nos totais em euros. Aplicar a mesma proteção aos indicadores, gráficos, relatórios e orçamentos caso existam movimentações associadas a essas contas.
- Manter a possibilidade de consultar registos anteriores, identificando a moeda da conta sem apresentar reais como euros.
- Aplicar a restrição também ao registo pelo Telegram e às confirmações pendentes: nunca escolher uma conta BRL automaticamente. Se não houver uma conta EUR ativa, pedir que seja criada antes de registar.
- Não usar as cotações informativas do dashboard para converter valores financeiros.

## 3. Ordenar métodos de pagamento
- Em **Configurações → Métodos de pagamento**, adicionar botões **Subir** e **Descer** em cada opção, com nomes acessíveis que identifiquem o método.
- Desativar Subir na primeira posição e Descer na última; impedir novos cliques durante a gravação.
- Guardar a nova ordem imediatamente na folha Google Sheets, com aviso claro se falhar.
- Usar essa ordem no formulário de movimentação. Colocar Multibanco primeiro torna-o a primeira opção da lista, sem substituir automaticamente um método já escolhido.
- Preservar a ordem ao adicionar, editar ou remover métodos e manter intactas as movimentações antigas.

## Detalhes técnicos
- Reutilizar `Accounts.Currency` e `Settings.PaymentMethods`; não criar tabelas nem uma fonte paralela de dados financeiros.
- A lista de métodos já é guardada por linhas e o formulário respeita essa sequência; a alteração principal é oferecer controlos para a reorganizar.
- Centralizar as regras de moeda e de elegibilidade financeira em funções partilhadas para evitar diferenças entre a aplicação e o Telegram.
- Validar a moeda e a restrição de mudança também no servidor, não apenas no formulário.
- Manter dados de demonstração separados dos dados reais e aplicar-lhes as mesmas regras visíveis.

## Verificação
- Testar cadastro EUR e BRL, compatibilidade de contas antigas, formatação do saldo e restrição da mudança em contas com movimentações.
- Testar que contas BRL não entram em totais EUR nem são escolhidas para registos web, transferências ou Telegram.
- Testar que mover Multibanco para primeiro persiste a ordem e não altera métodos já associados a movimentações.
- Verificar na aplicação os formulários de contas, os botões de ordenação e a lista no formulário, incluindo o ecrã de telemóvel.
- Confirmar os testes e as verificações do projeto antes de concluir.

## Fora deste ajuste
Conversão de moedas, registo de movimentações em BRL, transferências com câmbio e relatórios multimoeda ficam para uma fase posterior.
