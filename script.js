const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- GAME STATE ---
let score = 0;
let lives = 3;
let level = 1;
let gameOver = false;
let levelComplete = false;
let isInvincible = false;

// --- GAME CONFIG ---
const gameDuration = 20000; // 20 seconds per level
const baseEnemySpeed = 2;
let enemySpeed = baseEnemySpeed;
let gameStartTime;
let enemySpawnerInterval;

// --- IMAGE ASSETS ---
const shipImage = new Image();
shipImage.src = 'ALIADO.PNG';
const enemyImage = new Image();
enemyImage.src = 'ENEMIGO.JPG';

let imagesLoadedCount = 0;
const totalImages = 2;

function imageLoaded() {
    imagesLoadedCount++;
    if (imagesLoadedCount === totalImages) {
        restartGame(); // Start game only when all images are loaded
    }
}

shipImage.onload = imageLoaded;
enemyImage.onload = imageLoaded;


// --- SPACESHIP ---
const shipWidth = 60 * 1.25; // Increased by 25%
const shipHeight = 30 * 1.25; // Increased by 25%
let shipX = (canvas.width - shipWidth) / 2;
const shipY = canvas.height - shipHeight - 10;
const shipSpeed = 7;
let shipBlink = false;

// --- PROJECTILES ---
const projectileWidth = 4;
const projectileHeight = 15;
const projectileSpeed = 10;
let projectiles = [];

// --- ENEMIES & EXPLOSIONS ---
const enemyRadius = 15 * 1.25; // Increased by 25%
let enemies = [];
let explosions = [];

// --- INPUT HANDLING ---
let leftPressed = false;
let rightPressed = false;
let spacePressed = false;
let canShoot = true;

document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'Left') leftPressed = true;
    else if (e.key === 'ArrowRight' || e.key === 'Right') rightPressed = true;
    else if (e.key === ' ' || e.key === 'Spacebar') spacePressed = true;
});

document.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'Left') leftPressed = false;
    else if (e.key === 'ArrowRight' || e.key === 'Right') rightPressed = false;
    else if (e.key === ' ' || e.key === 'Spacebar') {
        spacePressed = false;
        canShoot = true;
    }
});

// --- DRAWING FUNCTIONS ---
function drawShip() {
    if (isInvincible) {
        shipBlink = !shipBlink;
        if (shipBlink) return;
    }
    // Draw the ship image
    ctx.drawImage(shipImage, shipX, shipY, shipWidth, shipHeight);
}

function drawProjectiles() {
    for (const p of projectiles) {
        ctx.fillStyle = '#00FFFF';
        ctx.shadowColor = '#00FFFF';
        ctx.shadowBlur = 10;
        ctx.fillRect(p.x, p.y, p.width, p.height);
        ctx.shadowBlur = 0;
    }
}

function drawEnemies() {
    for (const enemy of enemies) {
        // Draw the enemy image, centered on its (x,y)
        ctx.drawImage(enemyImage, enemy.x - enemy.radius, enemy.y - enemy.radius, enemy.radius * 2, enemy.radius * 2);
    }
}

