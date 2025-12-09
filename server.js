const express = require('express');
const app = express();
const http = require('http');
const server = http.createServer(app);

const { Server } = require("socket.io");
const io = new Server(server);

const OSC = require('osc');
const { log } = require('console');

var udpPort = new OSC.UDPPort({
  localAddress: "0.0.0.0",
  localPort: 57990,
  metadata: true
});

try {
  udpPort.open();
} catch (e) {
  console.log(e);
}

app.use(express.static('public'));

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/public/index.html');
});

app.get('/viewer', (req, res) => {
  res.sendFile(__dirname + '/public/viewer.html');
});

//==========================================================
//            STOPWATCH (SORGENTE DEL TEMPO)
//==========================================================

let prevTime = null;
let elapsedTime = 0;
let stopwatchInterval = null;

function updateTime() {
  let t = elapsedTime;


  if (t > -1 && t < 1) {
    io.emit("stopwatch", "00:00:000");
    return;
  }

  let sign = t < 0 ? "-" : "";
  let abs = Math.abs(t);

  let ms = abs % 1000;
  let s = Math.trunc(abs / 1000);
  let m = Math.trunc(s / 60);

  s = s % 60;

  // SOLUZIONE TEMPORANEA
  if (elapsedTime < 0) {
    if (ms !== 0) {
      s = s + 1;
      if (s < 0) {
        s = 59;
        m = m - 1;
      }
    }
  }


  ms = ms.toString().padStart(3, "0");
  s = s.toString().padStart(2, "0");
  m = m.toString().padStart(2, "0");

  io.emit("stopwatch", `${sign}${m}:${s}:${ms}`);
}




//==========================================================
//            METRONOMO SINCRONIZZATO CON STOPWATCH
//==========================================================

let bpm = 60;
let beatsPerBar = 4;

let beatInterval = 60000 / bpm;       // durata pulsazione in ms
let currentBeat = 1;
let currentBar = 1;

/**
 * CALCOLO BASATO SUL TEMPO TRASCORSO
 * -------------------------------------------------------
 * Se elapsedTime = 1500ms e beatInterval = 500ms
 * → beatIndex = floor(1500 / 500) = 3
 */
function updateMetronomeFromTime() {
  const beatIndex = Math.floor(elapsedTime / beatInterval);
  const newBeat = (beatIndex % beatsPerBar) + 1;
  const newBar = Math.floor(beatIndex / beatsPerBar) + 1;

  if (newBeat !== currentBeat) {
    currentBeat = newBeat;
    io.emit("sBeat", currentBeat);
  }

  if (newBar !== currentBar) {
    currentBar = newBar;
    io.emit("bar", currentBar);
  }
}

//==========================================================
//            SOCKET.IO
//==========================================================

io.on('connection', (socket) => {

  socket.on("intstart", () => {
    if (!stopwatchInterval) {
      prevTime = Date.now();

      stopwatchInterval = setInterval(() => {
        const now = Date.now();
        elapsedTime += now - prevTime;
        prevTime = now;

        updateTime();
        updateMetronomeFromTime();

      }, 20);
    }
  });

  socket.on("intstop", () => {
    if (stopwatchInterval) {
      clearInterval(stopwatchInterval);
      stopwatchInterval = null;
    }

    // RESET COMPLETO
    prevTime = null;
    elapsedTime = 0;
    currentBeat = 1;
    currentBar = 1;

    updateTime();

    io.emit("sBeat", currentBeat);
    io.emit("bar", currentBar);
  });

  socket.on("setTime", (value) => {
    elapsedTime = value;   // può essere negativo
    updateTime();
    updateMetronomeFromTime();
    
    
  });

});

//==========================================================
//             OSC HANDLER
//==========================================================

udpPort.on("message", function (oscMsg) {

  switch (oscMsg.address) {

    // stringhe esterne
    case '/beat/str':
      io.emit('beat', oscMsg.args[0].value);
      break;

    case '/time/str':
      io.emit('time', oscMsg.args[0].value);
      break;

    // START
    case "/start":
      io.emit("intstart");     // avvia anche i client
      break;

    // PAUSA / STOP
    case "/pause":
      io.emit("intstop");      // ferma anche i client
      break;

    // RESET TOTALE
    case "/reset":
      elapsedTime = 0;
      prevTime = null;
      currentBeat = 1;
      currentBar = 1;
      updateTime();
      io.emit("sBeat", 1);
      io.emit("bar", 1);
      break;

    // IMPOSTA TEMPO (RIPARTE)
    case "/set":
      elapsedTime = oscMsg.args[0].value;
      break;

    // CAMBIO BPM
    case "/bpm":
      bpm = oscMsg.args[0].value;
      beatInterval = 60000 / bpm;
      currentBeat = 1;
      currentBar = 1;
      break;

    // CAMBIO NUMERO DI PULSAZIONI PER BATTUTA
    case "/timesig":
      beatsPerBar = oscMsg.args[0].value;
      currentBeat = 1;
      currentBar = 1;
      break;

    default:
      break;
  }
});

//==========================================================
// SERVER
//==========================================================
server.listen(3000, () => {
  console.log('listening on port:3000');
});
