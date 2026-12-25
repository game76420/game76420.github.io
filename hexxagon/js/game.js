const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const statusDiv = document.getElementById('status');
const score1Div = document.getElementById('score1');
const score2Div = document.getElementById('score2');
const undoBtn = document.getElementById('undo-btn');
const resetBtn = document.getElementById('reset-btn');
const setupModal = document.getElementById('setup-modal');
const startBtn = document.getElementById('start-btn');
const modeRows = document.querySelectorAll('.mode-row');
const sideRuby = document.getElementById('side-ruby');
const sidePearl = document.getElementById('side-pearl');
let selectedMode = "pve";
let selectedSide = 1;

let R = 38;
const SX = 1.12, SY = 0.80; // tile stretch to match the original wide hexagons
let OFFSET_X = 450, OFFSET_Y = 350;
let board = {}, selected = null, turn = 1, history = [];
const holes = ["0,-1", "-1,1", "1,0"];
let animation = null;
let animationFrameId = null;
let aiTimer = null;
let gameMode = "pve";
let humanSide = 1;

// Shallow clone board for undo snapshots
function deepClone(b) {
    const n = {};
    for (let k in b) n[k] = b[k];
    return n;
}

function initBoard() {
    clearScheduledAi();
    updateBoardLayout();
    board = {};
    for (let q = -4; q <= 4; q++) {
        for (let r = Math.max(-4, -q-4); r <= Math.min(4, -q+4); r++) {
            let key = `${q},${r}`;
            board[key] = holes.includes(key) ? -1 : 0;
        }
    }
    // Initial piece placement
    board['0,-4']=2; board['4,-4']=1; board['4,0']=2; board['0,4']=1; board['-4,4']=2; board['-4,0']=1;
    turn = 1; history = []; selected = null;
    updateStatus();
    updateUndoButton();
    render();
    runAutoTurnIfNeeded();
}

function updateBoardLayout() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const scale = Math.min(1.6, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    R = Math.min(canvas.width / 16.3, canvas.height / 13.6);
    OFFSET_X = canvas.width / 2;
    OFFSET_Y = canvas.height / 2;
}

function showSetupMenu() {
    clearScheduledAi();
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }
    animation = null;
    selected = null;
    setupModal.classList.remove('hidden');
    document.body.classList.add('menu-open');
    render();
}

function updateUndoButton() {
    const canUndo = history.length > 0 && turn !== 0 && isHumanTurn() && !animation;
    undoBtn.classList.toggle('disabled', !canUndo);
}

undoBtn.onclick = () => {
    if (history.length > 0 && turn !== 0 && isHumanTurn() && !animation) {
        const prev = history.pop();
        board = prev.board;
        turn = prev.turn;
        selected = null;
        updateStatus();
        updateUndoButton();
        render();
    }
};

// --- Coordinate and click logic ---
function getDist(q1, r1, q2, r2) {
    return (Math.abs(q1 - q2) + Math.abs(q1 + r1 - q2 - r2) + Math.abs(r1 - r2)) / 2;
}

function hexToPixel(q, r) {
    return { x: R * 1.5 * q * SX + OFFSET_X, y: R * Math.sqrt(3) * (r + q/2) * SY + OFFSET_Y };
}

function pixelToHex(x, y) {
    let q = (2/3 * (x - OFFSET_X) / SX) / R;
    let r = (-1/3 * (x - OFFSET_X) / SX + Math.sqrt(3)/3 * (y - OFFSET_Y) / SY) / R;
    let s = -q-r;
    let rq = Math.round(q), rr = Math.round(r), rs = Math.round(s);
    if (Math.abs(rq - q) > Math.max(Math.abs(rr - r), Math.abs(rs - s))) rq = -rr-rs;
    else if (Math.abs(rr - r) > Math.abs(rs - s)) rr = -rq-rs;
    return { q: rq, r: rr };
}

function isPointInHex(px, py, cx, cy) {
    const dx = Math.abs(px - cx) / SX;
    const dy = Math.abs(py - cy) / SY;
    const hexR = R * 0.98;
    return dy <= Math.sqrt(3) * hexR / 2 && Math.sqrt(3) * dx + dy <= Math.sqrt(3) * hexR;
}

function getHexAtPixel(x, y) {
    for (const key in board) {
        const [q, r] = key.split(',').map(Number);
        const pos = hexToPixel(q, r);
        if (isPointInHex(x, y, pos.x, pos.y)) return { q, r };
    }
    return null;
}

