
// ---------- Variáveis globais de estado ----------
let tela = "menu";
let fase = 1;
let pontuacao = 0;
let vidasP = 5;            // vidas do planeta
const margem = 100;

let nave;
let meteoros = [];
let tiros = [];
let powerups = [];
let podeAtirar = true;
let cadencia = 250;

// ---------- Imagens ----------
let imgMenu, imgJogo, imgControle, imgCredito, imgNaveEstatica, imgNaveDano,
    imgTiro, imgMeteoro, imgMeteoroGif, imgVitoria, imgGameover;
let imgsPlaneta = [];

function preload() {
  imgMenu = loadImage('img-menu.png');
  imgJogo = loadImage('img-fundo.png');
  imgControle = loadImage('img-controle.png');
  imgCredito = loadImage('img-Créditios.jpg');
  imgNaveEstatica = loadImage('img-nave-estatica.png');
  imgNaveDano = loadImage('img-nave-dano.gif');
  imgTiro = loadImage('img-tiro.png');
  imgMeteoro = loadImage('img-meteoro.png');
  imgMeteoroGif = loadImage('img-meteoro-gif.gif');
  imgsPlaneta = [
    loadImage('img-vidater-5.png'),   // 1 vida
    loadImage('img-vidater-4.png'),   // 2 vidas
    loadImage('img-vidater-3.png'),   // 3 vidas
    loadImage('img-vidater-2.png'),   // 4 vidas
    loadImage('img-vidater-1.png')    // 5 vidas
  ];
  imgVitoria = loadImage('img-vitoria.jpg');
  imgGameover = loadImage('img-derrota.jpg');
}

// =====================================================================
//  CLASSE PAI: Entidade
//  Tudo que existe no jogo (nave, meteoro, tiro, power-up) é uma Entidade
// =====================================================================
class Entidade {
  constructor(x, y, raio) {
    this.x = x;
    this.y = y;
    this.raio = raio;
  }

  // MÉTODO ESTÁTICO 1: distância entre dois pontos
  static distancia(x1, y1, x2, y2) {
    return dist(x1, y1, x2, y2);
  }

  // Ponto usado na colisão (as filhas podem sobrescrever)
  centro() {
    return { x: this.x, y: this.y };
  }

  // Colisão circular entre qualquer par de entidades
  colide(outra) {
    const a = this.centro();
    const b = outra.centro();
    return Entidade.distancia(a.x, a.y, b.x, b.y) < this.raio + outra.raio;
  }

  // Polimorfismo: cada filha sobrescreve esses dois métodos
  atualizar() {}
  mostrar() {}
}

// =====================================================================
//  FILHA 1: Nave  (novo atributo: vidas PRIVADO + imunidade/poder)
// =====================================================================
class Nave extends Entidade {
  #vidas;                              // PRIVATE 1

  constructor(x, y) {
    super(x, y, 40);                   // SUPER 1
    this.#vidas = 3;
    this.imuneAte = 0;                 // até quando está imune (ms)
    this.poderAte = 0;                 // até quando o tiro triplo vale (ms)
  }

