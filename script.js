/**
 * ============================================
 * XADREZ NO ZOOLÓGICO - MOTOR PRINCIPAL
 * Jogo de xadrez educativo com mini-games
 * Corrigido: bugs de transição e cleanup
 * ============================================
 */

// ============================================
// MÁQUINA DE ESTADOS (STATE MACHINE)
// ============================================

const GameState = {
    START_SCREEN: 'START_SCREEN',
    BOARD: 'BOARD',
    MINIGAME: 'MINIGAME',
    RESULT: 'RESULT',
    GAME_OVER: 'GAME_OVER',
    TUTORIAL: 'TUTORIAL'
};

let currentState = GameState.START_SCREEN;
let gameLocked = false;
let gameMode = 'bot'; // 'bot' or '1v1'
let boardFlipped = false; // Camera flip state

function transitionTo(newState) {
    const prev = currentState;
    currentState = newState;
    console.log(`Estado: ${prev} → ${currentState}`);
}

// ============================================
// CONFIGURAÇÕES DO JOGO
// ============================================

const CONFIG = {
    BOT_THINK_TIME: 800,
    MINIGAME_TIMEOUT: 30000,
    TRANSITION_DURATION: 1200
};

// ============================================
// DADOS DAS PEÇAS (INSETOS = BRANCAS, FELINOS = PRETAS)
// ============================================

const PIECE_DATA = {
    king:   { name: 'REI',    whiteEmoji: '🦗', blackEmoji: '🦁', whiteName: 'Grilo',     blackName: 'Leão',     whiteImg: 'grilo.png',         blackImg: 'leao.png' },
    queen:  { name: 'RAINHA', whiteEmoji: '🐞', blackEmoji: '🐯', whiteName: 'Joaninha',  blackName: 'Tigre',    whiteImg: 'joaninha.png',     blackImg: 'tigre.png' },
    rook:   { name: 'TORRE',  whiteEmoji: '🐝', blackEmoji: '🐆', whiteName: 'Abelha',    blackName: 'Pantera',  whiteImg: 'abelha.png',       blackImg: 'pantera-negra.png' },
    bishop: { name: 'BISPO',  whiteEmoji: '🦋', blackEmoji: '🐈', whiteName: 'Borboleta', blackName: 'Onça',     whiteImg: 'borboleta.png',    blackImg: 'onça.png' },
    knight: { name: 'CAVALO', whiteEmoji: '🕷️', blackEmoji: '🐈', whiteName: 'Aranha',    blackName: 'Guepardo', whiteImg: 'aranha.png',       blackImg: 'guepardo.png' },
    pawn:   { name: 'PEÃO',   whiteEmoji: '🐜', blackEmoji: '🐱', whiteName: 'Formiga',   blackName: 'Gato',     whiteImg: 'formiga.png',      blackImg: 'gato.png' }
};

/**
 * Get the emoji for a piece based on color
 */
function getPieceEmoji(piece) {
    const data = PIECE_DATA[piece.type];
    return piece.color === 'white' ? data.whiteEmoji : data.blackEmoji;
}

function getPieceAnimal(piece) {
    const data = PIECE_DATA[piece.type];
    return piece.color === 'white' ? data.whiteName : data.blackName;
}

/**
 * Get image path for a piece (both colors now have custom images)
 */
function getPieceImage(piece) {
    const data = PIECE_DATA[piece.type];
    return piece.color === 'white' ? data.whiteImg : data.blackImg;
}

// ============================================
// ESTADO DO JOGO DE XADREZ
// ============================================

let chessState = {
    board: [],
    currentTurn: 'white',
    selectedPiece: null,
    validMoves: [],
    playerScore: 0,
    botScore: 0,
    capturedByPlayer: [],
    capturedByBot: [],
    gameActive: false
};

/**
 * Inicializa o tabuleiro de xadrez
 */
function initializeBoard() {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));
    
    const backRow = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
    for (let col = 0; col < 8; col++) {
        board[0][col] = { type: backRow[col], color: 'black', hasMoved: false };
        board[1][col] = { type: 'pawn', color: 'black', hasMoved: false };
        board[6][col] = { type: 'pawn', color: 'white', hasMoved: false };
        board[7][col] = { type: backRow[col], color: 'white', hasMoved: false };
    }
    
    return board;
}

function startChessGame(mode = 'bot') {
    gameMode = mode;
    chessState.board = initializeBoard();
    chessState.currentTurn = 'white';
    chessState.selectedPiece = null;
    chessState.validMoves = [];
    chessState.playerScore = 0;
    chessState.botScore = 0;
    chessState.capturedByPlayer = [];
    chessState.capturedByBot = [];
    chessState.gameActive = true;
    gameLocked = false;
    boardFlipped = false;
    
    // Update HUD names based on mode
    if (gameMode === '1v1') {
        document.getElementById('hudNameP1').textContent = 'Insetos 🐜';
        document.getElementById('hudNameP2').textContent = 'Felinos 🐆';
        document.getElementById('hudAvatarP1').textContent = '🐜';
        document.getElementById('hudAvatarP2').textContent = '🐆';
    } else {
        document.getElementById('hudNameP1').textContent = 'Você 🎮';
        document.getElementById('hudNameP2').textContent = 'Bot 🤖';
        document.getElementById('hudAvatarP1').textContent = '🐜';
        document.getElementById('hudAvatarP2').textContent = '🐆';
    }
    
    // Reset board orientation (boardFlipped already set to false above)
    
    updateScoreDisplay();
    renderBoard();
    showScreen('chessBoard');
    transitionTo(GameState.BOARD);
    showHintMessage(gameMode === '1v1' ? '🐜 Insetos começam!' : 'Clique em uma peça branca! 🎮');
}

// ============================================
// RENDERIZAÇÃO DO TABULEIRO
// ============================================

function renderBoard() {
    const boardElement = document.getElementById('board');
    boardElement.innerHTML = '';
    
    // Compute check status once per render
    const currentColor = chessState.currentTurn;
    const kingInCheck = isKingInCheck(currentColor);
    
    // When board is flipped for black's perspective, render in reverse order
    // so that black's pieces appear at the bottom visually
    for (let displayRow = 0; displayRow < 8; displayRow++) {
        for (let displayCol = 0; displayCol < 8; displayCol++) {
            let actualRow = boardFlipped ? (7 - displayRow) : displayRow;
            let actualCol = boardFlipped ? (7 - displayCol) : displayCol;
            
            const cell = createCellElement(actualRow, actualCol, kingInCheck);
            boardElement.appendChild(cell);
        }
    }
    
    updateTurnIndicator();
    updateCapturedDisplay();
}