function getMoveOutcome(b, fK, tK, p) {
    const nextBoard = applyMove(b, fK, tK, p);
    const [tq, tr] = tK.split(',').map(Number);
    const [fq, fr] = fK.split(',').map(Number);
    const isJump = getDist(fq, fr, tq, tr) === 2;
    const converted = [];
    const convertedFrom = {};
    const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]];
    for (const [dq, dr] of dirs) {
        const nK = `${tq + dq},${tr + dr}`;
        if (b[nK] > 0 && b[nK] !== p && nextBoard[nK] === p) {
            converted.push(nK);
            convertedFrom[nK] = b[nK];
        }
    }
    return { nextBoard, converted, convertedFrom, isJump };
}

function isHumanSide(side) {
    if (gameMode === "pvp") return true;
    if (gameMode === "aivai") return false;
    return side === humanSide;
}

function isHumanTurn() {
    return isHumanSide(turn);
}

function updateStatus() {
    if (turn === 0) return;
    if (gameMode === "pvp") statusDiv.innerText = turn === 1 ? "RUBIES' TURN" : "PEARLS' TURN";
    else if (isHumanTurn()) statusDiv.innerText = "YOUR TURN";
    else statusDiv.innerText = "COMPUTER THINKING...";
}

function clearScheduledAi() {
    if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
    }
}

function runAutoTurnIfNeeded() {
    clearScheduledAi();
    if (turn === 0 || animation || isHumanTurn()) return;
    updateStatus();
    aiTimer = setTimeout(() => aiTurn(turn), 220);
}

function startMoveAnimation({ fK, tK, p, isJump, converted, convertedFrom, onComplete }) {
    const from = fK.split(',').map(Number);
    const to = tK.split(',').map(Number);
    const fromPos = hexToPixel(from[0], from[1]);
    const toPos = hexToPixel(to[0], to[1]);
    animation = {
        start: performance.now(),
        duration: 360,
        fK,
        tK,
        p,
        isJump,
        converted,
        convertedFrom,
        fromPos,
        toPos,
        onComplete
    };
    tickAnimation();
}

function tickAnimation() {
    if (!animation) return;
    render();
    const elapsed = performance.now() - animation.start;
    if (elapsed < animation.duration) {
        animationFrameId = requestAnimationFrame(tickAnimation);
        return;
    }
    const done = animation;
    animation = null;
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }
    render();
    if (done.onComplete) done.onComplete();
}

// --- Rules and AI ---
function applyMove(b, fK, tK, p) {
    let nb = deepClone(b);
    let f = fK.split(',').map(Number), t = tK.split(',').map(Number);
    if (getDist(f[0], f[1], t[0], t[1]) === 2) nb[fK] = 0;
    nb[tK] = p;
    const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]];
    for (let d of dirs) {
        let nK = `${t[0]+d[0]},${t[1]+d[1]}`;
        if (nb[nK] > 0 && nb[nK] !== p) nb[nK] = p;
    }
    return nb;
}

function getAllMoves(b, p) {
    let moves = [];
    let keys = Object.keys(b), myP = [], empty = [];
    for (let k of keys) {
        if (b[k] === p) myP.push(k);
        else if (b[k] === 0) empty.push(k);
    }
    for (let fK of myP) {
        let [fq, fr] = fK.split(',').map(Number);
        for (let tK of empty) {
            let [tq, tr] = tK.split(',').map(Number);
            if (getDist(fq, fr, tq, tr) <= 2) moves.push({f: fK, t: tK});
        }
    }
    return moves;
}

function evaluate(b) {
    let s1 = 0, s2 = 0;
    for (let k in b) { if (b[k] === 1) s1++; else if (b[k] === 2) s2++; }
    return s2 - s1;
}

function evaluateForPlayer(b, p) {
    const score = evaluate(b);
    return p === 2 ? score : -score;
}

