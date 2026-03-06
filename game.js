// ============================================================
// GLITCH RUNNER: NO-CLIP
// An infinite runner with glitch/no-clip phasing mechanics
// ============================================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI elements
const scoreDisplay = document.getElementById('score-display');
const speedIndicator = document.getElementById('speed-indicator');
const glitchBar = document.getElementById('glitch-bar');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreEl = document.getElementById('final-score');
const highScoreEl = document.getElementById('high-score');

// ============================================================
// AUDIO ENGINE - Procedural phonk-style beat
// ============================================================
class PhonkAudio {
    constructor() {
        this.ctx = null;
        this.bpm = 130;
        this.playing = false;
        this.nextBeatTime = 0;
        this.beatIndex = 0;
        this.gainNode = null;
        this.masterGain = null;
        this.schedulerTimer = null;
    }

    init() {
        if (this.ctx) return;
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.4;
        this.masterGain.connect(this.ctx.destination);

        // Compressor for that heavy phonk feel
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -20;
        this.compressor.knee.value = 10;
        this.compressor.ratio.value = 12;
        this.compressor.attack.value = 0;
        this.compressor.release.value = 0.1;
        this.compressor.connect(this.masterGain);
    }

    start() {
        this.init();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        this.playing = true;
        this.nextBeatTime = this.ctx.currentTime;
        this.beatIndex = 0;
        this.schedule();
    }

    stop() {
        this.playing = false;
        if (this.schedulerTimer) {
            clearTimeout(this.schedulerTimer);
            this.schedulerTimer = null;
        }
    }

    setSpeed(multiplier) {
        // Speed up BPM with game speed
        this.bpm = 130 + (multiplier - 1) * 60;
    }

    schedule() {
        if (!this.playing) return;
        const lookAhead = 0.15;
        while (this.nextBeatTime < this.ctx.currentTime + lookAhead) {
            this.playBeat(this.nextBeatTime, this.beatIndex);
            const secondsPerBeat = 60.0 / this.bpm / 2; // 8th notes
            this.nextBeatTime += secondsPerBeat;
            this.beatIndex++;
        }
        this.schedulerTimer = setTimeout(() => this.schedule(), 50);
    }

    playBeat(time, index) {
        const bar = index % 16;

        // Kick on 1 and 9 (phonk pattern)
        if (bar === 0 || bar === 8) {
            this.kick(time);
        }

        // Snare/clap on 4 and 12
        if (bar === 4 || bar === 12) {
            this.snare(time);
        }

        // Hi-hat pattern (every other 8th, with some variation)
        if (bar % 2 === 0) {
            this.hihat(time, 0.3);
        }
        // Open hat on offbeats occasionally
        if (bar === 3 || bar === 7 || bar === 11 || bar === 15) {
            this.hihat(time, 0.15);
        }

        // Sub bass on kick hits
        if (bar === 0 || bar === 8) {
            this.bass(time);
        }

        // Dark melody stabs every 2 bars
        if (bar === 0 && index % 32 === 0) {
            this.melodyStab(time);
        }
    }

