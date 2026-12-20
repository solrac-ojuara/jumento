# Desenvolver jogo online de tabuleiro: JOGO DO JUMENTO

> Nota: o nome original era "Mestres da Aposta"; o nome oficial é agora **Jogo do Jumento**. Paleta visual: apenas castanho (cor do jumento) e branco.

Cria um jogo de tabuleiro online, multiplayer, interativo e visualmente atraente, baseado em perguntas de conhecimentos gerais, apostas estratégicas e desafios entre jogadores.

O jogo deve funcionar diretamente no navegador, tanto em computadores como em telemóveis.

## 1. CONCEITO DO JOGO

O jogo combina três elementos principais:

1. **Conhecimento:** os jogadores respondem a perguntas de conhecimentos gerais e matérias do ensino médio.
2. **Estratégia:** os jogadores apostam na capacidade dos adversários de responder corretamente.
3. **Competição:** os participantes percorrem um tabuleiro, enfrentam desafios e utilizam vantagens especiais.

O objetivo é ser o primeiro jogador a chegar ao final do tabuleiro.

O jogo deve ser divertido, competitivo, intuitivo e proporcionar momentos de tensão e surpresa.

## 2. MULTIPLAYER ONLINE

Implementar um sistema multiplayer em tempo real.

Funcionalidades:

- Criar uma sala privada.
- Entrar numa sala utilizando um código.
- Permitir entre 3 e 6 jogadores.
- Cada jogador escolhe um nome e um avatar.
- Todos visualizam o mesmo tabuleiro.
- Os movimentos são sincronizados em tempo real.
- Mostrar claramente de quem é a vez.
- Mostrar quando os jogadores estão a responder.
- Mostrar animações quando alguém avança ou recua.
- Permitir jogar em computadores e dispositivos móveis.

O criador da sala será o anfitrião.

A partida poderá começar quando houver pelo menos três participantes.

## 3. TABULEIRO

Criar um tabuleiro colorido com uma trilha de 40 casas.

O percurso deve ser visualmente interessante, com curvas e diferentes tipos de casas.

Cada jogador será representado por um peão colorido.

Os jogadores começam na posição zero.

### Tipos de casas

**Casa normal**

Não possui efeito especial.

**Casa de desafio (vermelha)**

Permite desafiar diretamente outro jogador.

**Casa de reserva (azul)**

Permite adquirir perguntas para utilização futura.

**Casa de previsão (roxa)**

Permite prever qual jogador vai errar a próxima pergunta.

### Distribuição inicial

- 25 casas normais.
- 6 casas de desafio.
- 4 casas de reserva.
- 5 casas de previsão.

Distribuir as casas especiais ao longo do percurso.

Os jogadores devem poder visualizar os seus peões movimentando-se com animações suaves.

Quando vários jogadores estiverem na mesma casa, todos os peões devem continuar visíveis.

## 4. MECÂNICA PRINCIPAL

O jogo funciona por turnos.

Em cada turno, um jogador assume o papel de apostador.

### Etapa 1: Comprar pergunta

O sistema seleciona aleatoriamente uma pergunta do banco de questões.

A pergunta aparece para todos os participantes.

O jogador da vez deve analisar a dificuldade da pergunta e prever como os adversários vão responder.

A resposta correta permanece escondida.

### Etapa 2: Realizar aposta

O jogador da vez escolhe uma das três opções:

**APOSTA VERDE: TODOS VÃO ACERTAR**

O jogador acredita que todos os adversários responderão corretamente.

Recompensa: avançar 4 casas.

**APOSTA AMARELA: ALGUNS VÃO ACERTAR**

O jogador acredita que haverá pelo menos uma resposta correta e uma incorreta.

Recompensa: avançar 2 casas.

**APOSTA VERMELHA: NINGUÉM VAI ACERTAR**

O jogador acredita que todos os adversários responderão incorretamente.

Recompensa: avançar 6 casas.

As três categorias devem ser mutuamente exclusivas.

Se o jogador errar a aposta, não avança.

### Etapa 3: Respostas

Depois de o apostador confirmar a sua escolha:

- Os outros jogadores respondem individualmente.
- Cada participante seleciona uma resposta.
- As respostas permanecem ocultas até todos responderem.
- Ninguém pode alterar a resposta depois de a confirmar.
- O apostador não responde à pergunta.

### Etapa 4: Revelação

Quando todos responderem:

1. Revelar a resposta correta.
2. Mostrar quais jogadores acertaram.
3. Mostrar quais jogadores erraram.
4. Verificar automaticamente a aposta.
5. Distribuir as recompensas.

**Pontuação:**

Cada jogador que responder corretamente avança 2 casas.

O apostador recebe o movimento correspondente à aposta, caso tenha acertado.

### Etapa 5: Movimentação

Animar os peões avançando pelo tabuleiro.