function alphabetaForPlayer(b, depth, alpha, beta, currentPlayer, aiPlayer) {
    if (depth === 0) return evaluateForPlayer(b, aiPlayer);
    let moves = getAllMoves(b, currentPlayer);
    if (moves.length === 0) return evaluateForPlayer(b, aiPlayer);
    if (currentPlayer === aiPlayer) {
        let v = -Infinity;
        for (let m of moves) {
            v = Math.max(v, alphabetaForPlayer(applyMove(b, m.f, m.t, currentPlayer), depth - 1, alpha, beta, 3 - currentPlayer, aiPlayer));
            alpha = Math.max(alpha, v); if (beta <= alpha) break;
        }
        return v;
    } else {
        let v = Infinity;
        for (let m of moves) {
            v = Math.min(v, alphabetaForPlayer(applyMove(b, m.f, m.t, currentPlayer), depth - 1, alpha, beta, 3 - currentPlayer, aiPlayer));
            beta = Math.min(beta, v); if (beta <= alpha) break;
        }
        return v;
    }
}

function aiTurn(side) {
    if (turn !== side || turn === 0 || animation) return;
    let moves = getAllMoves(board, side);
    if (moves.length === 0) { checkEnd(); return; }
    let bestMoves = [], maxV = -Infinity;
    for (let m of moves) {
        let v = alphabetaForPlayer(applyMove(board, m.f, m.t, side), 2, -Infinity, Infinity, 3 - side, side);
        if (v > maxV) { maxV = v; bestMoves = [m]; }
        else if (v === maxV) { bestMoves.push(m); }
    }
    let c = bestMoves[Math.floor(Math.random() * bestMoves.length)];
    const outcome = getMoveOutcome(board, c.f, c.t, side);
    if (window.HexSound) HexSound.move(outcome.converted.length);
    board = outcome.nextBoard;
    startMoveAnimation({
        fK: c.f,
        tK: c.t,
        p: side,
        isJump: outcome.isJump,
        converted: outcome.converted,
        convertedFrom: outcome.convertedFrom,
        onComplete: () => {
            turn = 3 - side;
            selected = null;
            updateStatus();
            updateUndoButton();
            render();
            checkEnd();
            runAutoTurnIfNeeded();
        }
    });
}

function checkEnd() {
    let p1m = getAllMoves(board, 1), p2m = getAllMoves(board, 2);
    if (p1m.length === 0 || p2m.length === 0) {
        let winner = p1m.length === 0 ? 2 : 1;
        for (let k in board) if (board[k] === 0) board[k] = winner;
        render();
        let s1 = 0, s2 = 0;
        for (let k in board) { if(board[k]===1) s1++; if(board[k]===2) s2++; }
        statusDiv.innerText = s1 > s2 ? "RUBIES WIN!" : (s2 > s1 ? "PEARLS WIN!" : "DRAW!");
        turn = 0;
        clearScheduledAi();
        updateUndoButton();
    }
}