    kick(time) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.compressor);
        osc.frequency.setValueAtTime(150, time);
        osc.frequency.exponentialRampToValueAtTime(30, time + 0.12);
        gain.gain.setValueAtTime(0.8, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.3);
        osc.start(time);
        osc.stop(time + 0.3);

        // Click layer
        const click = this.ctx.createOscillator();
        const clickGain = this.ctx.createGain();
        click.connect(clickGain);
        clickGain.connect(this.compressor);
        click.frequency.setValueAtTime(1000, time);
        click.frequency.exponentialRampToValueAtTime(100, time + 0.02);
        clickGain.gain.setValueAtTime(0.4, time);
        clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
        click.start(time);
        click.stop(time + 0.04);
    }

    snare(time) {
        // Noise burst
        const bufferSize = this.ctx.sampleRate * 0.15;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const noiseGain = this.ctx.createGain();
        noise.connect(noiseGain);
        noiseGain.connect(this.compressor);
        noiseGain.gain.setValueAtTime(0.5, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
        noise.start(time);
        noise.stop(time + 0.15);

        // Tonal snap
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.compressor);
        osc.frequency.setValueAtTime(200, time);
        osc.frequency.exponentialRampToValueAtTime(100, time + 0.05);
        gain.gain.setValueAtTime(0.3, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
        osc.start(time);
        osc.stop(time + 0.08);
    }

    hihat(time, vol) {
        const bufferSize = this.ctx.sampleRate * 0.05;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        // High-pass for hat sound
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 7000;

        const gain = this.ctx.createGain();
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.compressor);
        gain.gain.setValueAtTime(vol, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
        noise.start(time);
        noise.stop(time + 0.05);
    }

    bass(time) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.connect(gain);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 150;
        gain.connect(filter);
        filter.connect(this.compressor);

        osc.frequency.setValueAtTime(55, time);
        gain.gain.setValueAtTime(0.6, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);
        osc.start(time);
        osc.stop(time + 0.25);
    }

    melodyStab(time) {
        // Dark minor chord stab
        const notes = [220, 261.63, 329.63]; // A3, C4, E4 (Am)
        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'square';
            osc.connect(gain);

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(2000, time);
            filter.frequency.exponentialRampToValueAtTime(200, time + 0.5);
            gain.connect(filter);
            filter.connect(this.compressor);

            osc.frequency.setValueAtTime(freq, time);
            gain.gain.setValueAtTime(0.12, time);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);
            osc.start(time);
            osc.stop(time + 0.5);
        });
    }

    // Glitch sound effect
    glitchSfx() {
        if (!this.ctx) return;
        const time = this.ctx.currentTime;

        // Bitcrushed sweep
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.connect(gain);
        gain.connect(this.compressor);
        osc.frequency.setValueAtTime(800, time);
        osc.frequency.exponentialRampToValueAtTime(200, time + 0.15);
        gain.gain.setValueAtTime(0.2, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
        osc.start(time);
        osc.stop(time + 0.15);

        // Digital noise
        const bufferSize = this.ctx.sampleRate * 0.1;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() > 0.5 ? 1 : -1) * 0.3 * (1 - i / bufferSize);
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const noiseGain = this.ctx.createGain();
        noise.connect(noiseGain);
        noiseGain.connect(this.compressor);
        noiseGain.gain.setValueAtTime(0.15, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
        noise.start(time);
        noise.stop(time + 0.1);
    }

    // Death sound
    deathSfx() {
        if (!this.ctx) return;
        const time = this.ctx.currentTime;

        // Low boom
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.compressor);
        osc.frequency.setValueAtTime(200, time);
        osc.frequency.exponentialRampToValueAtTime(20, time + 0.5);
        gain.gain.setValueAtTime(0.6, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);
        osc.start(time);
        osc.stop(time + 0.5);

        // Static burst
        const bufferSize = this.ctx.sampleRate * 0.4;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.5;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const noiseGain = this.ctx.createGain();
        noise.connect(noiseGain);
        noiseGain.connect(this.compressor);
        noiseGain.gain.setValueAtTime(0.4, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
        noise.start(time);
        noise.stop(time + 0.4);
    }
}

const audio = new PhonkAudio();

// ============================================================
// GAME STATE
// ============================================================
let gameState = 'start'; // start, playing, dead
let score = 0;
let highScore = parseInt(localStorage.getItem('glitchRunnerHigh') || '0');
let gameSpeed = 6;
let speedMultiplier = 1;
let frameCount = 0;
let screenShake = 0;
let screenShakeDecay = 0.9;

// Player
const player = {
    x: 120,
    y: 0,
    width: 30,
    height: 50,
    vy: 0,
    grounded: true,
    sliding: false,
    // Glitch mechanic
    glitching: false,
    glitchEnergy: 100,
    glitchMaxEnergy: 100,
    glitchDrainRate: 80,   // per second
    glitchRechargeRate: 25, // per second
    glitchCooldown: 0,
    // Visuals
    trailPositions: [],
};