Depois de todos os movimentos terminarem, verificar quais jogadores avançaram para uma casa especial.

Qualquer jogador que avance para uma casa especial ativa o efeito automaticamente. Se vários chegarem na mesma rodada, os efeitos são resolvidos por ordem de chegada (quem respondeu primeiro; depois o apostador).

Os movimentos adicionais provocados por efeitos especiais não ativam outras casas especiais.

Depois de resolver os efeitos, passar o turno para o próximo jogador.

## 5. CASA ESPECIAL: DESAFIO DIRETO

Quando o jogador termina o movimento numa casa vermelha, pode desafiar outro participante.

### Funcionamento

1. O jogador seleciona um adversário.
2. O sistema sorteia uma pergunta.
3. Apenas o adversário escolhido pode responder.
4. O desafio tem um limite de tempo.
5. O sistema verifica a resposta.

### Resultados

**Se o adversário errar:**

- O jogador que lançou o desafio avança 2 casas.
- O adversário permanece onde está.

**Se o adversário acertar:**

- O adversário avança 3 casas.
- O jogador que lançou o desafio recua 1 casa.

### Regras adicionais

- Não permitir desafiar o mesmo jogador em dois desafios consecutivos.
- Mostrar uma animação especial quando alguém é desafiado.
- Destacar visualmente os dois jogadores envolvidos.

## 6. CASA ESPECIAL: CARTAS DE RESERVA

Quando o jogador termina o movimento numa casa azul:

1. O sistema sorteia duas cartas de perguntas.
2. O jogador pode visualizar as perguntas, mas não as respostas.
3. Escolhe uma carta para guardar.
4. A outra é descartada.

### Utilização

O jogador poderá utilizar uma carta guardada num dos seus próximos turnos.

Quando chegar a sua vez de apostar, poderá substituir a pergunta sorteada pela pergunta guardada.

### Limitações

- Cada jogador pode guardar no máximo duas cartas.
- Apenas uma carta de reserva pode ser utilizada por turno.
- A carta utilizada é descartada depois da pergunta.
- As cartas de reserva são privadas e não podem ser visualizadas pelos adversários.

Criar uma interface para visualizar as cartas guardadas.

## 7. CASA ESPECIAL: PREVISÃO

Quando o jogador termina o movimento numa casa roxa, recebe uma oportunidade de previsão.

### Funcionamento

O jogador escolhe um adversário e declara que ele vai errar a pergunta do próximo turno.

A previsão fica registada até à resolução dessa pergunta.

### Resultados

Se o adversário escolhido errar:

- O jogador que fez a previsão avança 2 casas.

Se o adversário acertar:

- O jogador que fez a previsão recua 1 casa.

O resultado deve ser apresentado com uma animação.

Se o jogador escolhido não participar na próxima pergunta, a previsão é cancelada sem penalização.

Cada jogador pode ter apenas uma previsão pendente.

## 8. BANCO DE PERGUNTAS

Criar um sistema de perguntas de múltipla escolha.

Cada pergunta deve possuir:

- Enunciado.
- Quatro alternativas.
- Uma resposta correta.
- Categoria.
- Nível de dificuldade.
- Explicação opcional da resposta.

### Categorias

1. História.
2. Geografia.
3. Biologia.
4. Física.
5. Química.
6. Matemática.
7. Português e Literatura.
8. Conhecimentos gerais.

### Dificuldades

- Fácil.
- Médio.
- Difícil.

Criar inicialmente um banco com pelo menos 200 perguntas originais, distribuídas pelas categorias e dificuldades.

As perguntas devem ser adequadas a estudantes do ensino médio e adultos.

Evitar perguntas ambíguas, demasiado específicas ou com mais de uma resposta válida.

Evitar repetir perguntas durante a mesma partida.

## 9. TEMPORIZADOR

Implementar um temporizador para as respostas.

Configuração inicial:

- 30 segundos por pergunta.
- Contagem decrescente visível.
- Aviso visual nos últimos cinco segundos.

Se o tempo terminar sem resposta, considerar a resposta incorreta.

O cronómetro só começa depois de o apostador confirmar a aposta.

Para desafios diretos, utilizar o mesmo limite de tempo.

## 10. INTERFACE VISUAL

Criar uma interface moderna, colorida e divertida.

Inspiração visual:

- Jogos de tabuleiro digitais.
- Jogos de festa multiplayer.
- Jogos de perguntas e respostas.

### Ecrã inicial

Apresentar:

- Logótipo do jogo.
- Botão "Criar sala".
- Botão "Entrar numa sala".
- Campo para introduzir código da sala.
- Botão "Como jogar".

### Sala de espera

Mostrar:

- Código da sala.
- Lista de jogadores conectados.
- Avatares.
- Indicador de quem está pronto.
- Botão "Iniciar partida" para o anfitrião.