// --- Rendering (visual remake: magenta bevelled tiles, ruby/pearl pieces) ---
const stars = [];
for (let i = 0; i < 90; i++) {
    const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    const t = Math.sin(i * 269.5 + 183.3) * 28001.8384;
    stars.push({ x: s - Math.floor(s), y: t - Math.floor(t), r: 0.6 + ((i * 37) % 10) / 6, a: 0.35 + ((i * 53) % 10) / 16 });
}
function hexPath(x, y, rad) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const a = Math.PI / 3 * i;
        const px = x + rad * SX * Math.cos(a), py = y + rad * SY * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
}
function drawTile(x, y, isSel, isValid) {
    // outer bevelled hexagon
    hexPath(x, y, R * 0.99);
    const g = ctx.createLinearGradient(x, y - R * SY, x, y + R * SY);
    if (isSel) { g.addColorStop(0, "#e83ae0"); g.addColorStop(0.55, "#c400c8"); g.addColorStop(1, "#8a0090"); }
    else { g.addColorStop(0, "#c800c2"); g.addColorStop(0.55, "#a800a8"); g.addColorStop(1, "#76007c"); }
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = "#4d004f"; ctx.lineWidth = Math.max(1.5, R * 0.045); ctx.stroke();
    // top bevel highlight
    ctx.beginPath();
    ctx.moveTo(x - R * 0.99 * SX, y);
    ctx.lineTo(x - R * 0.495 * SX, y - R * 0.857 * SY);
    ctx.lineTo(x + R * 0.495 * SX, y - R * 0.857 * SY);
    ctx.lineTo(x + R * 0.99 * SX, y);
    ctx.strokeStyle = "rgba(255,190,255,0.75)"; ctx.lineWidth = Math.max(1.2, R * 0.04); ctx.stroke();
    // sunken inner hexagon
    hexPath(x, y, R * 0.70);
    const ig = ctx.createLinearGradient(x, y - R * 0.6 * SY, x, y + R * 0.6 * SY);
    ig.addColorStop(0, "#7e0084"); ig.addColorStop(0.5, "#9c00a2"); ig.addColorStop(1, "#b800b4");
    ctx.fillStyle = ig; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - R * 0.70 * SX, y);
    ctx.lineTo(x - R * 0.35 * SX, y + R * 0.606 * SY);
    ctx.lineTo(x + R * 0.35 * SX, y + R * 0.606 * SY);
    ctx.lineTo(x + R * 0.70 * SX, y);
    ctx.strokeStyle = "rgba(255,170,255,0.55)"; ctx.lineWidth = Math.max(1, R * 0.032); ctx.stroke();
    if (isValid) {
        hexPath(x, y, R * 0.70);
        ctx.fillStyle = "rgba(255,235,255,0.34)"; ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, R * 0.11, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fill();
    }
    if (isSel) {
        hexPath(x, y, R * 0.99);
        ctx.strokeStyle = "#ffe600"; ctx.lineWidth = Math.max(2.5, R * 0.07);
        ctx.shadowColor = "rgba(255,0,220,0.9)"; ctx.shadowBlur = R * 0.35;
        ctx.stroke(); ctx.shadowBlur = 0;
    }
}
function drawRuby(x, y, s) {
    const rx = R * 0.62 * s, ry = R * 0.46 * s;
    ctx.beginPath(); ctx.ellipse(x + rx * 0.08, y + ry * 0.55, rx * 0.92, ry * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.38)"; ctx.fill();
    const pts = [[-0.52,-0.78],[0.52,-0.78],[1,-0.18],[0.78,0.62],[0.34,0.95],[-0.34,0.95],[-0.78,0.62],[-1,-0.18]];
    const path = (sc) => { ctx.beginPath(); pts.forEach(([px,py],i)=>{ const X=x+px*rx*sc, Y=y+py*ry*sc; i?ctx.lineTo(X,Y):ctx.moveTo(X,Y); }); ctx.closePath(); };
    const g = ctx.createRadialGradient(x - rx*0.25, y - ry*0.35, rx*0.1, x, y, rx*1.15);
    g.addColorStop(0, "#ff7a66"); g.addColorStop(0.35, "#f40000"); g.addColorStop(0.78, "#b80000"); g.addColorStop(1, "#7d0000");
    path(1); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = "rgba(90,0,0,0.65)"; ctx.lineWidth = Math.max(1, R*0.025); ctx.stroke();
    path(0.68); ctx.fillStyle = "rgba(255,42,30,0.5)"; ctx.fill();
    path(0.46); ctx.fillStyle = "#e80000"; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - rx*0.52, y - ry*0.78); ctx.lineTo(x - rx*0.2, y - ry*0.3);
    ctx.lineTo(x - rx*0.52, y - ry*0.18); ctx.lineTo(x - rx*0.78, y - ry*0.18);
    ctx.closePath(); ctx.fillStyle = "rgba(255,190,170,0.85)"; ctx.fill();
}
function drawPearl(x, y, s) {
    const r = R * 0.52 * s;
    ctx.beginPath(); ctx.ellipse(x + r*0.1, y + r*0.72, r*0.9, r*0.42, 0, 0, Math.PI*2);
    ctx.fillStyle = "rgba(0,0,0,0.38)"; ctx.fill();
    const g = ctx.createRadialGradient(x, y + r*0.28, r*0.08, x, y, r*1.05);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.38, "#fdfaff"); g.addColorStop(0.62, "#c9b8ff");
    g.addColorStop(0.82, "#5a6cff"); g.addColorStop(0.94, "#d400c8"); g.addColorStop(1, "#8a0090");
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1.6, R*0.045); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x - r*0.34, y - r*0.48, r*0.3, r*0.17, -0.42, 0, Math.PI*2);
    ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.fill();
    ctx.beginPath(); ctx.arc(x + r*0.3, y - r*0.62, r*0.1, 0, Math.PI*2);
    ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fill();
}
function drawPiece(x, y, val, s) { if (val === 1) drawRuby(x, y, s); else drawPearl(x, y, s); }
function drawArrow(x, y) {
    const w = R * 0.42, h = R * 0.52, bob = Math.sin(performance.now() / 260) * R * 0.07;
    const top = y - R * 1.28 * SY + bob;
    ctx.beginPath();
    ctx.moveTo(x, top); ctx.lineTo(x + w, top + h * 0.55); ctx.lineTo(x + w * 0.42, top + h * 0.55);
    ctx.lineTo(x + w * 0.42, top + h); ctx.lineTo(x - w * 0.42, top + h);
    ctx.lineTo(x - w * 0.42, top + h * 0.55); ctx.lineTo(x - w, top + h * 0.55);
    ctx.closePath();
    ctx.fillStyle = "#f43a00"; ctx.fill();
    ctx.strokeStyle = "#ffb300"; ctx.lineWidth = Math.max(1.6, R * 0.045); ctx.stroke();
}
let arrowTimer = null;
function ensureArrowTick() {
    if (arrowTimer) return;
    arrowTimer = setInterval(() => {
        if (!setupModal.classList.contains('hidden') || animation || turn === 0) return;
        render();
    }, 90);
}