const GROUND_Y = 0; // Set dynamically
const GRAVITY = 0.7;
const JUMP_FORCE = -14;
const SLIDE_HEIGHT = 25;
const NORMAL_HEIGHT = 50;

// Obstacles
let obstacles = [];
let particles = [];
let bgShards = [];
let scanlines = [];
let glitchSlices = [];

// Background
let bgOffset = 0;
let gridOffset = 0;

// ============================================================
// RESIZE
// ============================================================
function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function getGroundY() {
    return canvas.height - 80;
}

// ============================================================
// INPUT
// ============================================================
const keys = {};
window.addEventListener('keydown', (e) => {
    keys[e.code] = true;

    if (gameState === 'start') {
        gameState = 'playing';
        startScreen.style.display = 'none';
        resetGame();
        audio.start();
        return;
    }

    if (gameState === 'dead') {
        gameState = 'playing';
        gameOverScreen.style.display = 'none';
        resetGame();
        audio.start();
        return;
    }

    // Jump
    if ((e.code === 'Space' || e.code === 'ArrowUp') && player.grounded && !player.sliding) {
        player.vy = JUMP_FORCE;
        player.grounded = false;
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// Touch controls
let touchStartY = 0;
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    touchStartY = e.touches[0].clientY;

    if (gameState === 'start') {
        gameState = 'playing';
        startScreen.style.display = 'none';
        resetGame();
        audio.start();
        return;
    }

    if (gameState === 'dead') {
        gameState = 'playing';
        gameOverScreen.style.display = 'none';
        resetGame();
        audio.start();
        return;
    }

    // Tap right half = glitch, left half = jump
    const touchX = e.touches[0].clientX;
    if (touchX > canvas.width / 2) {
        keys['ShiftLeft'] = true;
    } else if (player.grounded && !player.sliding) {
        player.vy = JUMP_FORCE;
        player.grounded = false;
    }
});

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const dy = e.touches[0].clientY - touchStartY;
    if (dy > 40) {
        keys['ArrowDown'] = true;
    }
});

canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    keys['ShiftLeft'] = false;
    keys['ArrowDown'] = false;
});

// ============================================================
// OBSTACLE TYPES
// ============================================================
function createObstacle() {
    const groundY = getGroundY();
    const types = ['wall', 'low_wall', 'tall_wall', 'overhead', 'gap', 'double'];
    const r = Math.random();
    let type;

    // Weight towards harder obstacles as speed increases
    if (r < 0.25) type = 'wall';
    else if (r < 0.4) type = 'low_wall';
    else if (r < 0.55) type = 'tall_wall';
    else if (r < 0.7) type = 'overhead';
    else if (r < 0.85) type = 'gap';
    else type = 'double';

    const baseX = canvas.width + 50;

    switch (type) {
        case 'wall':
            return {
                x: baseX, y: groundY - 60, width: 30, height: 60,
                type: 'solid', color: '#ff0040', glitchable: true
            };
        case 'low_wall':
            return {
                x: baseX, y: groundY - 35, width: 50, height: 35,
                type: 'solid', color: '#ff3366', glitchable: true
            };
        case 'tall_wall':
            return {
                x: baseX, y: groundY - 120, width: 25, height: 120,
                type: 'solid', color: '#cc0033', glitchable: true
            };
        case 'overhead':
            return {
                x: baseX, y: groundY - 120, width: 80, height: 30,
                type: 'solid', color: '#ff0066', glitchable: true
            };
        case 'gap':
            // Pit in the ground - must jump
            return {
                x: baseX, y: groundY, width: 70, height: 80,
                type: 'pit', color: '#220011', glitchable: false
            };
        case 'double':
            // Two obstacles - one must glitch, one must jump
            obstacles.push({
                x: baseX, y: groundY - 55, width: 25, height: 55,
                type: 'solid', color: '#ff0040', glitchable: true
            });
            return {
                x: baseX + 100, y: groundY - 100, width: 60, height: 25,
                type: 'solid', color: '#ff0066', glitchable: true
            };
    }
}

