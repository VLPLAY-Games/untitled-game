(function(){
    let difficulty = 'medium';
    let config = {};
    let playerMoney = 120;
    let playerBaseHp = 5000;
    let enemyBaseHp = 5000;
    const maxBaseHp = 5000;
    let isGameOver = false;
    let isGameRunning = false;
    let units = [];
    let unitIdCounter = 0;
    let lastTime = 0;
    let enemySpawnInterval = null;
    let moneyInterval = null;
    let animFrame = null;
    const lanesY = [50, 150, 250, 350];

    const TANK_TYPES = {
        light: { hp: 60, speed: 2.2, damage: 12, cost: 40, label: 'L', symbol: '▸', color: '#3399ff', width: 45, height: 30, attackCooldown: 1.0, siegeCooldown: 1.5, attackRange: 60 },
        medium: { hp: 100, speed: 1.5, damage: 18, cost: 60, label: 'M', symbol: '⬟', color: '#33cc66', width: 50, height: 34, attackCooldown: 0.8, siegeCooldown: 1.2, attackRange: 65 },
        heavy: { hp: 160, speed: 0.9, damage: 28, cost: 80, label: 'H', symbol: '⬛', color: '#ff9933', width: 55, height: 38, attackCooldown: 1.2, siegeCooldown: 1.8, attackRange: 55 },
        rocket: { hp: 120, speed: 0.6, damage: 40, cost: 110, label: 'R', symbol: '▲', color: '#ff4466', width: 52, height: 36, attackCooldown: 1.8, siegeCooldown: 2.5, attackRange: 80 }
    };

    function getConfig(diff) {
        switch(diff) {
            case 'easy': return { startMoney: 200, enemySpawnInterval: 4000, baseHp: 5000, enemyRocketChance: 0.15 };
            case 'hard': return { startMoney: 60, enemySpawnInterval: 2000, baseHp: 5000, enemyRocketChance: 0.40 };
            default: return { startMoney: 120, enemySpawnInterval: 3000, baseHp: 5000, enemyRocketChance: 0.25 };
        }
    }

    function initGame(diff) {
        difficulty = diff;
        config = getConfig(diff);
        playerMoney = config.startMoney;
        playerBaseHp = config.baseHp;
        enemyBaseHp = config.baseHp;
        isGameOver = false;
        isGameRunning = true;
        units = [];
        unitIdCounter = 0;
        lastTime = 0;
        document.getElementById('game-status').style.color = '#00ffcc';
        document.getElementById('game-status').innerText = 'БИТВА ИДЕТ';
        document.getElementById('p-base-hp').style.width = '100%';
        document.getElementById('e-base-hp').style.width = '100%';
        document.getElementById('p-base-hp-text').innerText = config.baseHp;
        document.getElementById('e-base-hp-text').innerText = config.baseHp;
        document.querySelectorAll('.unit').forEach(el => el.remove());
        updateUI();
        if (moneyInterval) clearInterval(moneyInterval);
        moneyInterval = setInterval(addMoney, 1000);
        if (enemySpawnInterval) clearInterval(enemySpawnInterval);
        enemySpawnInterval = setInterval(enemyAiLogic, config.enemySpawnInterval);
        if (animFrame) cancelAnimationFrame(animFrame);
        requestAnimationFrame(gameLoop);
    }

    function addMoney() {
        if (!isGameRunning || isGameOver) return;
        playerMoney += 12;
        updateUI();
    }

    function updateUI() {
        document.getElementById('money-display').innerText = playerMoney;
        for (let type of ['light', 'medium', 'heavy', 'rocket']) {
            const btn = document.getElementById('btn-' + type);
            if (btn) btn.disabled = playerMoney < TANK_TYPES[type].cost;
        }
    }

    function spawnUnit(side, laneIndex, type) {
        const stats = TANK_TYPES[type];
        const id = 'u_' + unitIdCounter++;
        const unitObj = {
            id, side, lane: laneIndex, type,
            x: side === 'player' ? 82 : 800 - 82 - stats.width,
            y: lanesY[laneIndex] - (stats.height/2),
            hp: stats.hp, maxHp: stats.hp,
            speed: side === 'player' ? stats.speed : -stats.speed,
            damage: stats.damage,
            width: stats.width, height: stats.height,
            attackCooldown: stats.attackCooldown,
            siegeCooldown: stats.siegeCooldown,
            attackRange: stats.attackRange,
            attackTimer: 0, siegeTimer: 0,
            isFighting: false, isBesieging: false,
            target: null
        };
        units.push(unitObj);
        const container = document.getElementById('game-container');
        const el = document.createElement('div');
        el.id = id;
        el.className = 'unit ' + side;
        el.style.top = unitObj.y + 'px';
        el.style.left = unitObj.x + 'px';
        el.style.width = stats.width + 'px';
        el.style.height = stats.height + 'px';
        el.style.position = 'absolute';
        el.style.background = stats.color;
        el.style.border = '2px solid ' + (side === 'player' ? '#66aaff' : '#ff7777');
        const symbolSpan = document.createElement('div');
        symbolSpan.className = 'unit-symbol';
        symbolSpan.innerText = stats.symbol;
        el.appendChild(symbolSpan);
        const hpBar = document.createElement('div');
        hpBar.className = 'unit-hp-bar';
        const hpFill = document.createElement('div');
        hpFill.className = 'unit-hp-fill';
        hpFill.id = 'fill_' + id;
        hpBar.appendChild(hpFill);
        el.appendChild(hpBar);
        const hpText = document.createElement('div');
        hpText.className = 'unit-hp-text';
        hpText.id = 'hptext_' + id;
        hpText.innerText = Math.floor(unitObj.hp) + '/' + unitObj.maxHp;
        el.appendChild(hpText);
        container.appendChild(el);
    }

    function enemyAiLogic() {
        if (!isGameRunning || isGameOver) return;
        const lane = Math.floor(Math.random() * 4);
        let types = ['light', 'medium', 'heavy'];
        if (Math.random() < config.enemyRocketChance) types.push('rocket');
        const type = types[Math.floor(Math.random() * types.length)];
        spawnUnit('enemy', lane, type);
    }

    function gameLoop(timestamp) {
        if (!isGameRunning) return;
        if (isGameOver) {
            animFrame = requestAnimationFrame(gameLoop);
            return;
        }
        if (lastTime === 0) lastTime = timestamp;
        let delta = (timestamp - lastTime) / 1000;
        if (delta > 0.05) delta = 0.05;
        lastTime = timestamp;

        units.forEach(u => { u.isFighting = false; u.isBesieging = false; u.target = null; });

        for (let i = 0; i < units.length; i++) {
            for (let j = i+1; j < units.length; j++) {
                const u1 = units[i], u2 = units[j];
                if (u1.lane !== u2.lane || u1.side === u2.side) continue;
                const dx = (u1.x + u1.width/2) - (u2.x + u2.width/2);
                const dy = (u1.y + u1.height/2) - (u2.y + u2.height/2);
                const dist = Math.sqrt(dx*dx + dy*dy);
                const range = u1.attackRange + u2.attackRange;
                if (dist <= range) {
                    u1.isFighting = true;
                    u2.isFighting = true;
                    u1.target = u2;
                    u2.target = u1;
                }
            }
        }

        for (let u of units) {
            if (u.isFighting && u.target) {
                u.attackTimer -= delta;
                if (u.attackTimer <= 0) {
                    u.target.hp -= u.damage;
                    u.attackTimer = u.attackCooldown;
                }
            } else {
                u.attackTimer = 0;
            }
        }

        for (let i = units.length - 1; i >= 0; i--) {
            const u = units[i];
            if (u.hp <= 0) {
                const el = document.getElementById(u.id);
                if (el) el.remove();
                units.splice(i, 1);
                continue;
            }
            const fill = document.getElementById('fill_' + u.id);
            if (fill) fill.style.width = Math.max(0, (u.hp/u.maxHp)*100) + '%';
            const hpText = document.getElementById('hptext_' + u.id);
            if (hpText) hpText.innerText = Math.floor(u.hp) + '/' + u.maxHp;

            if (!u.isFighting) {
                if (u.side === 'player' && (u.x + u.width) >= 720) {
                    u.isBesieging = true;
                    u.siegeTimer -= delta;
                    if (u.siegeTimer <= 0) {
                        enemyBaseHp -= u.damage;
                        u.siegeTimer = u.siegeCooldown;
                    }
                } else if (u.side === 'enemy' && u.x <= 80) {
                    u.isBesieging = true;
                    u.siegeTimer -= delta;
                    if (u.siegeTimer <= 0) {
                        playerBaseHp -= u.damage;
                        u.siegeTimer = u.siegeCooldown;
                    }
                } else {
                    u.siegeTimer = 0;
                }
            } else {
                u.siegeTimer = 0;
            }

            if (!u.isFighting && !u.isBesieging) {
                u.x += u.speed * delta * 60;
            }
            const el = document.getElementById(u.id);
            if (el) el.style.left = u.x + 'px';
        }

        playerBaseHp = Math.max(0, playerBaseHp);
        enemyBaseHp = Math.max(0, enemyBaseHp);
        document.getElementById('p-base-hp').style.width = (playerBaseHp/maxBaseHp*100) + '%';
        document.getElementById('e-base-hp').style.width = (enemyBaseHp/maxBaseHp*100) + '%';
        document.getElementById('p-base-hp-text').innerText = Math.floor(playerBaseHp);
        document.getElementById('e-base-hp-text').innerText = Math.floor(enemyBaseHp);

        if (playerBaseHp <= 0) endGame('ПОРАЖЕНИЕ! ВРАГ УНИЧТОЖИЛ ШТАБ');
        if (enemyBaseHp <= 0) endGame('ПОБЕДА! ВРАЖЕСКАЯ БАЗА УНИЧТОЖЕНА');

        animFrame = requestAnimationFrame(gameLoop);
    }

    function endGame(text) {
        if (isGameOver) return;
        isGameOver = true;
        isGameRunning = false;
        document.getElementById('game-status').innerText = text;
        document.getElementById('game-status').style.color = '#ff3333';
        if (moneyInterval) clearInterval(moneyInterval);
        if (enemySpawnInterval) clearInterval(enemySpawnInterval);
    }

    function resetToMenu() {
        isGameRunning = false;
        if (moneyInterval) clearInterval(moneyInterval);
        if (enemySpawnInterval) clearInterval(enemySpawnInterval);
        if (animFrame) cancelAnimationFrame(animFrame);
        document.getElementById('game-screen').style.display = 'none';
        document.getElementById('menu-screen').style.display = 'flex';
        document.querySelectorAll('.unit').forEach(el => el.remove());
    }

    document.addEventListener('DOMContentLoaded', function() {
        const menuScreen = document.getElementById('menu-screen');
        const gameScreen = document.getElementById('game-screen');
        const diffButtons = document.querySelectorAll('.difficulty-buttons button');
        const startBtn = document.getElementById('start-game');
        const backBtn = document.getElementById('btn-back-menu');

        diffButtons.forEach(btn => {
            btn.addEventListener('click', function() {
                diffButtons.forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                difficulty = this.dataset.diff;
            });
        });

        startBtn.addEventListener('click', function() {
            menuScreen.style.display = 'none';
            gameScreen.style.display = 'flex';
            initGame(difficulty);
        });

        backBtn.addEventListener('click', resetToMenu);

        document.querySelectorAll('.spawn-btn').forEach(btn => {
            btn.addEventListener('dragstart', function(e) {
                if (this.disabled) { e.preventDefault(); return false; }
                e.dataTransfer.setData('text/plain', this.dataset.type);
                e.dataTransfer.effectAllowed = 'copy';
                this.style.opacity = '0.6';
            });
            btn.addEventListener('dragend', function(e) {
                this.style.opacity = '1';
                document.querySelectorAll('.lane').forEach(l => l.classList.remove('drag-over'));
            });
        });

        document.querySelectorAll('.lane').forEach(lane => {
            lane.addEventListener('dragover', function(e) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                this.classList.add('drag-over');
            });
            lane.addEventListener('dragleave', function(e) {
                this.classList.remove('drag-over');
            });
            lane.addEventListener('drop', function(e) {
                e.preventDefault();
                this.classList.remove('drag-over');
                const type = e.dataTransfer.getData('text/plain');
                if (!type || !isGameRunning || isGameOver) return;
                const stats = TANK_TYPES[type];
                if (!stats) return;
                if (playerMoney < stats.cost) {
                    alert('Недостаточно ресурсов!');
                    return;
                }
                const laneIndex = parseInt(this.dataset.lane);
                if (isNaN(laneIndex)) return;
                playerMoney -= stats.cost;
                spawnUnit('player', laneIndex, type);
                updateUI();
            });
        });

        document.addEventListener('dragover', function(e) { e.preventDefault(); });
        document.addEventListener('drop', function(e) { e.preventDefault(); });

        menuScreen.style.display = 'flex';
        gameScreen.style.display = 'none';
    });
})();