  // GET / SET 1
  get vidas() { return this.#vidas; }
  set vidas(valor) { this.#vidas = constrain(valor, 0, 3); }

  get imune() { return millis() < this.imuneAte; }
  get comPoder() { return millis() < this.poderAte; }

  // PENALIZAÇÃO: perde vida e fica imune por 1 segundo
  sofrerDano() {
    this.vidas = this.vidas - 1;
    this.imuneAte = millis() + 1000;
  }

  // Ganha o poder especial do coletável
  ativarPoder(duracao) {
    this.poderAte = millis() + duracao;
  }

  centro() {
    return { x: this.x + 50, y: this.y + 65 };
  }

  atualizar() {                        // Polimorfismo: movimento da nave
    const w = keyIsDown(87), a = keyIsDown(65),
          s = keyIsDown(83), d = keyIsDown(68);

    if (d && s && this.x < 500 && this.y < 500)      { this.x += 5;  this.y += 10; }
    else if (d && w && this.x < 500 && this.y > 0)   { this.x += 5;  this.y -= 10; }
    else if (a && s && this.x > 0 && this.y < 500)   { this.x -= 5;  this.y += 10; }
    else if (a && w && this.x > 0 && this.y > 0)     { this.x -= 5;  this.y -= 10; }
    else if (w && this.y > 0)                        { this.y -= 10; }
    else if (s && this.y < 500)                      { this.y += 10; }
    else if (a && this.x > 0)                        { this.x -= 10; }
    else if (d && this.x < 500)                      { this.x += 10; }
  }

  mostrar() {                          // Polimorfismo: desenho da nave
    if (this.imune) {
      if (frameCount % 10 < 5) image(imgNaveDano, this.x - 20, this.y, 140, 120);
    } else {
      image(imgNaveEstatica, this.x - 20, this.y, 140, 120);
    }
  }
}

// =====================================================================
//  FILHA 2: Meteoro  (novo atributo: velocidade PRIVADA)
// =====================================================================
class Meteoro extends Entidade {
  #velocidade;                         // PRIVATE 2

  constructor() {
    super(random(50, 550), random(-300, 0), 30);   // SUPER 2
    this.#velocidade = 1;
  }

  // GET / SET 2
  get velocidade() { return this.#velocidade; }
  set velocidade(v) { this.#velocidade = max(v, 0); }

  // MÉTODO ESTÁTICO 2: velocidade de acordo com a fase
  static velocidadePorFase(f) {
    if (f === 1) return 1;
    if (f === 2) return 2;
    return 3;
  }

  resetar() {
    this.x = random(50, 550);
    this.y = random(-300, 0);
  }

  atualizar() {
    this.velocidade = Meteoro.velocidadePorFase(fase);
    this.y += this.velocidade;
  }

  mostrar() {
    image(imgMeteoro, this.x - 400, this.y - 420);
    image(imgMeteoroGif, this.x - 130, this.y - 130, -230, -230);
  }
}

// =====================================================================
//  FILHA 3: Tiro  (novo atributo: dano)
// =====================================================================
class Tiro extends Entidade {
  constructor(x, y, deslocamento = 0) {
    super(x + 50 + deslocamento, y + 35, 10);      // SUPER 3
    this.velY = -20;
    this.dano = 1;                                 // novo atributo
  }

  // MÉTODO ESTÁTICO 3: cadência (ms entre tiros) de acordo com a fase
  static cadenciaPorFase(f) {
    if (f === 1) return 250;
    if (f === 2) return 150;
    return 50;
  }

  get pontos() { return 50 * this.dano; }

  atualizar() { this.y += this.velY; }

  mostrar() { image(imgTiro, this.x - 247, this.y - 250, 500, 500); }
}

// =====================================================================
//  FILHA 4: PowerUp (coletável)  (novo atributo: duração PRIVADA)
//  Pegar um PowerUp dá TIRO TRIPLO para a nave
// =====================================================================
class PowerUp extends Entidade {
  #duracao;                            // PRIVATE 3

  constructor() {
    super(random(50, 550), -20, 20);   // SUPER 4
    this.#duracao = 8000;              // 8 segundos
  }

  // GET / SET 3
  get duracao() { return this.#duracao; }
  set duracao(ms) { this.#duracao = max(ms, 0); }

  atualizar() { this.y += 2; }

  mostrar() {
    push();
    fill(0, 220, 255);
    stroke("white");
    strokeWeight(3);
    circle(this.x, this.y, this.raio * 2);
    noStroke();
    fill("black");
    textSize(16);
    textAlign(CENTER, CENTER);
    text("x3", this.x, this.y);
    pop();
  }
}

// =====================================================================
//  Funções de controle do jogo
// =====================================================================
function iniciarJogo() {
  fase = 1;
  pontuacao = 0;
  vidasP = 5;
  nave = new Nave(250, 400);
  tiros = [];
  powerups = [];
  meteoros = [];
  for (let i = 0; i < 5; i++) meteoros.push(new Meteoro());
}

// Regeneração de vidas (nave: 15 s, planeta: 60 s)
setInterval(() => { if (tela === "jogo" && nave && nave.vidas < 3) nave.vidas++; }, 15000);
setInterval(() => { if (tela === "jogo" && vidasP < 5) vidasP++; }, 60000);

// =====================================================================
//  Telas
// =====================================================================
function desenharMenu() {
  push();
  background("gray");
  image(imgMenu, 0, 0, 604, 604);
  textSize(20);
  fill("white"); rect(30, 550, 160, 40, 8);
  fill("black"); text("JOGAR", 75, 577);
  fill("white"); rect(215, 550, 160, 40, 8);
  fill("black"); text("INSTRUÇÕES", 230, 577);
  fill("white"); rect(400, 550, 160, 40, 8);
  fill("black"); text("CRÉDITOS", 427, 577);
  pop();
}

function desenharControles() {
  push();
  background("green");
  image(imgControle, 0, 0, 606, 606);
  textSize(20);
  rect(20, 10, 80, 30, 8);
  text("Voltar", 34, 33);
  rect(110, 120, 380, 150, 8);
  text("Seu objetivo é chegar aos 10000 pontos\n" +
       "sua nave tem 3 vidas que se regeneram\n" +
       "em 15 segundos e a terra tem 5 vidas\n" +
       "que se regeneram em 1 minuto.\n" +
       "Pegue a bolinha azul x3 para ganhar\n" +
       "tiro triplo por 8 segundos!", 122, 142);
  pop();
}

function desenharCreditos() {
  background("blue");
  image(imgCredito, 0, 0, 606, 606);
  textSize(20);
  rect(20, 10, 80, 30, 8);
  text("Voltar", 34, 33);
}

function desenharGameover() {
  background("black");
  image(imgGameover, 0, 0, 606, 606);
  push();
  textSize(20);
  rect(210, 375, 185, 40, 8);
  text("Voltar ao menu", 235, 402);
  pop();
}

function desenharVitoria() {
  background("white");
  image(imgVitoria, 0, 0, 606, 606);
  textSize(20);
  rect(210, 375, 185, 40, 8);
  text("Voltar ao menu", 235, 402);
}

function desenharJogo() {
  background("red");
  image(imgJogo, 0, 0, 606, 606);

  // HUD: pontuação, nível e tiro triplo
  push();
  fill("white");
  textSize(20);
  text("Pontos: " + pontuacao, 20, 60);
  text("Nível: " + fase, 20, 90);
  if (nave.comPoder) {
    fill(0, 220, 255);
    text("TIRO TRIPLO!", 20, 120);
  }
  pop();

  // Vidas do planeta
  if (vidasP >= 1) image(imgsPlaneta[vidasP - 1], -50, -125, 300, 300);

  // Vidas da nave
  for (let i = 0; i < nave.vidas; i++) {
    image(imgNaveEstatica, 540, 500 - i * 50);
  }

  // Fase
  if (pontuacao < 2000) fase = 1;
  else if (pontuacao < 6000) fase = 2;
  else fase = 3;
  cadencia = Tiro.cadenciaPorFase(fase);

  // Vitória / Derrota
  if (pontuacao >= 10000) { tela = "vitoria"; return; }
  if (nave.vidas === 0 || vidasP === 0) { tela = "gameover"; return; }

  // Nave
  nave.atualizar();
  nave.mostrar();

  // Tiros x Meteoros
  for (let i = tiros.length - 1; i >= 0; i--) {
    const t = tiros[i];
    t.atualizar();
    t.mostrar();
    if (t.y < 0) { tiros.splice(i, 1); continue; }
    for (const m of meteoros) {
      if (t.colide(m)) {
        pontuacao += t.pontos;
        m.resetar();
        tiros.splice(i, 1);
        break;
      }
    }
  }

  // Meteoros (inimigo): colisão com a nave + penalização
  for (const m of meteoros) {
    m.atualizar();
    m.mostrar();
    if (!nave.imune && nave.colide(m)) {
      nave.sofrerDano();
      m.resetar();
    }
    if (m.y + m.raio >= height + margem) {
      m.resetar();
      vidasP--;
    }
  }

  // Power-ups (coletável)
  if (frameCount % 600 === 0 && powerups.length === 0) powerups.push(new PowerUp());
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    p.atualizar();
    p.mostrar();
    if (nave.colide(p)) {
      nave.ativarPoder(p.duracao);
      powerups.splice(i, 1);
    } else if (p.y > height + 50) {
      powerups.splice(i, 1);
    }
  }
}

// =====================================================================
//  p5: setup, draw e eventos
// =====================================================================
function setup() {
  createCanvas(600, 600);
  iniciarJogo();
}

function draw() {
  if (tela === "menu") desenharMenu();
  else if (tela === "jogo") desenharJogo();
  else if (tela === "controle") desenharControles();
  else if (tela === "credito") desenharCreditos();
  else if (tela === "gameover") desenharGameover();
  else if (tela === "vitoria") desenharVitoria();
}

function mouseClicked() {
  if (tela === "menu") {
    if (mouseX >= 30 && mouseX <= 190 && mouseY >= 550 && mouseY <= 590) {
      iniciarJogo();
      tela = "jogo";
    } else if (mouseX >= 215 && mouseX <= 375 && mouseY >= 550 && mouseY <= 590) {
      tela = "controle";
    } else if (mouseX >= 400 && mouseX <= 560 && mouseY >= 550 && mouseY <= 590) {
      tela = "credito";
    }
  } else if (tela === "controle" || tela === "credito") {
    if (mouseX >= 20 && mouseX <= 100 && mouseY >= 10 && mouseY <= 40) tela = "menu";
  } else if (tela === "gameover" || tela === "vitoria") {
    if (mouseX >= 210 && mouseX <= 395 && mouseY >= 375 && mouseY <= 415) tela = "menu";
  }
}

function keyPressed() {
  if (tela === "jogo") {
    if (key === " " && podeAtirar) {
      if (nave.comPoder) {
        tiros.push(new Tiro(nave.x, nave.y, -30));
        tiros.push(new Tiro(nave.x, nave.y, 0));
        tiros.push(new Tiro(nave.x, nave.y, 30));
      } else {
        tiros.push(new Tiro(nave.x, nave.y));
      }
      podeAtirar = false;
      setTimeout(() => { podeAtirar = true; }, cadencia);
    }
    if (keyCode === ESCAPE) tela = "menu";
  }
}