// ============================================================
// PARTICLES
// ============================================================
function spawnParticles(x, y, count, color, spread) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x: x + (Math.random() - 0.5) * spread,
            y: y + (Math.random() - 0.5) * spread,
            vx: (Math.random() - 0.5) * 8,
            vy: (Math.random() - 0.5) * 8,
            life: 1,
            decay: 0.02 + Math.random() * 0.03,
            size: 2 + Math.random() * 4,
            color: color
        });
    }
}

function spawnGlitchShards(x, y) {
    for (let i = 0; i < 5; i++) {
        bgShards.push({
            x: x + (Math.random() - 0.5) * 60,
            y: y + (Math.random() - 0.5) * 40,
            width: 10 + Math.random() * 30,
            height: 5 + Math.random() * 15,
            vx: (Math.random() - 0.5) * 3,
            vy: (Math.random() - 0.5) * 3,
            life: 1,
            decay: 0.015,
            offsetX: (Math.random() - 0.5) * 20,
            offsetY: (Math.random() - 0.5) * 20,
        });
    }
}

// ============================================================
// RESET
// ============================================================
function resetGame() {
    score = 0;
    gameSpeed = 6;
    speedMultiplier = 1;
    frameCount = 0;
    screenShake = 0;
    obstacles = [];
    particles = [];
    bgShards = [];
    glitchSlices = [];

    player.y = getGroundY() - player.height;
    player.vy = 0;
    player.grounded = true;
    player.sliding = false;
    player.glitching = false;
    player.glitchEnergy = player.glitchMaxEnergy;
    player.glitchCooldown = 0;
    player.height = NORMAL_HEIGHT;
    player.trailPositions = [];
}