function render() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const st of stars) {
        ctx.globalAlpha = st.a;
        ctx.beginPath(); ctx.arc(st.x * canvas.width, st.y * canvas.height, st.r * (canvas.width / 1280 + 0.4), 0, Math.PI * 2);
        ctx.fillStyle = "#fff"; ctx.fill();
    }
    ctx.globalAlpha = 1;
    let c1 = 0, c2 = 0;
    const animProgress = animation ? Math.min(1, (performance.now() - animation.start) / animation.duration) : 1;
    const animTarget = animation ? animation.tK : null;
    for (let k in board) {
        let [q, r] = k.split(',').map(Number);
        let { x, y } = hexToPixel(q, r);
        let val = board[k];
        let isSel = selected && selected.q === q && selected.r === r;
        if (val === -1) { hexPath(x, y, R * 1.0); ctx.fillStyle = "#000"; ctx.fill(); continue; }
        const distSel = selected ? getDist(selected.q, selected.r, q, r) : 99;
        const isValid = !!(selected && val === 0 && distSel <= 2);
        drawTile(x, y, isSel, false);
        if (isValid) {
            hexPath(x, y, R * 0.99);
            ctx.strokeStyle = distSel === 1 ? "#00e600" : "#ffe600";
            ctx.lineWidth = Math.max(3, R * 0.075); ctx.stroke();
        }
        if (val > 0) {
            if (val === 1) c1++; else c2++;
            const hideTargetPiece = animation && animTarget === k && animProgress < 0.85;
            if (!hideTargetPiece) {
                let drawVal = val;
                if (animation && animation.convertedFrom && animation.convertedFrom[k] && animProgress < 0.7) {
                    drawVal = animation.convertedFrom[k];
                }
                drawPiece(x, y, drawVal, isSel ? 1.08 : 1);
            }
        }
    }
    if (animation) {
        const t = animProgress;
        const mx = animation.fromPos.x + (animation.toPos.x - animation.fromPos.x) * t;
        const my = animation.fromPos.y + (animation.toPos.y - animation.fromPos.y) * t - Math.sin(t * Math.PI) * (animation.isJump ? R * 0.55 : R * 0.26);
        ctx.beginPath();
        ctx.arc(animation.toPos.x, animation.toPos.y, R * (animation.isJump ? 0.85 : 0.7), 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,235,255,0.20)"; ctx.fill();
        drawPiece(mx, my, animation.p, 0.92);
        if (animation.converted.length > 0 && t >= 0.7) {
            const infectT = (t - 0.7) / 0.3;
            for (const key of animation.converted) {
                const [cq, cr] = key.split(',').map(Number);
                const pos = hexToPixel(cq, cr);
                const pulse = 1 + 0.3 * Math.sin(infectT * Math.PI * 3);
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, R * 0.62 * pulse, 0, Math.PI * 2);
                ctx.strokeStyle = "#ffffff";
                ctx.globalAlpha = 0.55 * (1 - infectT * 0.2);
                ctx.lineWidth = Math.max(2, R * 0.07); ctx.stroke();
                ctx.globalAlpha = 1;
            }
        }
    } else if (turn !== 0 && setupModal.classList.contains('hidden')) {
        if (isHumanTurn()) {
        ensureArrowTick();
        if (selected) { const p = hexToPixel(selected.q, selected.r); drawArrow(p.x, p.y); }
        else if (history.length === 0) {
            const hint = turn === 1 ? '0,4' : '0,-4';
            if (board[hint] === turn) {
                const [q, r] = hint.split(',').map(Number);
                const p = hexToPixel(q, r); drawArrow(p.x, p.y);
            }
        }
        }
    }
    if (turn !== 0 && !isHumanTurn() && gameMode !== "pvp" && setupModal.classList.contains('hidden')) {
        const bx = canvas.width * 0.135, by = canvas.height * 0.13, br = Math.min(canvas.width, canvas.height) * 0.052;
        const glow = ctx.createRadialGradient(bx, by, br * 0.2, bx, by, br * 1.9);
        glow.addColorStop(0, "rgba(60,80,255,0.85)"); glow.addColorStop(1, "rgba(60,80,255,0)");
        ctx.beginPath(); ctx.arc(bx, by, br * 1.9, 0, Math.PI * 2); ctx.fillStyle = glow; ctx.fill();
        ctx.beginPath(); ctx.arc(bx, by - br * 0.25, br * 0.78, 0, Math.PI * 2);
        ctx.fillStyle = "#fff59d"; ctx.fill();
        ctx.strokeStyle = "#f9a825"; ctx.lineWidth = Math.max(2, br * 0.09); ctx.stroke();
        ctx.fillStyle = "#8d5a2b";
        ctx.fillRect(bx - br * 0.34, by + br * 0.42, br * 0.68, br * 0.52);
        ctx.strokeStyle = "#5d3a17"; ctx.strokeRect(bx - br * 0.34, by + br * 0.42, br * 0.68, br * 0.52);
    }
    score1Div.innerText = c1; score2Div.innerText = c2;
}