function createCellElement(row, col, kingInCheck = false) {
    const cell = document.createElement('div');
    cell.className = `cell ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
    cell.dataset.row = row;
    cell.dataset.col = col;
    
    const piece = chessState.board[row][col];
    if (piece) {
        cell.appendChild(createPieceElement(piece));
        
        // Visual check indicator: king in check glows red
        if (kingInCheck && piece.type === 'king' && piece.color === chessState.currentTurn) {
            cell.classList.add('in-check');
        }
    }
    
    if (chessState.validMoves.some(m => m.row === row && m.col === col)) {
        cell.classList.add(piece ? 'valid-capture' : 'valid-move');
    }
    
    if (chessState.selectedPiece && 
        chessState.selectedPiece.row === row && 
        chessState.selectedPiece.col === col) {
        cell.classList.add('selected');
    }
    
    cell.addEventListener('click', () => handleCellClick(row, col));
    return cell;
}

function createPieceElement(piece) {
    const data = PIECE_DATA[piece.type];
    const el = document.createElement('div');
    el.className = `piece ${piece.color} ${piece.type}`;
    
    const top = document.createElement('div');
    top.className = 'piece-top';
    
    // Black pieces use custom images, white pieces use emojis
    const imgPath = getPieceImage(piece);
    if (imgPath) {
        const img = document.createElement('img');
        img.src = imgPath;
        img.alt = getPieceAnimal(piece);
        img.className = 'piece-img';
        img.draggable = false;
        top.appendChild(img);
    } else {
        top.textContent = getPieceEmoji(piece);
    }
    
    const base = document.createElement('div');
    base.className = 'piece-base';
    base.textContent = data.name;
    
    el.appendChild(top);
    el.appendChild(base);
    return el;
}

// ============================================
// LÓGICA DE INTERAÇÃO DO JOGADOR
// ============================================

function handleCellClick(row, col) {
    if (gameLocked || !chessState.gameActive || currentState !== GameState.BOARD) return;
    
    // In bot mode, only white can click; in 1v1, both colors can click on their turn
    if (gameMode === 'bot' && chessState.currentTurn !== 'white') return;
    
    const piece = chessState.board[row][col];
    
    if (chessState.selectedPiece) {
        const validMove = chessState.validMoves.find(m => m.row === row && m.col === col);
        
        if (validMove) {
            executeMove(chessState.selectedPiece, { row, col });
            return;
        }
        
        if (piece && piece.color === chessState.currentTurn) {
            selectPiece(row, col);
            return;
        }
        
        deselectPiece();
        return;
    }
    
    if (piece && piece.color === chessState.currentTurn) {
        selectPiece(row, col);
    }
}

function selectPiece(row, col) {
    chessState.selectedPiece = { row, col };
    chessState.validMoves = getValidMoves(row, col);
    renderBoard();
    
    const piece = chessState.board[row][col];
    showHintMessage(`${getPieceEmoji(piece)} ${getPieceAnimal(piece)}!`);
}

function deselectPiece() {
    chessState.selectedPiece = null;
    chessState.validMoves = [];
    renderBoard();
}

function executeMove(from, to) {
    const piece = chessState.board[from.row][from.col];
    const targetPiece = chessState.board[to.row][to.col];
    
    if (targetPiece) {
        startCaptureMinigame(piece, targetPiece, from, to);
    } else {
        performMove(from, to);
    }
}

function performMove(from, to) {
    const piece = chessState.board[from.row][from.col];
    chessState.board[to.row][to.col] = piece;
    chessState.board[from.row][from.col] = null;
    piece.hasMoved = true;
    
    chessState.selectedPiece = null;
    chessState.validMoves = [];
    
    renderBoard();
    
    // Check for checkmate after the move
    const nextColor = chessState.currentTurn === 'white' ? 'black' : 'white';
    if (isCheckmate(nextColor)) {
        const winnerColor = chessState.currentTurn;
        const winnerName = getColorName(winnerColor);
        showHintMessage(`👑 Xeque-mate! ${winnerName} venceram!`);
        setTimeout(() => endGame(winnerColor === 'white'), 2000);
        return;
    }
    
    // Show check warning
    if (isKingInCheck(nextColor)) {
        const checkName = getColorName(nextColor);
        showHintMessage(`⚠️ Xeque! ${checkName} em perigo!`);
    }
    
    switchTurn();
}

function switchTurn() {
    chessState.currentTurn = chessState.currentTurn === 'white' ? 'black' : 'white';
    updateTurnIndicator();
    
    if (gameMode === '1v1') {
        // 1v1 mode: show turn pass overlay and flip board
        showTurnPassOverlay();
    } else if (chessState.currentTurn === 'black' && chessState.gameActive) {
        // Bot mode: bot plays
        gameLocked = true;
        setTimeout(() => {
            gameLocked = false;
            botMove();
        }, CONFIG.BOT_THINK_TIME);
    }
}

/**
 * Shows the turn pass overlay in 1v1 mode
 */
function showTurnPassOverlay() {
    const overlay = document.getElementById('turnPassOverlay');
    const icon = document.getElementById('passIcon');
    const player = document.getElementById('passPlayer');
    
    if (chessState.currentTurn === 'white') {
        icon.textContent = '🐜';
        player.textContent = 'Insetos';
    } else {
        icon.textContent = '🐆';
        player.textContent = 'Felinos';
    }
    
    overlay.classList.add('active');
    gameLocked = true;
}

/**
 * Flip the board (camera button or 1v1 turn change)
 */
function flipBoard() {
    boardFlipped = !boardFlipped;
    
    // Re-render board with correct row order for the new perspective
    renderBoard();
    
    // Update coordinate labels
    updateCoordLabels();
}

function updateCoordLabels() {
    const topCoords = document.getElementById('coordsTop');
    const leftCoords = document.getElementById('coordsLeft');
    
    if (boardFlipped) {
        topCoords.innerHTML = '<span>h</span><span>g</span><span>f</span><span>e</span><span>d</span><span>c</span><span>b</span><span>a</span>';
        leftCoords.innerHTML = '<span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span>';
    } else {
        topCoords.innerHTML = '<span>a</span><span>b</span><span>c</span><span>d</span><span>e</span><span>f</span><span>g</span><span>h</span>';
        leftCoords.innerHTML = '<span>8</span><span>7</span><span>6</span><span>5</span><span>4</span><span>3</span><span>2</span><span>1</span>';
    }
}

function updateTurnIndicator() {
    const badge = document.getElementById('turnBadge');
    const text = document.getElementById('turnText');
    
    if (gameMode === '1v1') {
        if (chessState.currentTurn === 'white') {
            text.textContent = '🐜 Insetos';
            badge.style.background = 'var(--primary-green)';
        } else {
            text.textContent = '🐆 Felinos';
            badge.style.background = 'var(--soft-orange)';
        }
    } else {
        if (chessState.currentTurn === 'white') {
            text.textContent = 'Sua vez! 🎮';
            badge.style.background = 'var(--primary-green)';
        } else {
            text.textContent = 'Bot 🤖';
            badge.style.background = 'var(--soft-orange)';
        }
    }
}

function updateScoreDisplay() {
    document.getElementById('playerScore').textContent = chessState.playerScore;
    document.getElementById('botScore').textContent = chessState.botScore;
}

function updateCapturedDisplay() {
    const display = document.getElementById('capturedDisplay');
    if (!display) return;
    if (gameMode === '1v1') {
        // In 1v1, show captured pieces for both sides
        const pCaptured = chessState.capturedByPlayer.map(t => getPieceEmoji({ type: t, color: 'black' })).join('');
        const bCaptured = chessState.capturedByBot.map(t => getPieceEmoji({ type: t, color: 'white' })).join('');
        display.innerHTML = `<div>🐜:${pCaptured || '-'} | 🐆:${bCaptured || '-'}</div>`;
    } else {
        const emojis = chessState.capturedByPlayer.map(t => getPieceEmoji({ type: t, color: 'black' })).join('');
        display.textContent = emojis;
    }
}

// ============================================
// SISTEMA DE DICAS E ACESSIBILIDADE
// ============================================

let hintTimeout = null;

function showHintMessage(message, duration = 2000) {
    const overlay = document.getElementById('hintOverlay');
    if (!overlay) return;
    
    // Remove hints anteriores
    overlay.innerHTML = '';
    if (hintTimeout) clearTimeout(hintTimeout);
    
    const hintDiv = document.createElement('div');
    hintDiv.className = 'hint-message';
    hintDiv.textContent = message;
    overlay.appendChild(hintDiv);
    
    hintTimeout = setTimeout(() => {
        hintDiv.remove();
    }, duration);
}

// ============================================
// NAVEGAÇÃO ENTRE TELAS
// ============================================

function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.getElementById(screenId);
    if (target) target.classList.add('active');
}

function showTransition(message, duration = CONFIG.TRANSITION_DURATION) {
    const overlay = document.getElementById('transitionOverlay');
    overlay.innerHTML = `<div class="hint-message">${message}</div>`;
    overlay.classList.add('active');
    
    return new Promise(resolve => {
        setTimeout(() => {
            overlay.classList.remove('active');
            resolve();
        }, duration);
    });
}

// ============================================
// INICIALIZAÇÃO
// ============================================

function initializeEventListeners() {
    // Start buttons
    document.getElementById('startBtn').addEventListener('click', () => startChessGame('bot'));
    document.getElementById('start1v1Btn').addEventListener('click', () => startChessGame('1v1'));
    
    // Tutorial
    document.getElementById('howToPlayBtn').addEventListener('click', openTutorial);
    document.getElementById('tutorialBackBtn').addEventListener('click', () => {
        showScreen('startScreen');
        transitionTo(GameState.START_SCREEN);
    });
    document.getElementById('tutorialPrevBtn').addEventListener('click', tutorialPrev);
    document.getElementById('tutorialNextBtn').addEventListener('click', tutorialNext);
    
    // Game buttons
    document.getElementById('hintBtn').addEventListener('click', showHint);
    document.getElementById('cameraBtn').addEventListener('click', flipBoard);
    
    // Zoom controls
    let zoomLevel = 1;
    const wrapper = document.querySelector('.board-wrapper');
    
    document.getElementById('zoomInBtn').addEventListener('click', () => {
        if (zoomLevel < 4) {
            zoomLevel++;
            wrapper.className = 'board-wrapper zoom-' + zoomLevel;
        }
    });
    
    document.getElementById('zoomOutBtn').addEventListener('click', () => {
        if (zoomLevel > 1) {
            zoomLevel--;
            wrapper.className = 'board-wrapper zoom-' + zoomLevel;
        }
    });
    
    document.getElementById('backBtn').addEventListener('click', () => {
        if (confirm('Voltar ao menu?')) {
            chessState.gameActive = false;
            gameLocked = false;
            showScreen('startScreen');
            transitionTo(GameState.START_SCREEN);
        }
    });
    
    // 1v1 turn pass overlay
    document.getElementById('passReadyBtn').addEventListener('click', () => {
        const overlay = document.getElementById('turnPassOverlay');
        overlay.classList.remove('active');
        
        // Flip board for the new player
        flipBoard();
        
        gameLocked = false;
        renderBoard();
        updateTurnIndicator();
        
        if (chessState.currentTurn === 'white') {
            showHintMessage('🐜 Vez dos Insetos!');
        } else {
            showHintMessage('🐆 Vez dos Felinos!');
        }
    });
}

function showHint() {
    if (gameMode === 'bot' && chessState.currentTurn !== 'white') {
        showHintMessage('Espere sua vez! 😊');
        return;
    }
    if (!chessState.gameActive) return;
    
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = chessState.board[row][col];
            if (piece && piece.color === chessState.currentTurn) {
                const moves = getValidMoves(row, col);
                if (moves.length > 0) {
                    selectPiece(row, col);
                    showHintMessage(`💡 Tente o ${getPieceAnimal(piece)}!`);
                    return;
                }
            }
        }
    }
    showHintMessage('Nenhuma jogada disponível! 😅');
}

// ============================================
// TUTORIAL (COMO JOGAR) - VISUAL E SEM TEXTO
// ============================================

const TUTORIAL_PAGES = [
    {
        type: 'pawn',
        moves: [
            { row: 1, col: 2 }, { row: 2, col: 2 }
        ],
        piecePos: { row: 3, col: 2 }
    },
    {
        type: 'rook',
        moves: [
            { row: 0, col: 2 }, { row: 1, col: 2 }, { row: 3, col: 2 }, { row: 4, col: 2 },
            { row: 2, col: 0 }, { row: 2, col: 1 }, { row: 2, col: 3 }, { row: 2, col: 4 }
        ],
        piecePos: { row: 2, col: 2 }
    },
    {
        type: 'bishop',
        moves: [
            { row: 0, col: 0 }, { row: 1, col: 1 }, { row: 3, col: 3 }, { row: 4, col: 4 },
            { row: 0, col: 4 }, { row: 1, col: 3 }, { row: 3, col: 1 }, { row: 4, col: 0 }
        ],
        piecePos: { row: 2, col: 2 }
    },
    {
        type: 'knight',
        moves: [
            { row: 0, col: 1 }, { row: 0, col: 3 }, { row: 1, col: 0 }, { row: 1, col: 4 },
            { row: 3, col: 0 }, { row: 3, col: 4 }, { row: 4, col: 1 }, { row: 4, col: 3 }
        ],
        piecePos: { row: 2, col: 2 }
    },
    {
        type: 'queen',
        moves: [
            { row: 0, col: 2 }, { row: 1, col: 2 }, { row: 3, col: 2 }, { row: 4, col: 2 },
            { row: 2, col: 0 }, { row: 2, col: 1 }, { row: 2, col: 3 }, { row: 2, col: 4 },
            { row: 0, col: 0 }, { row: 1, col: 1 }, { row: 3, col: 3 }, { row: 4, col: 4 },
            { row: 0, col: 4 }, { row: 1, col: 3 }, { row: 3, col: 1 }, { row: 4, col: 0 }
        ],
        piecePos: { row: 2, col: 2 }
    },
    {
        type: 'king',
        moves: [
            { row: 1, col: 1 }, { row: 1, col: 2 }, { row: 1, col: 3 },
            { row: 2, col: 1 }, { row: 2, col: 3 },
            { row: 3, col: 1 }, { row: 3, col: 2 }, { row: 3, col: 3 }
        ],
        piecePos: { row: 2, col: 2 }
    }
];

let tutorialPage = 0;
let tutorialAnimInterval = null;
let tutorialAnimating = false;

function openTutorial() {
    tutorialPage = 0;
    tutorialAnimating = false;
    renderTutorialPage();
    showScreen('tutorialScreen');
    transitionTo(GameState.TUTORIAL);
}

function renderTutorialPage() {
    const page = TUTORIAL_PAGES[tutorialPage];
    const piecesEl = document.getElementById('tutorialPieces');
    const boardEl = document.getElementById('tutorialBoard');
    const dotsEl = document.getElementById('tutorialDots');
    const prevBtn = document.getElementById('tutorialPrevBtn');
    const nextBtn = document.getElementById('tutorialNextBtn');
    const playBtn = document.getElementById('tutorialPlayBtn');
    
    // Stop any running animation
    stopTutorialAnimation();
    
    // Update nav
    prevBtn.disabled = tutorialPage === 0;
    nextBtn.textContent = tutorialPage === 5 ? '✅' : '▶️';
    
    // Render dots navigation
    dotsEl.innerHTML = '';
    for (let i = 0; i < 6; i++) {
        const dot = document.createElement('div');
        dot.className = `tutorial-dot ${i === tutorialPage ? 'active' : ''}`;
        dot.onclick = () => { tutorialPage = i; renderTutorialPage(); };
        dotsEl.appendChild(dot);
    }
    
    // Render piece cards (images, no text)
    const types = ['pawn', 'rook', 'bishop', 'knight', 'queen', 'king'];
    piecesEl.innerHTML = '';
    types.forEach((type, i) => {
        const data = PIECE_DATA[type];
        const card = document.createElement('div');
        card.className = `tutorial-piece-card ${i === tutorialPage ? 'active' : ''}`;
        
        const whiteImg = document.createElement('img');
        whiteImg.src = data.whiteImg;
        whiteImg.alt = '';
        whiteImg.className = 'tutorial-card-img';
        card.appendChild(whiteImg);
        
        card.onclick = () => {
            tutorialPage = i;
            renderTutorialPage();
        };
        piecesEl.appendChild(card);
    });
    
    // Render mini 5x5 board
    boardEl.innerHTML = '';
    for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
            const cell = document.createElement('div');
            cell.className = `t-cell ${(r + c) % 2 === 0 ? 't-light' : 't-dark'}`;
            cell.dataset.row = r;
            cell.dataset.col = c;
            
            // Check if this is the piece position
            if (page.piecePos.row === r && page.piecePos.col === c) {
                cell.classList.add('t-piece');
                const img = document.createElement('img');
                img.src = PIECE_DATA[page.type].whiteImg;
                img.alt = '';
                img.className = 't-piece-img';
                cell.appendChild(img);
            }
            
            // Check if this is a valid move
            if (page.moves.some(m => m.row === r && m.col === c)) {
                cell.classList.add('t-highlight');
                const dot = document.createElement('span');
                dot.className = 't-move-dot';
                cell.appendChild(dot);
            }
            
            // Click on highlighted cell to animate piece moving there
            cell.onclick = () => {
                if (page.moves.some(m => m.row === r && m.col === c)) {
                    animatePieceToCell(r, c, page);
                }
            };
            
            boardEl.appendChild(cell);
        }
    }
    
    // Play button triggers auto-animation through all moves
    playBtn.onclick = () => playAllMoves(page);
}

function animatePieceToCell(targetRow, targetCol, page) {
    const boardEl = document.getElementById('tutorialBoard');
    const cells = boardEl.querySelectorAll('.t-cell');
    
    // Find piece cell and target cell
    let pieceCell = null;
    let targetCell = null;
    cells.forEach(cell => {
        if (cell.dataset.row == page.piecePos.row && cell.dataset.col == page.piecePos.col) {
            pieceCell = cell;
        }
        if (cell.dataset.row == targetRow && cell.dataset.col == targetCol) {
            targetCell = cell;
        }
    });
    
    if (!pieceCell || !targetCell) return;
    
    // Clear old piece position
    pieceCell.classList.remove('t-piece');
    pieceCell.innerHTML = '';
    
    // Move piece to target
    targetCell.classList.add('t-piece', 't-arrived');
    targetCell.classList.remove('t-highlight');
    const dot = targetCell.querySelector('.t-move-dot');
    if (dot) dot.remove();
    const img = document.createElement('img');
    img.src = PIECE_DATA[page.type].whiteImg;
    img.alt = '';
    img.className = 't-piece-img';
    targetCell.appendChild(img);
    
    // After a moment, reset
    setTimeout(() => {
        targetCell.classList.remove('t-arrived');
        renderTutorialPage();
    }, 800);
}

function playAllMoves(page) {
    stopTutorialAnimation();
    tutorialAnimating = true;
    let moveIndex = 0;
    const playBtn = document.getElementById('tutorialPlayBtn');
    playBtn.textContent = '⏸️';
    playBtn.onclick = () => {
        stopTutorialAnimation();
        playBtn.textContent = '▶️';
        playBtn.onclick = () => playAllMoves(page);
        renderTutorialPage();
    };
    
    function playNext() {
        if (moveIndex >= page.moves.length || !tutorialAnimating) {
            stopTutorialAnimation();
            playBtn.textContent = '▶️';
            playBtn.onclick = () => playAllMoves(page);
            renderTutorialPage();
            return;
        }
        
        const move = page.moves[moveIndex];
        const boardEl = document.getElementById('tutorialBoard');
        const cells = boardEl.querySelectorAll('.t-cell');
        
        // Find and highlight the target cell
        cells.forEach(cell => {
            if (cell.dataset.row == move.row && cell.dataset.col == move.col) {
                cell.classList.add('t-highlight-active');
                setTimeout(() => cell.classList.remove('t-highlight-active'), 400);
            }
        });
        
        moveIndex++;
        tutorialAnimInterval = setTimeout(playNext, 500);
    }
    
    playNext();
}

function stopTutorialAnimation() {
    tutorialAnimating = false;
    if (tutorialAnimInterval) {
        clearTimeout(tutorialAnimInterval);
        tutorialAnimInterval = null;
    }
}

function tutorialPrev() {
    if (tutorialPage > 0) {
        tutorialPage--;
        renderTutorialPage();
    }
}

function tutorialNext() {
    if (tutorialPage < 5) {
        tutorialPage++;
        renderTutorialPage();
    } else {
        // Last page, go back to start
        showScreen('startScreen');
        transitionTo(GameState.START_SCREEN);
    }
}

function init() {
    console.log('🦁 Xadrez no Zoológico - Iniciando...');
    initializeEventListeners();
    showScreen('startScreen');
}

window.addEventListener('DOMContentLoaded', init);

// ============================================
// LÓGICA DE MOVIMENTOS DO XADREZ
// ============================================

function getValidMoves(row, col) {
    const piece = chessState.board[row][col];
    if (!piece) return [];
    
    let moves = [];
    switch(piece.type) {
        case 'pawn':   moves = getPawnMoves(row, col, piece); break;
        case 'rook':   moves = getRookMoves(row, col, piece); break;
        case 'knight': moves = getKnightMoves(row, col, piece); break;
        case 'bishop': moves = getBishopMoves(row, col, piece); break;
        case 'queen':  moves = getQueenMoves(row, col, piece); break;
        case 'king':   moves = getKingMoves(row, col, piece); break;
    }
    
    return moves.filter(m => !wouldBeInCheck(row, col, m.row, m.col, piece.color));
}

function getPawnMoves(row, col, piece) {
    const moves = [];
    const dir = piece.color === 'white' ? -1 : 1;
    const startRow = piece.color === 'white' ? 6 : 1;
    
    if (isInBounds(row + dir, col) && !chessState.board[row + dir][col]) {
        moves.push({ row: row + dir, col });
        if (row === startRow && !chessState.board[row + 2 * dir][col]) {
            moves.push({ row: row + 2 * dir, col });
        }
    }
    
    for (const dc of [-1, 1]) {
        const nr = row + dir, nc = col + dc;
        if (isInBounds(nr, nc)) {
            const t = chessState.board[nr][nc];
            if (t && t.color !== piece.color) moves.push({ row: nr, col: nc });
        }
    }
    return moves;
}

function getRookMoves(row, col, piece) {
    const moves = [];
    for (const [dr, dc] of [[0,1],[0,-1],[1,0],[-1,0]]) {
        let r = row + dr, c = col + dc;
        while (isInBounds(r, c)) {
            const t = chessState.board[r][c];
            if (!t) { moves.push({ row: r, col: c }); }
            else { if (t.color !== piece.color) moves.push({ row: r, col: c }); break; }
            r += dr; c += dc;
        }
    }
    return moves;
}

function getKnightMoves(row, col, piece) {
    const moves = [];
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
        const r = row + dr, c = col + dc;
        if (isInBounds(r, c)) {
            const t = chessState.board[r][c];
            if (!t || t.color !== piece.color) moves.push({ row: r, col: c });
        }
    }
    return moves;
}

function getBishopMoves(row, col, piece) {
    const moves = [];
    for (const [dr, dc] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
        let r = row + dr, c = col + dc;
        while (isInBounds(r, c)) {
            const t = chessState.board[r][c];
            if (!t) { moves.push({ row: r, col: c }); }
            else { if (t.color !== piece.color) moves.push({ row: r, col: c }); break; }
            r += dr; c += dc;
        }
    }
    return moves;
}

function getQueenMoves(row, col, piece) {
    return [...getRookMoves(row, col, piece), ...getBishopMoves(row, col, piece)];
}

function getKingMoves(row, col, piece) {
    const moves = [];
    for (const [dr, dc] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
        const r = row + dr, c = col + dc;
        if (isInBounds(r, c)) {
            const t = chessState.board[r][c];
            if (!t || t.color !== piece.color) moves.push({ row: r, col: c });
        }
    }
    return moves;
}

function isInBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }

function wouldBeInCheck(fromRow, fromCol, toRow, toCol, color) {
    const orig = chessState.board[fromRow][fromCol];
    const captured = chessState.board[toRow][toCol];
    chessState.board[toRow][toCol] = orig;
    chessState.board[fromRow][fromCol] = null;
    const inCheck = isKingInCheck(color);
    chessState.board[fromRow][fromCol] = orig;
    chessState.board[toRow][toCol] = captured;
    return inCheck;
}

function isKingInCheck(color) {
    let kingPos = null;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = chessState.board[r][c];
            if (p && p.type === 'king' && p.color === color) { kingPos = { row: r, col: c }; break; }
        }
        if (kingPos) break;
    }
    if (!kingPos) return false;
    
    const enemy = color === 'white' ? 'black' : 'white';
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = chessState.board[r][c];
            if (p && p.color === enemy) {
                const moves = getRawMoves(r, c, p);
                if (moves.some(m => m.row === kingPos.row && m.col === kingPos.col)) return true;
            }
        }
    }
    return false;
}

function getRawMoves(row, col, piece) {
    switch(piece.type) {
        case 'pawn':   return getPawnMoves(row, col, piece);
        case 'rook':   return getRookMoves(row, col, piece);
        case 'knight': return getKnightMoves(row, col, piece);
        case 'bishop': return getBishopMoves(row, col, piece);
        case 'queen':  return getQueenMoves(row, col, piece);
        case 'king':   return getKingMoves(row, col, piece);
        default: return [];
    }
}

function isCheckmate(color) {
    // Check if the player has ANY legal move
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = chessState.board[r][c];
            if (p && p.color === color) {
                const moves = getValidMoves(r, c);
                if (moves.length > 0) return false;
            }
        }
    }
    return true; // No legal moves = checkmate (or stalemate)
}

// ============================================
// INTELIGÊNCIA ARTIFICIAL DO BOT
// ============================================

function botMove() {
    if (!chessState.gameActive || chessState.currentTurn !== 'black') return;
    
    showHintMessage('🤖 Bot pensando...');
    
    const allMoves = [];
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = chessState.board[r][c];
            if (p && p.color === 'black') {
                const moves = getValidMoves(r, c);
                for (const m of moves) {
                    allMoves.push({
                        from: { row: r, col: c },
                        to: m,
                        piece: p,
                        capture: chessState.board[m.row][m.col]
                    });
                }
            }
        }
    }
    
    if (allMoves.length === 0) {
        endGame(true);
        return;
    }
    
    const captures = allMoves.filter(m => m.capture);
    const chosen = captures.length > 0 
        ? captures[Math.floor(Math.random() * captures.length)]
        : allMoves[Math.floor(Math.random() * allMoves.length)];
    
    if (chosen.capture) {
        startCaptureMinigame(chosen.piece, chosen.capture, chosen.from, chosen.to, true);
    } else {
        performMove(chosen.from, chosen.to);
    }
}

// ============================================
// SISTEMA DE MINI-GAMES DE CAPTURA (CORRIGIDO)
// ============================================

let minigameCleanup = null; // Função de cleanup para timers/intervals
let minigameData = { attacker: null, defender: null, fromPos: null, toPos: null, isBotAttacker: false };

/**
 * Inicia o mini-game de captura
 * CORREÇÃO: trava o jogo durante a transição
 */
function startCaptureMinigame(attacker, defender, fromPos, toPos, isBotAttacker = false) {
    gameLocked = true;
    minigameData = { attacker, defender, fromPos, toPos, isBotAttacker };
    
    // Set arena badges - use images for both colors
    setArenaBadge('arenaAttackerEmoji', attacker);
    setArenaBadge('arenaDefenderEmoji', defender);
    
    const atkText = getPieceAnimal(attacker);
    const defText = getPieceAnimal(defender);
    
    if (gameMode === '1v1') {
        // In 1v1, show who attacks who with color names
        const atkColor = attacker.color === 'white' ? '🐜 Insetos' : '🐆 Felinos';
        const defColor = defender.color === 'white' ? '🐜 Insetos' : '🐆 Felinos';
        showTransition(`⚔️ ${atkColor} ataca ${defColor}!`, CONFIG.TRANSITION_DURATION)
            .then(() => {
                launchMinigame(attacker.type);
            });
    } else {
        showTransition(`⚔️ ${atkText} ataca ${defText}!`, CONFIG.TRANSITION_DURATION)
            .then(() => {
                launchMinigame(attacker.type);
            });
    }
}

/**
 * Set arena VS badge element - image for both colors
 */
function setArenaBadge(elementId, piece) {
    const el = document.getElementById(elementId);
    el.innerHTML = '';
    const imgPath = getPieceImage(piece);
    if (imgPath) {
        const img = document.createElement('img');
        img.src = imgPath;
        img.alt = getPieceAnimal(piece);
        img.style.cssText = 'width:60px;height:60px;object-fit:contain;';
        el.appendChild(img);
    } else {
        el.textContent = getPieceEmoji(piece);
    }
}

function launchMinigame(pieceType) {
    transitionTo(GameState.MINIGAME);
    
    switch(pieceType) {
        case 'pawn':   startPawnMinigame(); break;
        case 'bishop': startBishopMinigame(); break;
        case 'rook':   startRookMinigame(); break;
        case 'knight': startKnightMinigame(); break;
        case 'queen':  startQueenMinigame(); break;
        case 'king':   startKingMinigame(); break;
    }
}

/**
 * Finaliza o mini-game e retorna ao tabuleiro
 * CORREÇÃO: cleanup de timers, mostra resultado, volta ao board ANTES de trocar turno
 */
function endMinigame(playerWon) {
    // CORREÇÃO 1: Cleanup de timers/intervals do mini-game
    if (minigameCleanup) {
        minigameCleanup();
        minigameCleanup = null;
    }
    
    const { attacker, defender, fromPos, toPos, isBotAttacker } = minigameData;
    const captureSuccess = isBotAttacker ? !playerWon : playerWon;
    
    // Executa a captura no tabuleiro se sucesso
    if (captureSuccess) {
        chessState.board[toPos.row][toPos.col] = attacker;
        chessState.board[fromPos.row][fromPos.col] = null;
        attacker.hasMoved = true;
                
        if (gameMode === '1v1') {
            // In 1v1, white score = playerScore, black score = botScore
            if (attacker.color === 'white') {
                chessState.capturedByPlayer.push(defender.type);
                chessState.playerScore += 10;
            } else {
                chessState.capturedByBot.push(defender.type);
                chessState.botScore += 10;
            }
        } else if (isBotAttacker) {
            chessState.capturedByBot.push(defender.type);
            chessState.botScore += 10;
        } else {
            chessState.capturedByPlayer.push(defender.type);
            chessState.playerScore += 10;
        }
    }
    
    // Limpa seleção
    chessState.selectedPiece = null;
    chessState.validMoves = [];
    
    updateScoreDisplay();
    
    // CORREÇÃO 2: Mostra tela de resultado
    showResultScreen(captureSuccess, isBotAttacker, attacker, defender);
}

/**
 * Mostra a tela de resultado do mini-game
 * CORREÇÃO: continueBtn agora volta ao board primeiro, DEPOIS troca turno
 */
function showResultScreen(captureSuccess, isBotAttacker, attacker, defender) {
    const atkEmoji = getPieceEmoji(attacker);
    const atkName = getPieceAnimal(attacker);
    
    const resultIcon = document.getElementById('resultIcon');
    const resultTitle = document.getElementById('resultTitle');
    const resultMessage = document.getElementById('resultMessage');
    
    if (gameMode === '1v1') {
        const winnerColor = captureSuccess ? attacker.color : defender.color;
        const winnerName = getColorName(winnerColor);
        if (captureSuccess) {
            resultIcon.textContent = '🎉';
            resultTitle.textContent = 'Capturou!';
            resultMessage.textContent = `${winnerName} venceu a batalha!`;
        } else {
            resultIcon.textContent = '💪';
            resultTitle.textContent = 'Defendeu!';
            resultMessage.textContent = `${winnerName} defendeu com sucesso!`;
        }
    } else {
        // Bot mode
        if (captureSuccess) {
            resultIcon.textContent = isBotAttacker ? '😢' : '🎉';
            resultTitle.textContent = isBotAttacker ? 'Bot capturou!' : 'Você capturou!';
            resultMessage.textContent = isBotAttacker 
                ? `${atkEmoji} ${atkName} do bot venceu...`
                : `${atkEmoji} ${atkName} venceu! +10⭐`;
        } else {
            resultIcon.textContent = isBotAttacker ? '😅' : '💪';
            resultTitle.textContent = isBotAttacker ? 'Bot errou!' : 'Defesa forte!';
            resultMessage.textContent = isBotAttacker
                ? 'O bot não conseguiu capturar!'
                : 'Seu animal se defendeu!';
        }
    }
    
    // continueBtn volta ao board e só depois troca turno
    document.getElementById('continueBtn').onclick = () => {
        showScreen('chessBoard');
        renderBoard();
        transitionTo(GameState.BOARD);
        
        // Check for checkmate after capture mini-game
        const nextColor = chessState.currentTurn === 'white' ? 'black' : 'white';
        if (isCheckmate(nextColor)) {
            const winnerColor = chessState.currentTurn;
            const winnerName = getColorName(winnerColor);
            showHintMessage(`👑 Xeque-mate! ${winnerName} venceram!`);
            setTimeout(() => endGame(winnerColor === 'white'), 2000);
            return;
        }
        
        setTimeout(() => {
            gameLocked = false;
            switchTurn();
        }, 500);
    };
    
    showScreen('resultScreen');
    transitionTo(GameState.RESULT);
    
    if (captureSuccess && (!isBotAttacker || gameMode === '1v1')) {
        spawnConfetti();
    }
}

function spawnConfetti() {
    const container = document.getElementById('resultConfetti');
    if (!container) return;
    container.innerHTML = '';
    const emojis = ['🎉', '⭐', '🌟', '✨', '🎊'];
    for (let i = 0; i < 20; i++) {
        const span = document.createElement('span');
        span.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        span.style.cssText = `
            position: absolute;
            font-size: ${1 + Math.random() * 1.5}rem;
            left: ${Math.random() * 100}%;
            top: -20px;
            animation: confettiFall ${1 + Math.random() * 2}s ease-in forwards;
            animation-delay: ${Math.random() * 0.5}s;
        `;
        container.appendChild(span);
    }
}

// Adiciona keyframe de confetti dinamicamente
const confettiStyle = document.createElement('style');
confettiStyle.textContent = `
    @keyframes confettiFall {
        0% { transform: translateY(0) rotate(0deg); opacity: 1; }
        100% { transform: translateY(300px) rotate(720deg); opacity: 0; }
    }
`;
document.head.appendChild(confettiStyle);

// ============================================
// 1v1 SHARED HELPERS
// ============================================

let player1Score1v1 = null;
let player1Time1v1 = null;

function getColorName(color) {
    return color === 'white' ? '🐜 Insetos' : '🐆 Felinos';
}

function showCountdown(callback) {
    showScreen('miniGameArena');
    const container = document.getElementById('miniGameContainer');
    document.getElementById('miniGameTitle').textContent = '';
    document.getElementById('miniGameInstructions').textContent = '';
    document.getElementById('gameStatus').textContent = '';
    let count = 5;
    container.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:300px;"><div id="countdownNum" style="font-size:8rem;font-weight:bold;color:var(--dark-brown);text-shadow:3px 3px 0 var(--warm-yellow);transition:all 0.3s;">${count}</div></div>`;
    const numEl = document.getElementById('countdownNum');
    const interval = setInterval(() => {
        count--;
        if (count > 0) {
            numEl.textContent = count;
            numEl.style.transform = 'scale(1.3)';
            setTimeout(() => numEl.style.transform = 'scale(1)', 200);
        } else {
            clearInterval(interval);
            numEl.textContent = 'JÁ!';
            numEl.style.color = '#4CAF50';
            numEl.style.fontSize = '6rem';
            setTimeout(callback, 700);
        }
    }, 1000);
}

