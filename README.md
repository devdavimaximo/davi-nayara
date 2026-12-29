<p align="center">
  <img src="capturas/capa.webp" alt="O convite aberto na frente e, atrás dele, em profundidade, as alianças, a ponte, a noite e a festa" width="100%">
</p>

<h1 align="center">Davi &amp; Nayara</h1>

<p align="center">
  <em>Um convite que não se lê: se atravessa.</em><br>
  29 . 10 . 2027
</p>

<br>

Um convite de casamento costuma dizer onde e quando. Este leva até lá.

A pessoa abre um selo com o próprio nome e, só rolando a página, passa por dentro de uma aliança, entra no dia 29 de um calendário, atravessa a ponte até o altar, vê a tarde virar noite e termina sentada à mesa, diante de um cartão que também tem o nome dela.

<p align="center">
  <img src="capturas/travessia-dia.webp" alt="Animação: o versículo se reflete na água, as alianças surgem, a câmera passa por dentro delas, os meses correm até outubro e o dia 29 se abre para o sítio" width="100%">
</p>

## Uma cena dentro da outra

O convite não tem seções, uma embaixo da outra. Tem um caminho, e a direção é sempre **para dentro**: cada cena guarda a próxima, e é preciso atravessar uma para chegar à outra.

Por isso, nas imagens abaixo, a última de cada passagem é a primeira da seguinte.

### O selo se abre, e é um convite

![O selo fechado, o cartão se desdobrando e o convite aberto](capturas/passagem-1-selo.webp)

Duas folhas translúcidas deixam adivinhar o que há atrás. Elas se afastam, o cartão se desdobra, e o **&** cai exatamente em cima da dobra: é ele que une as duas páginas.

### O papel vira água

![O convite, o versículo refletido na água e as alianças](capturas/passagem-2-agua.webp)

O branco do papel cresce até ocupar tudo, e nele chega Cantares 8.7: *as muitas águas não poderiam apagar este amor*. Então a frase se reflete. O branco era água, e é dela que saem as alianças.

### A aliança vira porta

![As alianças, a câmera passando por dentro delas e o calendário](capturas/passagem-3-aliancas.webp)

Cada uma leva gravado o nome do outro. Vistas de frente, uma cabe dentro da outra, e a câmera passa pelo meio das duas. Do outro lado, os meses já estão correndo.

### O dia vira lugar

![O calendário, o dia 29 se abrindo e a ponte do sítio](capturas/passagem-4-data.webp)

Outubro para. Um anel se fecha em volta do dia 29 e, em vez de marcar a data, se abre. Dentro dele há um gramado, um lago e uma ponte.

### A tarde vira noite

![A ponte à tarde, o pavilhão ao pôr do sol e o salão à noite](capturas/passagem-5-tarde.webp)

Rolar a página também faz o tempo passar. Às 17h a luz é de fim de tarde, às 18h é a cerimônia, e o sol se põe na hora em que vai se pôr de verdade naquele dia. As lâmpadas se acendem e mostram por onde seguir.

### A noite vira festa

![O salão visto de fora, a porta com flores e a mesa do convidado](capturas/passagem-6-festa.webp)

O cordão de luzes leva até uma porta, e a festa já está acontecendo atrás dela. A viagem acaba à beira da pista, numa mesa com um lugar reservado.

### O lugar vira resposta

![A mesa da festa, o jantar servido e os lugares postos com os nomes](capturas/passagem-7-mesa.webp)

Da mesa vem o jantar, e do jantar vem a pergunta: quem vem com você? Cada nome escrito põe mais um prato na mesa. Confirmar presença é ver o próprio lugar aparecer.

<p align="center">
  <img src="capturas/travessia-noite.webp" alt="Animação: do arco de flores à ponte, à cerimônia, ao pôr do sol, ao cordão de luzes, à festa e à mesa do convidado" width="100%">
</p>

## De onde vem a profundidade

A profundidade é o que conta a história, em quatro camadas:

| Camada | O que acontece |
| :-- | :-- |
| **No papel** | As folhas do selo, a dobra do cartão e as páginas do calendário têm frente, verso e sombra. |
| **No espaço** | As alianças e o sítio são cenas 3D. O caminho, a ponte, o lago e o pavilhão seguem o lugar real, em metros. |
| **No tempo** | A rolagem move a câmera e o relógio juntos. O sol é calculado para 29 de outubro, na latitude do sítio. |
| **Na pessoa** | O nome do convidado está no selo, no convite, no cartão da mesa e, no fim, no prato. |

## Pensado primeiro para a mão

<p align="center">
  <img src="capturas/celular.webp" alt="Cinco telas do convite no celular: selo, alianças, convite, cerimônia e festa" width="100%">
</p>

Quase todo convite chega pelo WhatsApp, então o celular não é a versão menor. Cada parada da câmera tem um enquadramento próprio para a tela em pé.

## Por dentro

**React · TypeScript · Three.js · GSAP · Lenis · Vite**

- **O sítio é escrito em código.** Árvores, flores, água, tecidos, louça e pista de dança: nenhum modelo 3D ou textura vem de fora. Está em [`convite/src/sitio`](convite/src/sitio).
- **O 3D não disputa com a página.** As cenas são montadas e desenhadas em um *worker*, com `OffscreenCanvas`. A rolagem continua leve enquanto a luz trabalha.
- **O que é caro acontece uma vez só.** O caimento das toalhas e o vento das cortinas são simulados na montagem e depois apenas lidos.
- **O jantar tem luz de verdade.** Os pratos são modelos feitos em código, com a luz calculada raio por raio, e chegam ao convite como imagens leves. A cozinha fica em [`convite/cozinha`](convite/cozinha).
- **A abertura não espera ninguém.** Ela já vem escrita no HTML e aparece antes de qualquer script.
- **Ninguém fica de fora.** Sem 3D, ou para quem prefere menos movimento, a mesma história é contada em imagens. As luzes da festa se movem devagar e nunca piscam.

## Abrir aqui

É preciso ter o Node 22.12 ou mais novo.

```bash
cd convite
npm install
npm run dev
```

| Endereço | O que mostra |
| :-- | :-- |
| `localhost:5173` | O convite |
| `localhost:5173/?para=Helena` | O convite com o nome de alguém |
| `localhost:5173/atelie.html` | Os links pessoais, um para cada convidado |
| `localhost:5173/estudio.html?controle` | Só o sítio, para passear pela cena |
| `localhost:5173/estudio.html?aliancas&controle` | Só as alianças |

## O que vem depois

O convite é a primeira porta. Atrás dela, neste mesmo repositório, vai morar o resto do casamento:

- [x] **Convite digital**
- [ ] **Confirmação de presença**, para acompanhar quem vem
- [ ] **Gestão do casamento**, para o cerimonial cuidar do dia

<br>

<p align="center">
  <em>O cordão de três dobras não se quebra tão depressa.</em><br>
  <sub>Eclesiastes 4.12</sub>
</p>