// ============================================================
// UPDATE
// ============================================================
let lastTime = 0;
function update(dt) {
    if (gameState !== 'playing') return;

    frameCount++;
    const groundY = getGroundY();

    // Increase speed over time
    speedMultiplier = 1 + Math.floor(score / 500) * 0.15;
    if (speedMultiplier > 3) speedMultiplier = 3;
    gameSpeed = 6 * speedMultiplier;
    audio.setSpeed(speedMultiplier);
    speedIndicator.textContent = `SPEED x${speedMultiplier.toFixed(1)}`;

    // Score
    score += Math.floor(gameSpeed * 0.5);
    scoreDisplay.textContent = score;

    // ---- Player physics ----
    // Sliding
    if (keys['ArrowDown'] && player.grounded) {
        player.sliding = true;
        player.height = SLIDE_HEIGHT;
    } else {
        player.sliding = false;
        player.height = NORMAL_HEIGHT;
    }

    // Glitch mechanic
    const wantsGlitch = keys['ShiftLeft'] || keys['ShiftRight'] || keys['KeyG'];
    if (wantsGlitch && player.glitchEnergy > 0 && player.glitchCooldown <= 0) {
        if (!player.glitching) {
            audio.glitchSfx();
        }
        player.glitching = true;
        player.glitchEnergy -= player.glitchDrainRate * dt;
        if (player.glitchEnergy <= 0) {
            player.glitchEnergy = 0;
            player.glitching = false;
            player.glitchCooldown = 0.5; // brief cooldown when depleted
        }
    } else {
        player.glitching = false;
        player.glitchEnergy = Math.min(player.glitchMaxEnergy, player.glitchEnergy + player.glitchRechargeRate * dt);
        if (player.glitchCooldown > 0) player.glitchCooldown -= dt;
    }

    glitchBar.style.width = (player.glitchEnergy / player.glitchMaxEnergy * 100) + '%';

    // Gravity
    player.vy += GRAVITY;
    player.y += player.vy;

    // Ground collision
    if (player.y + player.height >= groundY) {
        player.y = groundY - player.height;
        player.vy = 0;
        player.grounded = true;
    } else {
        player.grounded = false;
    }

    // Trail
    player.trailPositions.unshift({ x: player.x, y: player.y, glitching: player.glitching });
    if (player.trailPositions.length > 8) player.trailPositions.pop();

    // ---- Obstacles ----
    // Spawn
    if (frameCount % Math.max(30, Math.floor(80 / speedMultiplier)) === 0) {
        const obs = createObstacle();
        if (obs) obstacles.push(obs);
    }

    // Move and collide
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        obs.x -= gameSpeed;

        // Remove off-screen
        if (obs.x + obs.width < -50) {
            obstacles.splice(i, 1);
            continue;
        }

        // Collision check
        if (obs.type === 'pit') {
            // Pit: check if player falls in
            const px = player.x + player.width / 2;
            if (px > obs.x && px < obs.x + obs.width && player.y + player.height >= groundY) {
                die();
                return;
            }
        } else {
            // Solid obstacle collision
            const collides = rectCollide(
                player.x + 5, player.y + 5, player.width - 10, player.height - 10,
                obs.x, obs.y, obs.width, obs.height
            );

            if (collides) {
                if (player.glitching && obs.glitchable) {
                    // Phase through! Bonus points!
                    score += 50;
                    spawnGlitchShards(obs.x, obs.y);
                    spawnParticles(obs.x + obs.width / 2, obs.y + obs.height / 2, 8, '#00ffff', 30);
                    // Don't collide again for this obstacle
                    obs.phased = true;
                } else if (!obs.phased) {
                    die();
                    return;
                }
            }
        }

        // Ambient particles from obstacles
        if (Math.random() < 0.1) {
            spawnParticles(obs.x + Math.random() * obs.width, obs.y, 1, obs.color, 5);
        }
    }

    // ---- Particles ----
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) particles.splice(i, 1);
    }

    // ---- Background shards ----
    for (let i = bgShards.length - 1; i >= 0; i--) {
        const s = bgShards[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life -= s.decay;
        if (s.life <= 0) bgShards.splice(i, 1);
    }

    // ---- Glitch slices (screen tear effect) ----
    if (player.glitching && Math.random() < 0.4) {
        glitchSlices.push({
            y: Math.random() * canvas.height,
            height: 2 + Math.random() * 8,
            offset: (Math.random() - 0.5) * 30,
            life: 3
        });
    }
    // Random ambient glitch based on speed
    if (Math.random() < 0.02 * speedMultiplier) {
        glitchSlices.push({
            y: Math.random() * canvas.height,
            height: 1 + Math.random() * 4,
            offset: (Math.random() - 0.5) * 15,
            life: 2
        });
    }
    for (let i = glitchSlices.length - 1; i >= 0; i--) {
        glitchSlices[i].life--;
        if (glitchSlices[i].life <= 0) glitchSlices.splice(i, 1);
    }

    // Screen shake
    screenShake *= screenShakeDecay;

    // Background scroll
    bgOffset = (bgOffset + gameSpeed * 0.5) % 60;
    gridOffset = (gridOffset + gameSpeed) % 40;
}

function rectCollide(x1, y1, w1, h1, x2, y2, w2, h2) {
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}

function die() {
    gameState = 'dead';
    audio.deathSfx();
    audio.stop();
    screenShake = 15;

    // Death particles
    spawnParticles(player.x + player.width / 2, player.y + player.height / 2, 30, '#ff0040', 40);
    spawnParticles(player.x + player.width / 2, player.y + player.height / 2, 15, '#00ffff', 30);

    // Update high score
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('glitchRunnerHigh', highScore.toString());
    }

    finalScoreEl.textContent = `SCORE: ${score}`;
    highScoreEl.textContent = `BEST: ${highScore}`;
    gameOverScreen.style.display = 'flex';
}

