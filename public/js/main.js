

const socket = io();

function sendStart() {
  
  socket.emit("intstart");
}

function sendStop() {
  socket.emit("intstop");
}

const time = document.getElementById('time');
const stopwatch = document.getElementById('stopwatch');
const measure = document.getElementById('measure');
const circle1 = document.getElementById('circle1');
const circle2 = document.getElementById('circle2');
const circle3 = document.getElementById('circle3');
const circle4 = document.getElementById('circle4');

// NEW FIELDS
const newBeats = document.getElementById('newBeats');
const bar = document.getElementById('bar');
// END NEW

let currentValue = null;
let activeCircle = 0;

function updateCircles(newValue, c1, c2) {
  if (newValue !== currentValue) {
    currentValue = newValue;
    if (activeCircle === 0) {
      c1.style.backgroundColor = newValue == 1 ? 'red' : 'rgb(181, 180, 180)';
      c2.style.backgroundColor = 'rgb(26, 26, 26)';
      activeCircle = 1;
    } else {
      c2.style.backgroundColor = newValue == 1 ? 'red' : 'rgb(181, 180, 180)';
      c1.style.backgroundColor = 'rgb(26, 26, 26)';
      activeCircle = 0;
    }

    if (audioEnabled) {
      playClick(newValue == 1 ? 1000 : 600);
    }
  }
}

socket.on('beat', (msg) => {
  const array = msg.split(".");
  updateCircles(array[1], circle1, circle2);
  measure.textContent = array[0];
});

socket.on('time', (msg) => {
  const timeStr = msg.split(".");
  time.textContent = timeStr[0];
});

socket.on('stopwatch', function(msg){
  const array = msg.split(":");
  array.pop();
  let string= array.join(':');
  stopwatch.innerHTML = string;
});

// ==========================================================
// NEW: SERVER METRONOME EVENTS
// ==========================================================

// Pulsazione server (1,2,3,4...)
socket.on('sBeat', (value) => {
  // newBeats.textContent = value;
  updateCircles(value, circle3, circle4);
});

// Battuta server (1,2,3...)
socket.on('bar', (value) => {
  bar.textContent = value;
});


function sendSetTime() {
  const input = document.getElementById("setTimeInput").value.trim();
  
  let sign = 1;
  let str = input;

  if (str.startsWith("-")) {
    sign = -1;
    str = str.substring(1);
  }

  // mm:ss:ms
  const parts = str.split(":");
  if (parts.length !== 3) return;

  let m = parseInt(parts[0]);
  let s = parseInt(parts[1]);
  let ms = parseInt(parts[2]);

  if ([m, s, ms].some(isNaN)) return;

  const total = sign * (m * 60000 + s * 1000 + ms);

  socket.emit("setTime", total);
}

function minusFiveSeconds() {
    socket.emit("setTime", -5000);  // togli 5 secondi
}
