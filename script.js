document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const canvas = document.getElementById('tetris-canvas');
    const context = canvas.getContext('2d');
    const nextCanvas = document.getElementById('next-canvas');
    const nextContext = nextCanvas.getContext('2d');
    const scoreElement = document.getElementById('score');
    const startButton = document.getElementById('start-button');

    // Game Constants
    const COLS = 10;
    const ROWS = 20;
    const BLOCK_SIZE = 30; // px
    const STROKE_WIDTH = 2; // px for wireframe
    const LINE_COLOR = 'rgba(255, 255, 255, 0.8)';

    // Set canvas dimensions
    canvas.width = COLS * BLOCK_SIZE;
    canvas.height = ROWS * BLOCK_SIZE;

    // Tetrominoes (the shapes)
    const TETROMINOES = {
        'I': [[1, 1, 1, 1]],
        'J': [[1, 0, 0], [1, 1, 1]],
        'L': [[0, 0, 1], [1, 1, 1]],
        'O': [[1, 1], [1, 1]],
        'S': [[0, 1, 1], [1, 1, 0]],
        'T': [[0, 1, 0], [1, 1, 1]],
        'Z': [[1, 1, 0], [0, 1, 1]]
    };

    const COLORS = {
        'I': '#00ffff', 'J': '#0000ff', 'L': '#ff7f00',
        'O': '#ffff00', 'S': '#00ff00', 'T': '#800080', 'Z': '#ff0000'
    };

    // Game State
    let board;
    let currentPiece;
    let nextPiece;
    let score;
    let gameOver;

    let dropCounter;
    let dropInterval;
    let lastTime;

    // --- Drawing Functions ---

    function drawBlock(ctx, x, y, color, blockSize = BLOCK_SIZE, strokeWidth = STROKE_WIDTH) {
        ctx.strokeStyle = color;
        ctx.lineWidth = strokeWidth;
        // Add a slight inset to make the lines look sharper
        const inset = strokeWidth / 2;
        ctx.strokeRect(
            x * blockSize + inset,
            y * blockSize + inset,
            blockSize - strokeWidth,
            blockSize - strokeWidth
        );
    }

    function draw() {
        // Clear main canvas with a transparent overlay to create a ghosting effect
        context.fillStyle = 'rgba(0, 0, 0, 0.25)';
        context.fillRect(0, 0, canvas.width, canvas.height);

        // Draw the board (placed pieces)
        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                if (board[y][x]) {
                    drawBlock(context, x, y, board[y][x]);
                }
            }
        }

        // Draw the current piece
        if (currentPiece) {
            for (let y = 0; y < currentPiece.matrix.length; y++) {
                for (let x = 0; x < currentPiece.matrix[y].length; x++) {
                    if (currentPiece.matrix[y][x]) {
                        drawBlock(context, currentPiece.x + x, currentPiece.y + y, currentPiece.color);
                    }
                }
            }
        }
    }

    function drawNextPiece() {
        const nextBlockSize = nextCanvas.width / 4.5;
        nextContext.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
        if (nextPiece) {
            const matrix = nextPiece.matrix;
            const color = nextPiece.color;
            const startX = (4.5 - matrix[0].length) / 2;
            const startY = (4.5 - matrix.length) / 2;

            for (let y = 0; y < matrix.length; y++) {
                for (let x = 0; x < matrix[y].length; x++) {
                    if (matrix[y][x]) {
                        drawBlock(nextContext, startX + x, startY + y, color, nextBlockSize, STROKE_WIDTH * 0.8);
                    }
                }
            }
        }
    }

    // --- Core Logic Functions ---

    function createEmptyBoard() {
        return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    }

    function createNewPiece() {
        const types = 'IJLOSTZ';
        const type = types[Math.floor(Math.random() * types.length)];
        return {
            matrix: TETROMINOES[type],
            color: COLORS[type],
            x: Math.floor(COLS / 2) - Math.floor(TETROMINOES[type][0].length / 2),
            y: 0
        };
    }

    function isValidMove(piece, offsetX, offsetY) {
        for (let y = 0; y < piece.matrix.length; y++) {
            for (let x = 0; x < piece.matrix[y].length; x++) {
                if (piece.matrix[y][x]) {
                    let newX = piece.x + x + offsetX;
                    let newY = piece.y + y + offsetY;
                    if (newX < 0 || newX >= COLS || newY >= ROWS || (newY >= 0 && board[newY][newX])) {
                        return false;
                    }
                }
            }
        }
        return true;
    }

    function placePiece() {
        for (let y = 0; y < currentPiece.matrix.length; y++) {
            for (let x = 0; x < currentPiece.matrix[y].length; x++) {
                if (currentPiece.matrix[y][x]) {
                    if (currentPiece.y + y < 0) {
                        // This indicates a game over from the top
                        gameOver = true;
                        return;
                    }
                    board[currentPiece.y + y][currentPiece.x + x] = currentPiece.color;
                }
            }
        }
    }

    function clearLines() {
        let linesCleared = 0;
        outer: for (let y = ROWS - 1; y >= 0; y--) {
            for (let x = 0; x < COLS; x++) {
                if (!board[y][x]) {
                    continue outer;
                }
            }
            const removedRow = board.splice(y, 1)[0].fill(0);
            board.unshift(removedRow);
            linesCleared++;
            y++;
        }
        if (linesCleared > 0) {
            // Scoring: 100 for 1, 300 for 2, 500 for 3, 800 for 4 (Tetris)
            score += linesCleared * 100 * (linesCleared > 1 ? (linesCleared / 2 + 0.5) : 1);
            scoreElement.innerText = Math.floor(score);
            // Increase speed slightly
            dropInterval *= 0.98;
        }
    }

    function rotate() {
        if (!currentPiece) return;
        const matrix = currentPiece.matrix;
        const N = matrix.length;
        const M = matrix[0].length;
        const newMatrix = Array.from({ length: M }, () => Array(N).fill(0));
        for (let y = 0; y < N; y++) {
            for (let x = 0; x < M; x++) {
                newMatrix[x][N - 1 - y] = matrix[y][x];
            }
        }
        const originalX = currentPiece.x;
        const originalMatrix = currentPiece.matrix;
        currentPiece.matrix = newMatrix;
        let offset = 1;
        while (!isValidMove(currentPiece, 0, 0)) {
            currentPiece.x += offset;
            offset = -(offset + (offset > 0 ? 1 : -1));
            if (Math.abs(offset) > M) {
                currentPiece.matrix = originalMatrix;
                currentPiece.x = originalX;
                return;
            }
        }
    }

    // --- Game Loop and Control ---

    function dropPiece() {
        if (!currentPiece || gameOver) return;
        if (!isValidMove(currentPiece, 0, 1)) {
            placePiece();
            if (gameOver) return;
            clearLines();
            currentPiece = nextPiece;
            nextPiece = createNewPiece();
            if (!isValidMove(currentPiece, 0, 0)) {
                gameOver = true;
            }
            drawNextPiece();
        } else {
            currentPiece.y++;
        }
        dropCounter = 0;
    }

    function hardDrop() {
        if (!currentPiece || gameOver) return;
        while (isValidMove(currentPiece, 0, 1)) {
            currentPiece.y++;
        }
        dropPiece();
    }

    function gameLoop(time = 0) {
        if (gameOver) {
            context.fillStyle = 'rgba(0, 0, 0, 0.8)';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.font = "2rem 'Jura'";
            context.fillStyle = 'white';
            context.textAlign = "center";
            context.fillText("GAME OVER", canvas.width / 2, canvas.height / 2);
            startButton.innerText = "START";
            return;
        }

        const deltaTime = time - lastTime;
        lastTime = time;
        dropCounter += deltaTime;

        if (dropCounter > dropInterval) {
            dropPiece();
        }

        draw();
        requestAnimationFrame(gameLoop);
    }

    function resetGame() {
        board = createEmptyBoard();
        score = 0;
        scoreElement.innerText = score;
        gameOver = false;
        currentPiece = createNewPiece();
        nextPiece = createNewPiece();
        dropCounter = 0;
        dropInterval = 1000;
        lastTime = 0;
        drawNextPiece();
    }

    function startGame() {
        // This function is also the restart button handler
        resetGame();
        gameLoop();
        startButton.innerText = "RESTART";
    }

    // --- Initial Screen ---
    function showStartScreen() {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = 'rgba(0, 0, 0, 0.5)';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.font = "1.5rem 'Jura'";
        context.fillStyle = 'white';
        context.textAlign = "center";
        context.fillText("PRESS START", canvas.width / 2, canvas.height / 2);
        gameOver = true; // Ensure game loop doesn't run
    }

    showStartScreen();

    // --- Event Listeners ---
    startButton.addEventListener('click', startGame);

    document.addEventListener('keydown', event => {
        if (gameOver || !currentPiece) return;

        let moved = false;
        switch (event.code) {
            case 'ArrowLeft':
                if (isValidMove(currentPiece, -1, 0)) {
                    currentPiece.x--;
                    moved = true;
                }
                break;
            case 'ArrowRight':
                if (isValidMove(currentPiece, 1, 0)) {
                    currentPiece.x++;
                    moved = true;
                }
                break;
            case 'ArrowDown':
                dropPiece();
                break;
            case 'ArrowUp':
                rotate();
                moved = true;
                break;
            case 'Space':
                event.preventDefault();
                hardDrop();
                break;
        }
        if (moved) {
            draw();
        }
    });

    // Mobile Controls
    const leftButton = document.getElementById('left-button');
    const rightButton = document.getElementById('right-button');
    const downButton = document.getElementById('down-button');
    const rotateButton = document.getElementById('rotate-button');

    leftButton.addEventListener('click', () => {
        if (gameOver || !currentPiece) return;
        if (isValidMove(currentPiece, -1, 0)) {
            currentPiece.x--;
            draw();
        }
    });
    rightButton.addEventListener('click', () => {
        if (gameOver || !currentPiece) return;
        if (isValidMove(currentPiece, 1, 0)) {
            currentPiece.x++;
            draw();
        }
    });
    downButton.addEventListener('click', () => {
        if (gameOver || !currentPiece) return;
        dropPiece();
        draw();
    });
    rotateButton.addEventListener('click', () => {
        if (gameOver || !currentPiece) return;
        rotate();
        draw();
    });
});