canvas.onpointerdown = (e) => {
    if (e.pointerType === "touch") e.preventDefault();
    if (turn === 0 || animation || !isHumanTurn()) return;
    let rect = canvas.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) * (canvas.width / rect.width);
    const clickY = (e.clientY - rect.top) * (canvas.height / rect.height);
    const clickedHex = getHexAtPixel(clickX, clickY);
    if (!clickedHex) {
        selected = null;
        render();
        return;
    }
    let { q, r } = clickedHex;
    let key = `${q},${r}`;

    if (board[key] === turn) {
        selected = { q, r };
        if (window.HexSound) HexSound.select();
    } else if (selected && board[key] === 0 && getDist(selected.q, selected.r, q, r) <= 2) {
        history.push({ board: deepClone(board), turn });
        const fromKey = `${selected.q},${selected.r}`;
        const currentSide = turn;
        const outcome = getMoveOutcome(board, fromKey, key, currentSide);
        if (window.HexSound) HexSound.move(outcome.converted.length);
        board = outcome.nextBoard;
        selected = null;
        turn = 3 - currentSide;
        updateStatus();
        updateUndoButton();
        startMoveAnimation({
            fK: fromKey,
            tK: key,
            p: currentSide,
            isJump: outcome.isJump,
            converted: outcome.converted,
            convertedFrom: outcome.convertedFrom,
            onComplete: () => {
                render();
                checkEnd();
                runAutoTurnIfNeeded();
            }
        });
        return;
    } else { selected = null; }
    render();
};

resetBtn.onclick = () => {
    showSetupMenu();
};

function refreshMenuSelection() {
    modeRows.forEach(row => row.classList.toggle('selected', row.dataset.mode === selectedMode));
    sideRuby.classList.toggle('selected', selectedSide === 1);
    sidePearl.classList.toggle('selected', selectedSide === 2);
    document.body.dataset.mode = selectedMode;
}
modeRows.forEach(row => { row.onclick = () => { selectedMode = row.dataset.mode; refreshMenuSelection(); }; });
sideRuby.onclick = () => { if (selectedMode === "pve") { selectedSide = 1; refreshMenuSelection(); } };
sidePearl.onclick = () => { if (selectedMode === "pve") { selectedSide = 2; refreshMenuSelection(); } };

startBtn.onclick = () => {
    gameMode = selectedMode;
    humanSide = selectedSide;
    setupModal.classList.add('hidden');
    document.body.classList.remove('menu-open');
    initBoard();
};

refreshMenuSelection();
updateBoardLayout();
render();
window.addEventListener('resize', () => {
    updateBoardLayout();
    render();
});

const soundToggle = document.getElementById('sound-toggle');
if (soundToggle) soundToggle.onclick = () => {
    const muted = window.HexSound ? HexSound.toggle() : false;
    soundToggle.querySelector('.sound-waves').style.display = muted ? 'none' : '';
    soundToggle.querySelector('.sound-slash').style.display = muted ? '' : 'none';
};