// ============================================================
// DRAW
// ============================================================
function draw() {
    const groundY = getGroundY();
    const shakeX = (Math.random() - 0.5) * screenShake;
    const shakeY = (Math.random() - 0.5) * screenShake;

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Background
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(-10, -10, canvas.width + 20, canvas.height + 20);

    // Grid background (receding perspective feel)
    ctx.strokeStyle = 'rgba(255, 0, 64, 0.06)';
    ctx.lineWidth = 1;
    for (let x = -bgOffset; x < canvas.width + 60; x += 60) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 60) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    // Horizon glow
    const horizonGrad = ctx.createRadialGradient(
        canvas.width / 2, groundY, 50,
        canvas.width / 2, groundY, canvas.width * 0.6
    );
    horizonGrad.addColorStop(0, 'rgba(255, 0, 64, 0.08)');
    horizonGrad.addColorStop(0.5, 'rgba(128, 0, 128, 0.03)');
    horizonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = horizonGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Ground
    ctx.fillStyle = '#1a0a10';
    ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);

    // Ground line
    ctx.strokeStyle = '#ff0040';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#ff0040';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(canvas.width, groundY);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Ground grid
    ctx.strokeStyle = 'rgba(255, 0, 64, 0.1)';
    ctx.lineWidth = 1;
    for (let x = -gridOffset; x < canvas.width + 40; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.lineTo(x - 20, canvas.height);
        ctx.stroke();
    }

    // Background shards (broken world pieces)
    bgShards.forEach(s => {
        ctx.save();
        ctx.globalAlpha = s.life * 0.5;
        ctx.fillStyle = '#0a0a0a';
        ctx.strokeStyle = '#ff0040';
        ctx.lineWidth = 1;
        ctx.fillRect(s.x + s.offsetX, s.y + s.offsetY, s.width, s.height);
        ctx.strokeRect(s.x + s.offsetX, s.y + s.offsetY, s.width, s.height);
        ctx.restore();
    });

    // Obstacles
    obstacles.forEach(obs => {
        if (obs.type === 'pit') {
            // Draw pit
            ctx.fillStyle = '#050005';
            ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
            ctx.strokeStyle = '#ff004080';
            ctx.lineWidth = 1;
            ctx.strokeRect(obs.x, obs.y, obs.width, obs.height);
            // Danger stripes
            ctx.fillStyle = '#ff004030';
            for (let s = 0; s < obs.width; s += 10) {
                ctx.fillRect(obs.x + s, obs.y, 5, 3);
            }
        } else {
            // Solid obstacle with shattered aesthetic
            const isNearPlayer = Math.abs(obs.x - player.x) < 150;
            const glitchOffset = isNearPlayer && player.glitching ? (Math.random() - 0.5) * 6 : 0;

            // Main body
            ctx.fillStyle = obs.color;
            ctx.shadowColor = obs.color;
            ctx.shadowBlur = isNearPlayer ? 15 : 5;
            ctx.fillRect(obs.x + glitchOffset, obs.y, obs.width, obs.height);
            ctx.shadowBlur = 0;

            // Shatter pattern on obstacle
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.lineWidth = 1;
            // Diagonal cracks
            ctx.beginPath();
            ctx.moveTo(obs.x + glitchOffset, obs.y);
            ctx.lineTo(obs.x + obs.width + glitchOffset, obs.y + obs.height);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(obs.x + obs.width / 2 + glitchOffset, obs.y);
            ctx.lineTo(obs.x + glitchOffset, obs.y + obs.height * 0.6);
            ctx.stroke();

            // Scanline effect on obstacle
            ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
            for (let sy = obs.y; sy < obs.y + obs.height; sy += 4) {
                ctx.fillRect(obs.x + glitchOffset, sy, obs.width, 1);
            }

            // Phasing visual
            if (obs.phased || (player.glitching && isNearPlayer)) {
                ctx.globalAlpha = 0.3;
                ctx.fillStyle = '#00ffff';
                ctx.fillRect(obs.x + glitchOffset + 2, obs.y + 2, obs.width - 4, obs.height - 4);
                ctx.globalAlpha = 1;
            }

            // Edge highlight
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.lineWidth = 1;
            ctx.strokeRect(obs.x + glitchOffset + 0.5, obs.y + 0.5, obs.width - 1, obs.height - 1);
        }
    });

    // Player trail
    player.trailPositions.forEach((pos, i) => {
        const alpha = (1 - i / player.trailPositions.length) * 0.3;
        ctx.globalAlpha = alpha;
        if (pos.glitching) {
            ctx.fillStyle = '#00ffff';
            // RGB split trail
            ctx.fillRect(pos.x - 3, pos.y, player.width, player.height);
            ctx.fillStyle = '#ff00ff';
            ctx.fillRect(pos.x + 3, pos.y, player.width, player.height);
        } else {
            ctx.fillStyle = '#ff0040';
            ctx.fillRect(pos.x, pos.y, player.width, player.height);
        }
    });
    ctx.globalAlpha = 1;

    // Player
    if (gameState === 'playing' || gameState === 'start') {
        if (player.glitching) {
            // Glitching player - RGB split, flickering
            const flicker = Math.random() > 0.2;
            if (flicker) {
                ctx.globalAlpha = 0.6;
                ctx.fillStyle = '#ff0040';
                ctx.fillRect(player.x - 2, player.y + 1, player.width, player.height);
                ctx.fillStyle = '#00ffff';
                ctx.fillRect(player.x + 2, player.y - 1, player.width, player.height);
                ctx.globalAlpha = 0.8;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(player.x, player.y, player.width, player.height);
                ctx.globalAlpha = 1;

                // Glitch border
                ctx.strokeStyle = '#00ffff';
                ctx.lineWidth = 2;
                ctx.shadowColor = '#00ffff';
                ctx.shadowBlur = 15;
                ctx.strokeRect(player.x, player.y, player.width, player.height);
                ctx.shadowBlur = 0;
            }
        } else {
            // Normal player
            ctx.fillStyle = '#ff0040';
            ctx.shadowColor = '#ff0040';
            ctx.shadowBlur = 8;
            ctx.fillRect(player.x, player.y, player.width, player.height);
            ctx.shadowBlur = 0;

            // Inner detail
            ctx.fillStyle = '#ff3366';
            ctx.fillRect(player.x + 4, player.y + 4, player.width - 8, 3);
            ctx.fillRect(player.x + 4, player.y + player.height - 7, player.width - 8, 3);

            // Eyes/visor
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(player.x + 6, player.y + 10, player.width - 12, 5);
            ctx.fillStyle = '#00ffff';
            ctx.fillRect(player.x + 8, player.y + 11, 4, 3);
            ctx.fillRect(player.x + player.width - 12, player.y + 11, 4, 3);

            // Edge
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.lineWidth = 1;
            ctx.strokeRect(player.x + 0.5, player.y + 0.5, player.width - 1, player.height - 1);
        }
    }

    // Particles
    particles.forEach(p => {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 5;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    });
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    // Glitch slice effect (screen tears)
    glitchSlices.forEach(slice => {
        const imageData = ctx.getImageData(0, slice.y, canvas.width, slice.height);
        ctx.putImageData(imageData, slice.offset, slice.y);
    });

    // Scanline overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.03)';
    for (let y = 0; y < canvas.height; y += 3) {
        ctx.fillRect(0, y, canvas.width, 1);
    }

    // Vignette
    const vignetteGrad = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, canvas.height * 0.3,
        canvas.width / 2, canvas.height / 2, canvas.height * 0.9
    );
    vignetteGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignetteGrad.addColorStop(1, 'rgba(0, 0, 0, 0.6)');
    ctx.fillStyle = vignetteGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Chromatic aberration on edges when glitching
    if (player.glitching) {
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.05;
        ctx.drawImage(canvas, -3, 0);
        ctx.drawImage(canvas, 3, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
    }

    ctx.restore();

    // Glitch bar color feedback
    if (player.glitchEnergy < 20) {
        glitchBar.style.background = 'linear-gradient(90deg, #ff0040, #ff3366)';
    } else {
        glitchBar.style.background = 'linear-gradient(90deg, #00ffff, #ff00ff)';
    }
}

// ============================================================
// GAME LOOP
// ============================================================
function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(gameLoop);
}

// Initialize player position
player.y = getGroundY() - player.height;

requestAnimationFrame((ts) => {
    lastTime = ts;
    gameLoop(ts);
});