function showPlayerTransition(playerColor, score, callback) {
    showScreen('miniGameArena');
    const container = document.getElementById('miniGameContainer');
    document.getElementById('miniGameTitle').textContent = '';
    document.getElementById('miniGameInstructions').textContent = '';
    document.getElementById('gameStatus').textContent = '';
    const name = getColorName(playerColor);
    const scoreText = score !== null ? `<div style="font-size:1.5rem;margin-top:1rem;color:var(--dark-brown);">Resultado: ${score}</div>` : '';
    container.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:300px;">
            <div style="font-size:2.5rem;font-weight:bold;color:var(--dark-brown);">${name}</div>
            <div style="font-size:1.5rem;margin-top:1rem;color:#4CAF50;">Sua vez!</div>
            ${scoreText}
            <button id="readyBtn" style="margin-top:2rem;padding:1rem 3rem;font-size:1.5rem;background:linear-gradient(135deg,#4CAF50,#388E3C);color:white;border:none;border-radius:20px;cursor:pointer;box-shadow:0 4px 10px rgba(0,0,0,0.2);">👍</button>
        </div>
    `;
    document.getElementById('readyBtn').onclick = callback;
}

function compare1v1(p1Score, p2Score, p1Time, p2Time) {
    if (p1Score > p2Score) return true;
    if (p2Score > p1Score) return false;
    if (p1Time !== null && p2Time !== null && p1Time !== undefined && p2Time !== undefined) return p1Time < p2Time;
    return true;
}

// ============================================
// MINI-GAME 1: BATALHA DO CLIQUE (PEÃO)
// ============================================

function startPawnMinigame() {
    if (gameMode === '1v1') { startPawn1v1(); return; }
    showScreen('miniGameArena');
    
    document.getElementById('miniGameTitle').textContent = '🐜 Batalha do Clique!';
    document.getElementById('miniGameInstructions').textContent = 'Clique rápido para encher sua energia!';
    
    const container = document.getElementById('miniGameContainer');
    const status = document.getElementById('gameStatus');
    
    container.innerHTML = `
        <div class="clicker-game">
            <div class="energy-bar-container">
                <div class="energy-bar player" id="playerEnergy" style="width: 0%"></div>
                <div class="energy-bar bot" id="botEnergy" style="width: 0%"></div>
            </div>
            <div class="clicker-animals">
                <div>🐜</div>
                <div>VS</div>
                <div>🐜</div>
            </div>
            <button class="click-button" id="clickBtn">👆</button>
            <div style="font-weight:bold; color: var(--dark-brown);">Clique o mais rápido que puder!</div>
        </div>
    `;
    
    let playerEnergy = 0;
    let botEnergy = 0;
    let active = true;
    
    const playerBar = document.getElementById('playerEnergy');
    const botBar = document.getElementById('botEnergy');
    const clickBtn = document.getElementById('clickBtn');
    
    clickBtn.addEventListener('click', () => {
        if (!active) return;
        playerEnergy = Math.min(100, playerEnergy + 6);
        playerBar.style.width = playerEnergy + '%';
        if (playerEnergy >= 100) {
            active = false;
            status.textContent = '🎉 Você venceu!';
            setTimeout(() => endMinigame(true), 1000);
        }
    });
    
    const botInterval = setInterval(() => {
        if (!active) { clearInterval(botInterval); return; }
        botEnergy = Math.min(100, botEnergy + 3);
        botBar.style.width = botEnergy + '%';
        if (botEnergy >= 100) {
            active = false;
            clearInterval(botInterval);
            status.textContent = '😅 Bot venceu!';
            setTimeout(() => endMinigame(false), 1000);
        }
    }, 400);
    
    const timeout = setTimeout(() => {
        if (!active) return;
        active = false;
        clearInterval(botInterval);
        const won = playerEnergy > botEnergy;
        status.textContent = won ? '🎉 Você venceu!' : '😅 Bot venceu!';
        setTimeout(() => endMinigame(won), 1000);
    }, CONFIG.MINIGAME_TIMEOUT);
    
    minigameCleanup = () => {
        active = false;
        clearInterval(botInterval);
        clearTimeout(timeout);
    };
}

function startPawn1v1() {
    showCountdown(() => {
        showScreen('miniGameArena');
        document.getElementById('miniGameTitle').textContent = '';
        document.getElementById('miniGameInstructions').textContent = '';
        const container = document.getElementById('miniGameContainer');
        const status = document.getElementById('gameStatus');
        status.textContent = '';
        container.innerHTML = `
            <style>
                .battle-arena { display:flex; flex-direction:column; gap:12px; padding:10px; }
                .battle-player { display:flex; align-items:center; gap:10px; padding:12px 16px; border-radius:20px; transition:all 0.15s; }
                .battle-player.white-side { background:linear-gradient(135deg,rgba(139,195,74,0.2),rgba(76,175,80,0.15)); border:3px solid rgba(76,175,80,0.5); }
                .battle-player.black-side { background:linear-gradient(135deg,rgba(255,87,34,0.2),rgba(230,74,25,0.15)); border:3px solid rgba(230,74,25,0.5); }
                .battle-player.pulse-white { animation:pulseWhite 0.2s ease; }
                .battle-player.pulse-black { animation:pulseBlack 0.2s ease; }
                @keyframes pulseWhite { 0%{box-shadow:0 0 0 rgba(76,175,80,0);} 50%{box-shadow:0 0 25px rgba(76,175,80,0.6);} 100%{box-shadow:0 0 0 rgba(76,175,80,0);} }
                @keyframes pulseBlack { 0%{box-shadow:0 0 0 rgba(255,87,34,0);} 50%{box-shadow:0 0 25px rgba(255,87,34,0.6);} 100%{box-shadow:0 0 0 rgba(255,87,34,0);} }
                .battle-portrait { width:65px; height:65px; border-radius:50%; overflow:hidden; border:3px solid; flex-shrink:0; }
                .battle-portrait img { width:100%; height:100%; object-fit:cover; }
                .white-side .battle-portrait { border-color:#4CAF50; }
                .black-side .battle-portrait { border-color:#E64A19; }
                .battle-info { flex:1; min-width:0; }
                .battle-bar-wrap { height:22px; background:rgba(0,0,0,0.15); border-radius:11px; overflow:hidden; position:relative; margin-top:4px; }
                .battle-bar { height:100%; border-radius:11px; transition:width 0.12s ease-out; position:relative; }
                .battle-bar::after { content:''; position:absolute; top:3px; left:6px; right:6px; height:6px; background:rgba(255,255,255,0.35); border-radius:3px; }
                .white-side .battle-bar { background:linear-gradient(90deg,#66BB6A,#43A047); }
                .black-side .battle-bar { background:linear-gradient(90deg,#FF7043,#E64A19); }
                .battle-count { font-size:1.8rem; font-weight:900; min-width:55px; text-align:center; }
                .white-side .battle-count { color:#2E7D32; }
                .black-side .battle-count { color:#BF360C; }
                .battle-key { width:50px; height:50px; border-radius:14px; display:flex; align-items:center; justify-content:center; font-size:1.5rem; font-weight:900; color:white; flex-shrink:0; transition:transform 0.1s; }
                .white-side .battle-key { background:linear-gradient(145deg,#4CAF50,#2E7D32); box-shadow:0 4px 0 #1B5E20, 0 6px 12px rgba(0,0,0,0.2); }
                .black-side .battle-key { background:linear-gradient(145deg,#FF5722,#BF360C); box-shadow:0 4px 0 #8B1A00, 0 6px 12px rgba(0,0,0,0.2); }
                .battle-key.key-pressed { transform:translateY(4px); }
                .white-side .battle-key.key-pressed { box-shadow:0 0 0 #1B5E20, 0 2px 4px rgba(0,0,0,0.2); }
                .black-side .battle-key.key-pressed { box-shadow:0 0 0 #8B1A00, 0 2px 4px rgba(0,0,0,0.2); }
                .battle-vs { text-align:center; position:relative; }
                .battle-vs-text { font-size:2rem; font-weight:900; color:var(--dark-brown); text-shadow:2px 2px 0 var(--warm-yellow); }
                .battle-timer { font-size:1.3rem; font-weight:bold; color:#E65100; margin-top:4px; }
                .battle-spark { position:absolute; width:8px; height:8px; border-radius:50%; pointer-events:none; animation:sparkFade 0.5s ease-out forwards; }
                @keyframes sparkFade { 0%{transform:scale(1);opacity:1;} 100%{transform:scale(0);opacity:0;} }
            </style>
            <div class="battle-arena">
                <div class="battle-player white-side" id="whitePanel">
                    <div class="battle-portrait"><img src="formiga.png" alt=""></div>
                    <div class="battle-info">
                        <div style="display:flex;justify-content:space-between;align-items:center;">
                            <span style="font-weight:bold;font-size:0.9rem;color:#2E7D32;">INSETOS</span>
                        </div>
                        <div class="battle-bar-wrap"><div class="battle-bar" id="wBar" style="width:0%"></div></div>
                    </div>
                    <div class="battle-count" id="wCount">0</div>
                    <div class="battle-key" id="wKey">P</div>
                </div>
                <div class="battle-vs">
                    <div class="battle-vs-text">⚔️ VS ⚔️</div>
                    <div class="battle-timer" id="battleTimer">15</div>
                </div>
                <div class="battle-player black-side" id="blackPanel">
                    <div class="battle-portrait"><img src="gato.png" alt=""></div>
                    <div class="battle-info">
                        <div style="display:flex;justify-content:space-between;align-items:center;">
                            <span style="font-weight:bold;font-size:0.9rem;color:#BF360C;">FELINOS</span>
                        </div>
                        <div class="battle-bar-wrap"><div class="battle-bar" id="bBar" style="width:0%"></div></div>
                    </div>
                    <div class="battle-count" id="bCount">0</div>
                    <div class="battle-key" id="bKey">E</div>
                </div>
            </div>
        `;
        let wE = 0, bE = 0, active = true, wClicks = 0, bClicks = 0;
        const wBar = document.getElementById('wBar');
        const bBar = document.getElementById('bBar');
        const wCount = document.getElementById('wCount');
        const bCount = document.getElementById('bCount');
        const wKey = document.getElementById('wKey');
        const bKey = document.getElementById('bKey');
        const wPanel = document.getElementById('whitePanel');
        const bPanel = document.getElementById('blackPanel');
        const timerEl = document.getElementById('battleTimer');
        
        function addSpark(panel, color) {
            const spark = document.createElement('div');
            spark.className = 'battle-spark';
            spark.style.background = color;
            spark.style.left = (20 + Math.random() * 60) + '%';
            spark.style.top = (Math.random() * 100) + '%';
            panel.appendChild(spark);
            setTimeout(() => spark.remove(), 500);
        }
        
        function handleKey(e) {
            if (!active) return;
            const key = e.key.toUpperCase();
            if (key === 'P') {
                wE = Math.min(100, wE + 5);
                wClicks++;
                wBar.style.width = wE + '%';
                wCount.textContent = wClicks;
                wKey.classList.add('key-pressed');
                wPanel.classList.remove('pulse-white');
                void wPanel.offsetWidth;
                wPanel.classList.add('pulse-white');
                addSpark(wPanel, '#4CAF50');
                setTimeout(() => wKey.classList.remove('key-pressed'), 100);
                if (wE >= 100) { active = false; status.textContent = '🐜 Insetos venceram!'; setTimeout(() => endMinigame(true), 1000); }
            } else if (key === 'E') {
                bE = Math.min(100, bE + 5);
                bClicks++;
                bBar.style.width = bE + '%';
                bCount.textContent = bClicks;
                bKey.classList.add('key-pressed');
                bPanel.classList.remove('pulse-black');
                void bPanel.offsetWidth;
                bPanel.classList.add('pulse-black');
                addSpark(bPanel, '#FF5722');
                setTimeout(() => bKey.classList.remove('key-pressed'), 100);
                if (bE >= 100) { active = false; status.textContent = '🐆 Felinos venceram!'; setTimeout(() => endMinigame(false), 1000); }
            }
        }
        document.addEventListener('keydown', handleKey);
        
        let timeLeft = 15;
        const timer = setInterval(() => {
            if (!active) { clearInterval(timer); return; }
            timeLeft--;
            timerEl.textContent = timeLeft;
            if (timeLeft <= 5) timerEl.style.color = '#D32F2F';
            if (timeLeft <= 0) {
                active = false; clearInterval(timer);
                document.removeEventListener('keydown', handleKey);
                const won = wE >= bE;
                status.textContent = won ? '🐜 Insetos venceram!' : '🐆 Felinos venceram!';
                setTimeout(() => endMinigame(won), 1000);
            }
        }, 1000);
        
        minigameCleanup = () => { active = false; document.removeEventListener('keydown', handleKey); clearInterval(timer); };
    });
}

// ============================================
// MINI-GAME 2: MEMÓRIA DA SELVA (BISPO)
// ============================================

function startBishopMinigame() {
    if (gameMode === '1v1') { startBishop1v1(); return; }
    showScreen('miniGameArena');
    
    document.getElementById('miniGameTitle').textContent = '🦜 Memória da Selva!';
    document.getElementById('miniGameInstructions').textContent = 'Encontre os pares de animais!';
    
    const container = document.getElementById('miniGameContainer');
    const status = document.getElementById('gameStatus');
    
    const animals = ['🦁', '🐘', '🦒', '🐵', '🦜', '🐯'];
    const cards = [...animals, ...animals].sort(() => Math.random() - 0.5);
    
    container.innerHTML = `
        <div class="memory-game">
            <div class="memory-score">
                <div>Você: <span id="playerPairs">0</span> pares</div>
                <div>Bot: <span id="botPairs">0</span> pares</div>
            </div>
            <div class="memory-grid" id="memoryGrid" style="grid-template-columns: repeat(4, 1fr);"></div>
            <div id="turnInfo" style="font-weight:bold; font-size:1.1rem; color:var(--dark-brown);">Sua vez!</div>
        </div>
    `;
    
    const grid = document.getElementById('memoryGrid');
    let flipped = [];
    let matched = [];
    let playerPairs = 0, botPairs = 0;
    let isPlayerTurn = true, canClick = true;
    let active = true;
    
    cards.forEach((animal, i) => {
        const card = document.createElement('div');
        card.className = 'memory-card';
        card.innerHTML = `<div class="card-face card-back"></div><div class="card-face card-front">${animal}</div>`;
        card.dataset.animal = animal;
        card.dataset.index = i;
        card.addEventListener('click', () => flipCard(card));
        grid.appendChild(card);
    });
    
    function flipCard(card) {
        if (!active || !canClick || !isPlayerTurn) return;
        if (card.classList.contains('flipped') || matched.includes(+card.dataset.index)) return;
        
        card.classList.add('flipped');
        flipped.push(card);
        if (flipped.length === 2) { canClick = false; checkMatch(); }
    }
    
    function checkMatch() {
        const [c1, c2] = flipped;
        if (c1.dataset.animal === c2.dataset.animal) {
            matched.push(+c1.dataset.index, +c2.dataset.index);
            if (isPlayerTurn) {
                playerPairs++;
                document.getElementById('playerPairs').textContent = playerPairs;
            } else {
                botPairs++;
                document.getElementById('botPairs').textContent = botPairs;
            }
            flipped = []; canClick = true;
            
            if (matched.length === cards.length) {
                active = false;
                const won = playerPairs >= botPairs;
                status.textContent = won ? '🎉 Você venceu!' : '😅 Bot venceu!';
                setTimeout(() => endMinigame(won), 1200);
            } else if (!isPlayerTurn) {
                setTimeout(botPlay, 800);
            }
        } else {
            setTimeout(() => {
                c1.classList.remove('flipped');
                c2.classList.remove('flipped');
                flipped = []; canClick = true;
                if (isPlayerTurn) {
                    isPlayerTurn = false;
                    document.getElementById('turnInfo').textContent = 'Vez do Bot...';
                    setTimeout(botPlay, 800);
                } else {
                    isPlayerTurn = true;
                    document.getElementById('turnInfo').textContent = 'Sua vez!';
                }
            }, 1000);
        }
    }
    
    function botPlay() {
        if (!active) return;
        const avail = Array.from(grid.children).filter(
            c => !c.classList.contains('flipped') && !matched.includes(+c.dataset.index)
        );
        if (avail.length < 2) return;
        
        const r1 = avail[Math.floor(Math.random() * avail.length)];
        let r2 = avail[Math.floor(Math.random() * avail.length)];
        while (r2 === r1) r2 = avail[Math.floor(Math.random() * avail.length)];
        
        r1.classList.add('flipped');
        flipped.push(r1);
        setTimeout(() => {
            if (!active) return;
            r2.classList.add('flipped');
            flipped.push(r2);
            checkMatch();
        }, 700);
    }
    
    minigameCleanup = () => { active = false; };
}

function startBishop1v1() {
    showScreen('miniGameArena');
    document.getElementById('miniGameTitle').textContent = '🦜 Memória da Selva!';
    document.getElementById('miniGameInstructions').textContent = '';
    const container = document.getElementById('miniGameContainer');
    const status = document.getElementById('gameStatus');
    
    const animals = ['🦁', '🐘', '🦒', '🐵', '🦜', '🐯'];
    const cards = [...animals, ...animals].sort(() => Math.random() - 0.5);
    
    container.innerHTML = `
        <div class="memory-game">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <div id="scoreW" style="font-weight:bold;font-size:1rem;color:#2E7D32;padding:6px 14px;border-radius:12px;background:rgba(76,175,80,0.15);border:2px solid rgba(76,175,80,0.4);">🐜 <span id="pairsW">0</span></div>
                <div id="turnBadge" style="font-weight:bold;font-size:1rem;color:var(--dark-brown);padding:6px 14px;border-radius:12px;background:var(--warm-yellow);">🐜 Vez dos Insetos!</div>
                <div id="scoreB" style="font-weight:bold;font-size:1rem;color:#BF360C;padding:6px 14px;border-radius:12px;background:rgba(255,87,34,0.15);border:2px solid rgba(255,87,34,0.4);">🐆 <span id="pairsB">0</span></div>
            </div>
            <div class="memory-grid" id="mGrid" style="grid-template-columns: repeat(4, 1fr);"></div>
        </div>
    `;
    
    const grid = document.getElementById('mGrid');
    let flipped = [], matched = [], canClick = true, active = true;
    let isWhiteTurn = true; // Insetos (white) start
    let pairsWhite = 0, pairsBlack = 0;
    
    function updateTurnBadge() {
        const badge = document.getElementById('turnBadge');
        if (isWhiteTurn) {
            badge.textContent = '🐜 Vez dos Insetos!';
            badge.style.background = 'rgba(76,175,80,0.3)';
            badge.style.borderColor = 'rgba(76,175,80,0.6)';
            document.getElementById('scoreW').style.transform = 'scale(1.1)';
            document.getElementById('scoreB').style.transform = 'scale(1)';
        } else {
            badge.textContent = '🐆 Vez dos Felinos!';
            badge.style.background = 'rgba(255,87,34,0.3)';
            badge.style.borderColor = 'rgba(255,87,34,0.6)';
            document.getElementById('scoreW').style.transform = 'scale(1)';
            document.getElementById('scoreB').style.transform = 'scale(1.1)';
        }
    }
    
    updateTurnBadge();
    
    cards.forEach((animal, i) => {
        const card = document.createElement('div');
        card.className = 'memory-card';
        card.innerHTML = `<div class="card-face card-back"></div><div class="card-face card-front">${animal}</div>`;
        card.dataset.animal = animal;
        card.dataset.index = i;
        card.addEventListener('click', () => {
            if (!active || !canClick || card.classList.contains('flipped') || matched.includes(+card.dataset.index)) return;
            card.classList.add('flipped');
            flipped.push(card);
            
            if (flipped.length === 2) {
                canClick = false;
                if (flipped[0].dataset.animal === flipped[1].dataset.animal) {
                    // Match! Current player scores
                    matched.push(+flipped[0].dataset.index, +flipped[1].dataset.index);
                    if (isWhiteTurn) {
                        pairsWhite++;
                        document.getElementById('pairsW').textContent = pairsWhite;
                    } else {
                        pairsBlack++;
                        document.getElementById('pairsB').textContent = pairsBlack;
                    }
                    status.textContent = isWhiteTurn ? '🐜 Insetos acertaram!' : '🐆 Felinos acertaram!';
                    flipped = []; canClick = true;
                    
                    if (matched.length === cards.length) {
                        active = false;
                        const attacker = minigameData.attacker;
                        const attackerWon = (attacker.color === 'white' && pairsWhite >= pairsBlack) || (attacker.color === 'black' && pairsBlack >= pairsWhite);
                        const winner = attackerWon ? getColorName(attacker.color) : getColorName(attacker.color === 'white' ? 'black' : 'white');
                        status.textContent = `${winner} venceram! ${pairsWhite}x${pairsBlack}`;
                        setTimeout(() => endMinigame(attackerWon), 1500);
                    }
                    // Matched = keep turn
                } else {
                    // No match - flip back and switch turns
                    status.textContent = isWhiteTurn ? '🐜 Errou! Vez dos Felinos...' : '🐆 Errou! Vez dos Insetos...';
                    setTimeout(() => {
                        flipped[0].classList.remove('flipped');
                        flipped[1].classList.remove('flipped');
                        flipped = [];
                        isWhiteTurn = !isWhiteTurn;
                        updateTurnBadge();
                        canClick = true;
                    }, 1000);
                }
            }
        });
        grid.appendChild(card);
    });
    
    minigameCleanup = () => { active = false; };
}
// ============================================

function startRookMinigame() {
    if (gameMode === '1v1') { startRook1v1(); return; }
    showScreen('miniGameArena');
    
    document.getElementById('miniGameTitle').textContent = '🦍 Capture o Gorila!';
    document.getElementById('miniGameInstructions').textContent = 'Clique no Gorila 3 vezes!';
    
    const container = document.getElementById('miniGameContainer');
    const status = document.getElementById('gameStatus');
    
    container.innerHTML = `
        <div class="reflex-game" id="reflexGame">
            <div class="reflex-info">
                🎯 <span id="clickCount">0</span>/3 | ⏰ <span id="timeLeft">15</span>s
            </div>
        </div>
    `;
    
    const game = document.getElementById('reflexGame');
    let clicks = 0, timeLeft = 15, active = true;
    const animals = ['🦍', '🦁', '🐘', '🦒', '🐵', '🦜', '🐯', '🐻'];
    let spawnTimeout = null;
    
    function spawn() {
        if (!active) return;
        
        const el = document.createElement('div');
        el.className = 'target-animal';
        const isTarget = Math.random() < 0.45;
        el.textContent = isTarget ? '🦍' : animals[Math.floor(Math.random() * animals.length)];
        el.dataset.target = isTarget;
        
        const maxX = Math.max(50, game.offsetWidth - 60);
        const maxY = Math.max(50, game.offsetHeight - 80);
        el.style.left = (Math.random() * maxX) + 'px';
        el.style.top = (40 + Math.random() * maxY) + 'px';
        
        el.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!active) return;
            if (el.dataset.target === 'true') {
                clicks++;
                document.getElementById('clickCount').textContent = clicks;
                status.textContent = '🎯 Acertou!';
                el.style.transform = 'scale(0)';
                if (clicks >= 3) {
                    active = false;
                    status.textContent = '🎉 Você venceu!';
                    setTimeout(() => endMinigame(true), 800);
                }
            } else {
                status.textContent = '❌ Esse não!';
                el.style.opacity = '0.3';
            }
        });
        
        game.appendChild(el);
        
        spawnTimeout = setTimeout(() => {
            if (el.parentNode) el.remove();
            if (active) spawn();
        }, 1200);
    }
    
    spawn();
    
    const timer = setInterval(() => {
        if (!active) { clearInterval(timer); return; }
        timeLeft--;
        document.getElementById('timeLeft').textContent = timeLeft;
        if (timeLeft <= 0) {
            active = false;
            clearInterval(timer);
            status.textContent = '⏰ Tempo esgotado!';
            setTimeout(() => endMinigame(false), 800);
        }
    }, 1000);
    
    minigameCleanup = () => {
        active = false;
        clearInterval(timer);
        if (spawnTimeout) clearTimeout(spawnTimeout);
    };
}

function startRook1v1() {
    const attacker = minigameData.attacker;
    runGorillaGame(attacker.color, (score1) => {
        player1Score1v1 = score1;
        const defColor = attacker.color === 'white' ? 'black' : 'white';
        showPlayerTransition(defColor, score1, () => {
            runGorillaGame(defColor, (score2) => {
                const won = compare1v1(score1, score2);
                endMinigame(won);
            });
        });
    });
}

function runGorillaGame(playerColor, onComplete) {
    showScreen('miniGameArena');
    const name = getColorName(playerColor);
    document.getElementById('miniGameTitle').textContent = '🦍 Capture o Gorila!';
    document.getElementById('miniGameInstructions').textContent = name + ' - 3 vidas!';
    const container = document.getElementById('miniGameContainer');
    const status = document.getElementById('gameStatus');
    container.innerHTML = `<div class="reflex-game" id="rGame"><div class="reflex-info">🎯 <span id="rClicks">0</span> | ❤️ <span id="rLives">3</span></div></div>`;
    const game = document.getElementById('rGame');
    let clicks = 0, lives = 3, active = true;
    const animals = ['🦍', '🦁', '🐘', '🦒', '🐵', '🦜', '🐯', '🐻'];
    let spawnTimeout = null;
    function spawn() {
        if (!active) return;
        const el = document.createElement('div');
        el.className = 'target-animal';
        const isTarget = Math.random() < 0.4;
        el.textContent = isTarget ? '🦍' : animals[Math.floor(Math.random() * animals.length)];
        el.dataset.target = isTarget;
        const maxX = Math.max(50, game.offsetWidth - 60);
        const maxY = Math.max(50, game.offsetHeight - 80);
        el.style.left = (Math.random() * maxX) + 'px';
        el.style.top = (40 + Math.random() * maxY) + 'px';
        el.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!active) return;
            if (el.dataset.target === 'true') {
                clicks++;
                document.getElementById('rClicks').textContent = clicks;
                status.textContent = '🎯 Acertou!';
                el.style.transform = 'scale(0)';
            } else {
                lives--;
                document.getElementById('rLives').textContent = lives;
                status.textContent = '❌ Vida perdida!';
                el.style.opacity = '0.3';
                if (lives <= 0) {
                    active = false;
                    status.textContent = `💀 Sem vidas! ${clicks} gorilas`;
                    setTimeout(() => onComplete(clicks), 1000);
                    return;
                }
            }
        });
        game.appendChild(el);
        spawnTimeout = setTimeout(() => { if (el.parentNode) el.remove(); if (active) spawn(); }, 1200);
    }
    spawn();
    const timer = setInterval(() => {
        if (!active) { clearInterval(timer); return; }
    }, 1000);
    const maxTime = setTimeout(() => {
        if (!active) return; active = false;
        status.textContent = `${clicks} gorilas!`;
        setTimeout(() => onComplete(clicks), 1000);
    }, 20000);
    minigameCleanup = () => { active = false; clearInterval(timer); clearTimeout(maxTime); if (spawnTimeout) clearTimeout(spawnTimeout); };
}

function startKnightMinigame() {
    if (gameMode === '1v1') { startKnight1v1(); return; }
    showScreen('miniGameArena');
    
    document.getElementById('miniGameTitle').textContent = '🦓 Onde está o Erro?';
    document.getElementById('miniGameInstructions').textContent = 'Encontre o animal diferente!';
    
    const container = document.getElementById('miniGameContainer');
    const status = document.getElementById('gameStatus');
    
    container.innerHTML = `
        <div class="error-game">
            <div style="font-weight:bold; font-size:1.1rem; color:var(--dark-brown);">
                Rodada: <span id="round">1</span>/3 | ❤️ <span id="lives">3</span>
            </div>
            <div class="error-grid" id="errorGrid" style="grid-template-columns: repeat(4, 1fr);"></div>
        </div>
    `;
    
    const grid = document.getElementById('errorGrid');
    let round = 1, correct = 0, lives = 3, active = true;
    const animals = ['🦁', '🐘', '🦒', '🐵', '🦜', '🐯', '🐻', '🦊', '🐰', '🐸'];
    
    function generateRound() {
        grid.innerHTML = '';
        const normal = animals[Math.floor(Math.random() * animals.length)];
        let diff = animals[Math.floor(Math.random() * animals.length)];
        while (diff === normal) diff = animals[Math.floor(Math.random() * animals.length)];
        
        const total = 12;
        const errIdx = Math.floor(Math.random() * total);
        
        for (let i = 0; i < total; i++) {
            const item = document.createElement('div');
            item.className = 'error-item';
            
            if (i === errIdx) {
                const variation = Math.random();
                if (variation < 0.33) {
                    item.textContent = normal;
                    item.style.transform = 'rotate(180deg)';
                } else if (variation < 0.66) {
                    item.textContent = normal;
                    item.style.filter = 'hue-rotate(180deg) saturate(2)';
                } else {
                    item.textContent = diff;
                }
                item.dataset.error = 'true';
            } else {
                item.textContent = normal;
                item.dataset.error = 'false';
            }
            
            item.addEventListener('click', () => handleClick(item));
            grid.appendChild(item);
        }
    }
    
    function handleClick(item) {
        if (!active || item.classList.contains('correct') || item.classList.contains('wrong')) return;
        
        if (item.dataset.error === 'true') {
            item.classList.add('correct');
            correct++;
            status.textContent = '🎯 Correto!';
            if (correct >= 3) {
                active = false;
                status.textContent = '🎉 Você venceu!';
                setTimeout(() => endMinigame(true), 1000);
            } else {
                round++;
                document.getElementById('round').textContent = round;
                setTimeout(generateRound, 800);
            }
        } else {
            item.classList.add('wrong');
            lives--;
            document.getElementById('lives').textContent = lives;
            status.textContent = '❌ Errou! -1 ❤️';
            if (lives <= 0) {
                active = false;
                status.textContent = '💀 Sem vidas! Você perdeu!';
                setTimeout(() => endMinigame(false), 1000);
            } else {
                setTimeout(() => item.classList.remove('wrong'), 600);
            }
        }
    }
    
    generateRound();
    minigameCleanup = () => { active = false; };
}

function startKnight1v1() {
    const attacker = minigameData.attacker;
    runErrorGame(attacker.color, (s1, t1, l1) => {
        player1Score1v1 = s1; player1Time1v1 = t1;
        const defColor = attacker.color === 'white' ? 'black' : 'white';
        showPlayerTransition(defColor, s1, () => {
            runErrorGame(defColor, (s2, t2, l2) => {
                // Higher score wins; if tied, more remaining lives wins; else attacker wins
                let attackerWon;
                if (s1 > s2) attackerWon = true;
                else if (s2 > s1) attackerWon = false;
                else if (l1 > l2) attackerWon = true;
                else if (l2 > l1) attackerWon = false;
                else attackerWon = true;
                endMinigame(attackerWon);
            });
        });
    });
}

function runErrorGame(playerColor, onComplete) {
    showScreen('miniGameArena');
    const name = getColorName(playerColor);
    document.getElementById('miniGameTitle').textContent = '🦓 Onde está o Erro?';
    document.getElementById('miniGameInstructions').textContent = name + ' - 5 rodadas! 3 ❤️';
    const container = document.getElementById('miniGameContainer');
    const status = document.getElementById('gameStatus');
    container.innerHTML = `
        <div class="error-game">
            <div style="font-weight:bold;font-size:1.1rem;color:var(--dark-brown);">Rodada: <span id="eRound">1</span>/5 | ⏰ <span id="eTime">30</span>s | ❤️ <span id="eLives">3</span></div>
            <div class="error-grid" id="eGrid" style="grid-template-columns: repeat(4, 1fr);"></div>
        </div>
    `;
    const grid = document.getElementById('eGrid');
    let round = 1, correct = 0, lives = 3, active = true, timeLeft = 30;
    const animals = ['🦁', '🐘', '🦒', '🐵', '🦜', '🐯', '🐻', '🦊', '🐰', '🐸'];
    const timer = setInterval(() => {
        if (!active) { clearInterval(timer); return; }
        timeLeft--;
        const tEl = document.getElementById('eTime');
        if (tEl) tEl.textContent = timeLeft;
        if (timeLeft <= 0) { active = false; clearInterval(timer); status.textContent = `⏰ ${correct}/5`; setTimeout(() => onComplete(correct, 30 - timeLeft, lives), 1000); }
    }, 1000);
    function genRound() {
        grid.innerHTML = '';
        const normal = animals[Math.floor(Math.random() * animals.length)];
        let diff = animals[Math.floor(Math.random() * animals.length)];
        while (diff === normal) diff = animals[Math.floor(Math.random() * animals.length)];
        const total = 12, errIdx = Math.floor(Math.random() * total);
        for (let i = 0; i < total; i++) {
            const item = document.createElement('div');
            item.className = 'error-item';
            if (i === errIdx) {
                const v = Math.random();
                if (v < 0.33) { item.textContent = normal; item.style.transform = 'rotate(180deg)'; }
                else if (v < 0.66) { item.textContent = normal; item.style.filter = 'hue-rotate(180deg) saturate(2)'; }
                else { item.textContent = diff; }
                item.dataset.error = 'true';
            } else { item.textContent = normal; item.dataset.error = 'false'; }
            item.addEventListener('click', () => {
                if (!active || item.classList.contains('correct') || item.classList.contains('wrong')) return;
                if (item.dataset.error === 'true') {
                    item.classList.add('correct'); correct++; round++;
                    status.textContent = '🎯 Correto!';
                    if (round > 5) { active = false; clearInterval(timer); const usedTime = 30 - timeLeft; status.textContent = `✅ ${correct}/5 em ${usedTime}s!`; setTimeout(() => onComplete(correct, usedTime, lives), 1000); }
                    else { document.getElementById('eRound').textContent = round; setTimeout(genRound, 600); }
                } else {
                    item.classList.add('wrong'); lives--;
                    document.getElementById('eLives').textContent = lives;
                    status.textContent = '❌ -1 ❤️';
                    if (lives <= 0) {
                        active = false; clearInterval(timer);
                        status.textContent = `💀 Sem vidas! ${correct}/5`;
                        setTimeout(() => onComplete(correct, 30 - timeLeft, lives), 1000);
                    } else {
                        setTimeout(() => item.classList.remove('wrong'), 500);
                    }
                }
            });
            grid.appendChild(item);
        }
    }
    genRound();
    minigameCleanup = () => { active = false; clearInterval(timer); };
}

function startQueenMinigame() {
    if (gameMode === '1v1') { startQueen1v1(); return; }
    showScreen('miniGameArena');
    
    document.getElementById('miniGameTitle').textContent = '🐆 Math Fighter!';
    document.getElementById('miniGameInstructions').textContent = 'Responda a conta para atacar!';
    
    const container = document.getElementById('miniGameContainer');
    const status = document.getElementById('gameStatus');
    
    container.innerHTML = `
        <div class="math-game">
            <div class="fight-arena">
                <div class="fighter">
                    <div class="fighter-sprite" id="playerFighter">🐆</div>
                    <div class="health-bar"><div class="health-fill" id="playerHP" style="width:100%"></div></div>
                    <div style="color:white; font-weight:bold; margin-top:4px;">Você</div>
                </div>
                <div style="font-size:2.5rem;">⚔️</div>
                <div class="fighter">
                    <div class="fighter-sprite" id="botFighter">🐜</div>
                    <div class="health-bar"><div class="health-fill" id="botHP" style="width:100%"></div></div>
                    <div style="color:white; font-weight:bold; margin-top:4px;">Bot</div>
                </div>
            </div>
            <div class="math-question" id="mathQ"></div>
            <div class="answer-options" id="answers"></div>
        </div>
    `;
    
    let pHP = 100, bHP = 100, active = true, canAnswer = true;
    
    function genQuestion() {
        if (!active) return;
        canAnswer = true;
        
        const a = Math.floor(Math.random() * 5) + 1;
        const b = Math.floor(Math.random() * 5) + 1;
        const isAdd = Math.random() > 0.3;
        
        let answer, text;
        if (isAdd) { answer = a + b; text = `${a} + ${b} = ?`; }
        else { const big = Math.max(a,b), small = Math.min(a,b); answer = big - small; text = `${big} - ${small} = ?`; }
        
        document.getElementById('mathQ').textContent = text;
        
        const opts = [answer];
        while (opts.length < 3) {
            const w = answer + Math.floor(Math.random() * 5) - 2;
            if (w >= 0 && !opts.includes(w)) opts.push(w);
        }
        opts.sort(() => Math.random() - 0.5);
        
        const el = document.getElementById('answers');
        el.innerHTML = '';
        opts.forEach(o => {
            const btn = document.createElement('button');
            btn.className = 'answer-btn';
            btn.textContent = o;
            btn.addEventListener('click', () => checkAnswer(o, answer, btn));
            el.appendChild(btn);
        });
    }
    
    function checkAnswer(sel, correct, btn) {
        if (!active || !canAnswer) return;
        canAnswer = false;
        
        if (sel === correct) {
            btn.classList.add('correct');
            status.textContent = '💥 Ataque!';
            
            const pf = document.getElementById('playerFighter');
            pf.classList.add('attacking');
            setTimeout(() => pf.classList.remove('attacking'), 500);
            
            bHP = Math.max(0, bHP - 50);
            const hpEl = document.getElementById('botHP');
            hpEl.style.width = bHP + '%';
            if (bHP <= 30) hpEl.classList.add('low');
            
            if (bHP <= 0) {
                active = false;
                status.textContent = '🎉 Você venceu a luta!';
                setTimeout(() => endMinigame(true), 1000);
            } else {
                setTimeout(genQuestion, 1000);
            }
        } else {
            btn.classList.add('wrong');
            status.textContent = '❌ Errou! Bot ataca!';
            
            const bf = document.getElementById('botFighter');
            bf.classList.add('attacking');
            setTimeout(() => bf.classList.remove('attacking'), 500);
            
            pHP = Math.max(0, pHP - 35);
            const hpEl = document.getElementById('playerHP');
            hpEl.style.width = pHP + '%';
            if (pHP <= 30) hpEl.classList.add('low');
            
            if (pHP <= 0) {
                active = false;
                status.textContent = '😅 Bot venceu!';
                setTimeout(() => endMinigame(false), 1000);
            } else {
                setTimeout(genQuestion, 1000);
            }
        }
    }
    
    genQuestion();
    minigameCleanup = () => { active = false; };
}

function startQueen1v1() {
    const attacker = minigameData.attacker;
    runMathGame(attacker.color, (s1) => {
        player1Score1v1 = s1;
        const defColor = attacker.color === 'white' ? 'black' : 'white';
        showPlayerTransition(defColor, s1, () => {
            runMathGame(defColor, (s2) => {
                const won = compare1v1(s1, s2);
                endMinigame(won);
            });
        });
    });
}

function runMathGame(playerColor, onComplete) {
    showScreen('miniGameArena');
    const name = getColorName(playerColor);
    document.getElementById('miniGameTitle').textContent = '🐆 Math Fighter!';
    document.getElementById('miniGameInstructions').textContent = name + ' - 5 rodadas!';
    const container = document.getElementById('miniGameContainer');
    const status = document.getElementById('gameStatus');
    container.innerHTML = `
        <div class="math-game">
            <div style="font-weight:bold;font-size:1.1rem;color:var(--dark-brown);margin-bottom:8px;">
                Rodada: <span id="qRound">1</span>/5 | ❌ Erros: <span id="qErrors">0</span>/2
            </div>
            <div class="math-question" id="qMath"></div>
            <div class="answer-options" id="qAnswers"></div>
        </div>
    `;
    let round = 1, errors = 0, correct = 0, active = true, canAnswer = true;
    function genQ() {
        if (!active) return;
        canAnswer = true;
        const a = Math.floor(Math.random() * 5) + 1;
        const b = Math.floor(Math.random() * 5) + 1;
        const isAdd = Math.random() > 0.3;
        let answer, text;
        if (isAdd) { answer = a + b; text = `${a} + ${b} = ?`; }
        else { const big = Math.max(a,b), small = Math.min(a,b); answer = big - small; text = `${big} - ${small} = ?`; }
        document.getElementById('qMath').textContent = text;
        const opts = [answer];
        while (opts.length < 3) { const w = answer + Math.floor(Math.random() * 5) - 2; if (w >= 0 && !opts.includes(w)) opts.push(w); }
        opts.sort(() => Math.random() - 0.5);
        const el = document.getElementById('qAnswers');
        el.innerHTML = '';
        opts.forEach(o => {
            const btn = document.createElement('button');
            btn.className = 'answer-btn'; btn.textContent = o;
            btn.addEventListener('click', () => {
                if (!active || !canAnswer) return;
                canAnswer = false;
                if (o === answer) {
                    btn.classList.add('correct'); correct++; round++;
                    status.textContent = '✅ Correto!';
                    if (round > 5) { active = false; status.textContent = `${correct}/5 corretas!`; setTimeout(() => onComplete(correct), 1000); }
                    else { document.getElementById('qRound').textContent = round; setTimeout(genQ, 800); }
                } else {
                    btn.classList.add('wrong'); errors++;
                    document.getElementById('qErrors').textContent = errors;
                    status.textContent = '❌ Errou!';
                    if (errors >= 2) { active = false; status.textContent = `💀 2 erros! ${correct}/5`; setTimeout(() => onComplete(correct), 1000); }
                    else { round++; document.getElementById('qRound').textContent = round; setTimeout(genQ, 800); }
                }
            });
            el.appendChild(btn);
        });
    }
    genQ();
    minigameCleanup = () => { active = false; };
}

function getDotShape(total) {
    // Returns random shape positions (normalized 0-1)
    const shapes = {
        crown: [
            {x: 0.50, y: 0.15}, {x: 0.20, y: 0.35}, {x: 0.80, y: 0.35},
            {x: 0.10, y: 0.55}, {x: 0.90, y: 0.55}, {x: 0.30, y: 0.80},
            {x: 0.70, y: 0.80}, {x: 0.50, y: 0.50}
        ],
        butterfly: [
            {x: 0.50, y: 0.15}, {x: 0.25, y: 0.30}, {x: 0.75, y: 0.30},
            {x: 0.15, y: 0.55}, {x: 0.85, y: 0.55}, {x: 0.35, y: 0.75},
            {x: 0.65, y: 0.75}, {x: 0.50, y: 0.45}
        ],
        cat: [
            {x: 0.50, y: 0.15}, {x: 0.25, y: 0.25}, {x: 0.75, y: 0.25},
            {x: 0.35, y: 0.45}, {x: 0.65, y: 0.45}, {x: 0.30, y: 0.70},
            {x: 0.70, y: 0.70}, {x: 0.50, y: 0.85}
        ]
    };
    const keys = Object.keys(shapes);
    const name = keys[Math.floor(Math.random() * keys.length)];
    const shape = shapes[name];
    return { name, positions: shape.slice(0, total) };
}

function startKingMinigame() {
    if (gameMode === '1v1') { startKing1v1(); return; }
    showScreen('miniGameArena');
    
    document.getElementById('miniGameTitle').textContent = '🦁 Ligue os Pontos!';
    document.getElementById('miniGameInstructions').textContent = 'Clique nos números na ordem!';
    
    const container = document.getElementById('miniGameContainer');
    const status = document.getElementById('gameStatus');
    
    container.innerHTML = `<div class="dots-game" id="dotsGame"><canvas class="dots-canvas" id="dotsCanvas"></canvas></div>`;
    
    const game = document.getElementById('dotsGame');
    const canvas = document.getElementById('dotsCanvas');
    const ctx = canvas.getContext('2d');
    
    // Espera render para pegar dimensões
    setTimeout(() => {
        canvas.width = game.offsetWidth;
        canvas.height = game.offsetHeight;
        
        const total = 6;
        let current = 1;
        let active = true;
        const dots = [];
        const shape = getDotShape(total);
        const shapeName = shape.name === 'crown' ? '👑 Coroa' : shape.name === 'butterfly' ? '🦋 Borboleta' : '🐱 Gato';
        status.textContent = `Forma: ${shapeName}`;
        
        for (let i = 1; i <= total; i++) {
            const dot = document.createElement('div');
            dot.className = 'dot';
            dot.textContent = i;
            dot.dataset.num = i;
            
            const padding = 40;
            const pos = shape.positions[i - 1];
            const x = padding + pos.x * (game.offsetWidth - padding * 2 - 45);
            const y = padding + pos.y * (game.offsetHeight - padding * 2 - 45);
            dot.style.left = x + 'px';
            dot.style.top = y + 'px';
            
            dot.addEventListener('click', () => clickDot(dot));
            game.appendChild(dot);
            dots.push({ num: i, x: x + 22, y: y + 22 });
        }
        
        function clickDot(dot) {
            if (!active || dot.classList.contains('completed')) return;
            const n = +dot.dataset.num;
            
            if (n === current) {
                dot.classList.add('completed');
                
                if (current > 1) {
                    const prev = dots[current - 2];
                    const curr = dots[current - 1];
                    ctx.beginPath();
                    ctx.moveTo(prev.x, prev.y);
                    ctx.lineTo(curr.x, curr.y);
                    ctx.strokeStyle = '#FFD700';
                    ctx.lineWidth = 4;
                    ctx.lineCap = 'round';
                    ctx.stroke();
                }
                
                current++;
                status.textContent = `Ponto ${current - 1} de ${total}!`;
                
                if (current > total) {
                    active = false;
                    status.textContent = `🎉 ${shapeName} completa!`;
                    setTimeout(() => endMinigame(true), 1500);
                }
            } else {
                status.textContent = `Clique no número ${current}!`;
            }
        }
        
        minigameCleanup = () => { active = false; };
    }, 100);
}

function startKing1v1() {
    const attacker = minigameData.attacker;
    runDotsGame(attacker.color, (s1) => {
        player1Score1v1 = s1;
        const defColor = attacker.color === 'white' ? 'black' : 'white';
        showPlayerTransition(defColor, s1, () => {
            runDotsGame(defColor, (s2) => {
                const won = compare1v1(s1, s2);
                endMinigame(won);
            });
        });
    });
}

function runDotsGame(playerColor, onComplete) {
    showScreen('miniGameArena');
    const name = getColorName(playerColor);
    document.getElementById('miniGameTitle').textContent = '🦁 Ligue os Pontos!';
    document.getElementById('miniGameInstructions').textContent = name + ' - 1 erro = perde!';
    const container = document.getElementById('miniGameContainer');
    const status = document.getElementById('gameStatus');
    container.innerHTML = `<div class="dots-game" id="dGame"><canvas class="dots-canvas" id="dCanvas"></canvas></div>`;
    const game = document.getElementById('dGame');
    const canvas = document.getElementById('dCanvas');
    const ctx = canvas.getContext('2d');
    setTimeout(() => {
        canvas.width = game.offsetWidth;
        canvas.height = game.offsetHeight;
        const total = 8;
        let current = 1, active = true;
        const dots = [];
        const shape = getDotShape(total);
        const shapeName = shape.name === 'crown' ? '👑 Coroa' : shape.name === 'butterfly' ? '🦋 Borboleta' : '🐱 Gato';
        status.textContent = `Forma: ${shapeName}`;
        for (let i = 1; i <= total; i++) {
            const dot = document.createElement('div');
            dot.className = 'dot';
            dot.textContent = i;
            dot.dataset.num = i;
            const padding = 40;
            const pos = shape.positions[i - 1];
            const x = padding + pos.x * (game.offsetWidth - padding * 2 - 45);
            const y = padding + pos.y * (game.offsetHeight - padding * 2 - 45);
            dot.style.left = x + 'px';
            dot.style.top = y + 'px';
            dot.addEventListener('click', () => {
                if (!active || dot.classList.contains('completed')) return;
                const n = +dot.dataset.num;
                if (n === current) {
                    dot.classList.add('completed');
                    if (current > 1) {
                        const prev = dots[current - 2];
                        const curr = dots[current - 1];
                        ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(curr.x, curr.y);
                        ctx.strokeStyle = '#FFD700'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
                    }
                    current++;
                    status.textContent = `Ponto ${current - 1}/${total}!`;
                    if (current > total) { active = false; status.textContent = `🎉 ${shapeName} completa!`; setTimeout(() => onComplete(total), 1200); }
                } else {
                    active = false;
                    status.textContent = `❌ Errou! ${current - 1}/${total}`;
                    setTimeout(() => onComplete(current - 1), 1200);
                }
            });
            game.appendChild(dot);
            dots.push({ num: i, x: x + 22, y: y + 22 });
        }
        minigameCleanup = () => { active = false; };
    }, 100);
}

// ============================================
// FIM DE JOGO
// ============================================

function endGame(playerWon) {
    chessState.gameActive = false;
    gameLocked = true;
    
    const resultIcon = document.getElementById('resultIcon');
    const resultTitle = document.getElementById('resultTitle');
    const resultMessage = document.getElementById('resultMessage');
    
    if (gameMode === '1v1') {
        const winnerColor = playerWon ? 'white' : 'black';
        const winnerName = getColorName(winnerColor);
        resultIcon.textContent = '🏆';
        resultTitle.textContent = 'Fim de Jogo!';
        resultMessage.textContent = `${winnerName} venceram! 👑\n⭐ Pontuação: ${chessState.playerScore} x ${chessState.botScore}`;
    } else {
        if (playerWon) {
            resultIcon.textContent = '🏆';
            resultTitle.textContent = 'Parabéns! Você Venceu!';
            resultMessage.textContent = `Campeão do zoológico! 🦁⭐\nPontuação: ${chessState.playerScore}`;
        } else {
            resultIcon.textContent = '🎮';
            resultTitle.textContent = 'Fim de Jogo!';
            resultMessage.textContent = `Boa tentativa! 💪\nPontuação: ${chessState.playerScore}`;
        }
    }
    
    document.getElementById('continueBtn').onclick = () => {
        showScreen('startScreen');
        transitionTo(GameState.START_SCREEN);
        gameLocked = false;
    };
    
    showScreen('resultScreen');
    transitionTo(GameState.GAME_OVER);
    spawnConfetti();
}