### Ecrã principal

O tabuleiro deve ocupar a maior parte do espaço.

Mostrar também:

- Nome dos jogadores.
- Avatares.
- Posição de cada jogador.
- Jogador da vez.
- Cartas de reserva do utilizador.
- Histórico resumido dos últimos acontecimentos.

### Ecrã de pergunta

Quando surgir uma pergunta, apresentar um painel destacado com:

- Categoria.
- Pergunta.
- Quatro alternativas.
- Tempo restante.
- Estado das respostas dos participantes.

### Ecrã de aposta

Apresentar três botões:

🟢 TODOS ACERTAM: +3 casas.

🟡 ALGUNS ACERTAM: +2 casas.

🔴 NINGUÉM ACERTA: +4 casas.

A escolha deve ser confirmada antes de permitir as respostas.

### Animações

Implementar animações para:

- Movimentação dos peões.
- Acerto de apostas.
- Erro de apostas.
- Respostas corretas.
- Respostas incorretas.
- Ativação de casas especiais.
- Vitória.

Utilizar efeitos sonoros discretos, com opção para desativá-los.

## 11. SISTEMA DE VITÓRIA

O primeiro jogador a alcançar ou ultrapassar a casa 40 torna-se candidato à vitória.

A rodada atual deve terminar para garantir que todos os jogadores tiveram o mesmo número de turnos como apostador.

Se mais de um jogador alcançar o fim nessa rodada, vence aquele que estiver na posição mais avançada.

Em caso de empate, realizar uma pergunta de desempate entre os jogadores empatados.

> Implementado: o emblema do **Jumento Dourado** com o nome vai para o jogador em **último lugar** (empatados partilham).

### Ecrã de vitória

Mostrar:

- Nome do vencedor.
- Avatar.
- Animação de celebração.
- Classificação final.
- Número de perguntas acertadas.
- Número de apostas acertadas.
- Número de desafios vencidos.

Adicionar botões:

- Jogar novamente.
- Voltar ao menu.

## 12. REGRAS TÉCNICAS IMPORTANTES

O jogo deve funcionar de forma sincronizada entre todos os participantes.

Implementar:

- Gestão de salas multiplayer.
- Persistência do estado da partida.
- Controlo de turnos no servidor.
- Validação de respostas e apostas no servidor.
- Temporizadores sincronizados.
- Reconexão de jogadores.
- Prevenção de ações duplicadas.
- Proteção contra visualização antecipada das respostas corretas.

O sistema deve impedir que um jogador responda ou aposte fora da sua vez.

Se um jogador se desconectar, permitir a reconexão durante a partida.

Não enviar as respostas corretas para os dispositivos dos jogadores antes do momento de revelação.

## 13. PAINEL ADMINISTRATIVO

Criar uma área administrativa para gerir o jogo.

Funcionalidades:

- Adicionar perguntas.
- Editar perguntas.
- Excluir perguntas.
- Organizar perguntas por categoria.
- Definir dificuldades.
- Importar perguntas a partir de ficheiros CSV.
- Ajustar quantidade de casas.
- Alterar recompensas.
- Configurar tempos de resposta.
- Ativar ou desativar casas especiais.

As configurações de balanceamento devem poder ser modificadas sem alterar o código-fonte.

## 14. ESTATÍSTICAS E BALANCEAMENTO

Guardar estatísticas anónimas das partidas para avaliar o equilíbrio do jogo.

Registar:

- Quantidade de partidas.
- Quantidade de jogadores por partida.
- Duração das partidas.
- Percentagem de respostas corretas.
- Frequência de cada tipo de aposta.
- Taxa de sucesso das apostas.
- Avanços obtidos através de respostas.
- Avanços obtidos através de apostas.
- Vantagens obtidas nas casas especiais.

Estas informações serão utilizadas para ajustar as regras.

## 15. DESENVOLVIMENTO

Desenvolver o jogo como uma aplicação web funcional.

Priorizar:

1. Sistema de salas multiplayer.
2. Tabuleiro interativo.
3. Sistema de perguntas.
4. Mecânica de apostas.
5. Movimentação dos jogadores.
6. Casas especiais.
7. Condições de vitória.
8. Melhorias visuais e animações.

Utilizar tecnologias modernas e adequadas a aplicações multiplayer em tempo real.

Organizar o projeto com código limpo, componentes reutilizáveis e uma arquitetura que permita acrescentar novas funcionalidades.

**IMPORTANTE:**

Não criar apenas uma demonstração visual.

Quero um jogo funcional, no qual vários utilizadores possam entrar na mesma sala, responder às perguntas, apostar, movimentar os seus peões e concluir uma partida completa.

Começar pela implementação de uma versão mínima jogável com todas as regras essenciais, antes de adicionar funcionalidades secundárias.