function drawExplosions() {
    for (const explosion of explosions) {
        ctx.beginPath();
        ctx.arc(explosion.x, explosion.y, explosion.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 165, 0, ${explosion.opacity})`;
        ctx.fill();
    }
}

function drawHUD() {
    ctx.font = "20px monospace";
    ctx.fillStyle = "white";
    ctx.textAlign = "left";
    ctx.fillText(`Score: ${score}`, 10, 30);
    ctx.fillText(`Level: ${level}`, 10, 60);
    ctx.textAlign = "right";
    ctx.fillText(`Lives: ${'♥'.repeat(lives)}`, canvas.width - 10, 30);

    if (levelComplete && !gameOver) {
        ctx.font = "48px monospace";
        ctx.fillStyle = "white";
        ctx.textAlign = "center";
        ctx.fillText(`Level ${level} Complete`, canvas.width / 2, canvas.height / 2);
    }
    if (gameOver) {
        ctx.font = "48px monospace";
        ctx.fillStyle = "red";
        ctx.textAlign = "center";
        ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 20);
        ctx.font = "24px monospace";
        ctx.fillText(`Final Score: ${score}`, canvas.width / 2, canvas.height / 2 + 20);
    }
}

// --- GAME LOGIC ---
function createProjectile() {
    projectiles.push({ x: shipX + shipWidth / 2 - projectileWidth / 2, y: shipY, width: projectileWidth, height: projectileHeight, speed: projectileSpeed });
}

function createEnemy() {
    const x = Math.random() * (canvas.width - enemyRadius * 2) + enemyRadius;
    enemies.push({ x, y: -enemyRadius, radius: enemyRadius, speed: enemySpeed });
}

function createExplosion(x, y) {
    explosions.push({ x, y, radius: 20, opacity: 1 });
}

function handleLifeLost() {
    lives--;
    if (lives <= 0) {
        gameOver = true;
        setTimeout(restartGame, 3000); // Restart after 3s
        return;
    }
    
    // Reset for next life
    shipX = (canvas.width - shipWidth) / 2;
    enemies = [];
    projectiles = [];
    isInvincible = true;
    setTimeout(() => { isInvincible = false; shipBlink = false; }, 2000); // 2 seconds of invincibility
}

function checkCollisions() {
    // Projectile-Enemy
    for (let i = projectiles.length - 1; i >= 0; i--) {
        for (let j = enemies.length - 1; j >= 0; j--) {
            const p = projectiles[i];
            const e = enemies[j];
            // Treat enemy image as a square bounding box
            const enemyLeft = e.x - e.radius;
            const enemyRight = e.x + e.radius;
            const enemyTop = e.y - e.radius;
            const enemyBottom = e.y + e.radius;

            // AABB collision
            if (p.x < enemyRight && p.x + p.width > enemyLeft &&
                p.y < enemyBottom && p.y + p.height > enemyTop) {
                createExplosion(e.x, e.y);
                score += 10;
                projectiles.splice(i, 1);
                enemies.splice(j, 1);
                break;
            }
        }
    }

    // Enemy-Ship
    if (isInvincible) return;
    for (const enemy of enemies) {
        // Ship's bounding box
        const shipLeft = shipX;
        const shipRight = shipX + shipWidth;
        const shipTop = shipY;
        const shipBottom = shipY + shipHeight;

        // Enemy's bounding box (assuming it's drawn as a square with side 2*radius)
        const enemyLeft = enemy.x - enemy.radius;
        const enemyRight = enemy.x + enemy.radius;
        const enemyTop = enemy.y - enemy.radius;
        const enemyBottom = enemy.y + enemy.radius;

        // AABB collision between ship and enemy image bounding boxes
        if (shipLeft < enemyRight && shipRight > enemyLeft &&
            shipTop < enemyBottom && shipBottom > enemyTop) {
            handleLifeLost();
            break;
        }
    }
}

function startNextLevel() {
    level++;
    levelComplete = false;
    enemySpeed = baseEnemySpeed * Math.pow(1.15, level - 1); // 15% faster each level
    
    shipX = (canvas.width - shipWidth) / 2;
    projectiles = [];
    enemies = [];
    explosions = [];

    gameStartTime = Date.now();
    if (enemySpawnerInterval) clearInterval(enemySpawnerInterval);
    enemySpawnerInterval = setInterval(createEnemy, 500);
    requestAnimationFrame(gameLoop); // <-- BUG 1 FIX: Restart the animation loop
}

function restartGame() {
    score = 0;
    lives = 3;
    level = 1;
    gameOver = false;
    levelComplete = false;
    enemySpeed = baseEnemySpeed;
    
    shipX = (canvas.width - shipWidth) / 2;
    projectiles = [];
    enemies = [];
    explosions = [];

    startGame();
}

function startGame() {
    gameStartTime = Date.now();
    if (enemySpawnerInterval) clearInterval(enemySpawnerInterval);
    enemySpawnerInterval = setInterval(createEnemy, 500);
    requestAnimationFrame(gameLoop);
}

// --- UPDATE & GAME LOOP ---
function update() {
    if (gameOver || levelComplete) {
        clearInterval(enemySpawnerInterval);
        return;
    }

    // Ship movement
    if (leftPressed && shipX > 0) shipX -= shipSpeed;
    if (rightPressed && shipX < canvas.width - shipWidth) shipX += shipSpeed;
    if (spacePressed && canShoot) {
        createProjectile();
        canShoot = false;
    }

    // Update entities
    projectiles = projectiles.filter(p => p.y + p.height > 0);
    projectiles.forEach(p => p.y -= p.speed);
    enemies = enemies.filter(e => e.y - e.radius < canvas.height);
    enemies.forEach(e => e.y += e.speed);
    explosions = explosions.filter(exp => exp.opacity > 0);
    explosions.forEach(exp => {
        exp.radius += 0.5;
        exp.opacity -= 0.02;
    });

    checkCollisions();

    // Check for level completion
    if (Date.now() - gameStartTime > gameDuration && !gameOver) { // <-- BUG 2 FIX: Prevent race condition
        levelComplete = true;
        setTimeout(startNextLevel, 3000); // Wait 3s then start next level
    }
}

function gameLoop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    if (!gameOver) {
        update();
        drawEnemies();
        drawShip();
        drawProjectiles();
        drawExplosions();
    }
    
    drawHUD();

    if (!gameOver && !levelComplete) {
        requestAnimationFrame(gameLoop);
    }
}

// --- START GAME ---
// The game starts after images are loaded, via imageLoaded()
// restartGame(); // Do not call here, called by imageLoaded