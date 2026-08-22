(function(){
    const LEVELS = [
        { startMoney: 120, baseHp: 3000, enemyInterval: 3500, enemyTypes: ['light','medium'], reward: 30, allowedUnits: ['light','medium'] },
        { startMoney: 130, baseHp: 3200, enemyInterval: 3200, enemyTypes: ['light','medium','heavy'], reward: 35, allowedUnits: ['light','medium','heavy'] },
        { startMoney: 140, baseHp: 3400, enemyInterval: 3000, enemyTypes: ['light','medium','heavy'], reward: 40, allowedUnits: ['light','medium','heavy'] },
        { startMoney: 150, baseHp: 3600, enemyInterval: 2800, enemyTypes: ['light','medium','heavy','rocket'], reward: 45, allowedUnits: ['light','medium','heavy','rocket'] },
        { startMoney: 160, baseHp: 3800, enemyInterval: 2600, enemyTypes: ['medium','heavy','rocket'], reward: 50, allowedUnits: ['light','medium','heavy','rocket'] },
        { startMoney: 170, baseHp: 4000, enemyInterval: 2400, enemyTypes: ['heavy','rocket','artillery'], reward: 55, allowedUnits: ['medium','heavy','rocket','artillery'] },
        { startMoney: 180, baseHp: 4200, enemyInterval: 2200, enemyTypes: ['heavy','rocket','artillery','jet'], reward: 60, allowedUnits: ['heavy','rocket','artillery','jet'] },
        { startMoney: 200, baseHp: 4400, enemyInterval: 2000, enemyTypes: ['rocket','artillery','jet'], reward: 65, allowedUnits: ['rocket','artillery','jet'] },
        { startMoney: 220, baseHp: 4600, enemyInterval: 1800, enemyTypes: ['artillery','jet','heavy'], reward: 70, allowedUnits: ['rocket','artillery','jet'] },
        { startMoney: 250, baseHp: 5000, enemyInterval: 1500, enemyTypes: ['artillery','jet','rocket','heavy'], reward: 100, allowedUnits: ['light','medium','heavy','rocket','artillery','jet'] }
    ];

    const TANK_TYPES = {
        light: { hp: 60, speed: 2.2, damage: 12, cost: 40, label: 'L', width: 40, height: 28, attackCooldown: 1.0, siegeCooldown: 1.5, attackRange: 60 },
        medium: { hp: 100, speed: 1.5, damage: 18, cost: 60, label: 'M', width: 46, height: 32, attackCooldown: 0.8, siegeCooldown: 1.2, attackRange: 65 },
        heavy: { hp: 160, speed: 0.9, damage: 28, cost: 80, label: 'H', width: 52, height: 36, attackCooldown: 1.2, siegeCooldown: 1.8, attackRange: 55 },
        rocket: { hp: 120, speed: 0.6, damage: 40, cost: 110, label: 'R', width: 50, height: 34, attackCooldown: 1.8, siegeCooldown: 2.5, attackRange: 80 },
        artillery: { hp: 80, speed: 0.4, damage: 55, cost: 150, label: 'A', width: 54, height: 38, attackCooldown: 2.5, siegeCooldown: 3.0, attackRange: 90 },
        jet: { hp: 70, speed: 3.5, damage: 25, cost: 200, label: 'J', width: 48, height: 26, attackCooldown: 0.6, siegeCooldown: 1.0, attackRange: 70 }
    };

    let currentLevel = 0;
    let playerCoins = 0;
    let unlockedUnits = ['light','medium','heavy','rocket'];
    let completedLevels = [];
    let gameRunning = false;
    let isGameOver = false;
    let units = [];
    let unitIdCounter = 0;
    let playerMoney = 0;
    let playerBaseHp = 0;
    let enemyBaseHp = 0;
    let maxBaseHp = 0;
    let lastTime = 0;
    let enemyTimer = 0;
    let enemySpawnInterval = 0;
    let moneyInterval = null;
    let animFrame = null;
    let levelConfig = null;
    const lanesY = [50, 150, 250, 350];
    const CONTAINER_WIDTH = 1120;
    const LEFT_BASE = 80;
    const RIGHT_BASE = CONTAINER_WIDTH - 80;

    function loadProgress() {
        try {
            const data = JSON.parse(localStorage.getItem('laneDefenseProgress'));
            if (data) {
                playerCoins = data.coins || 0;
                unlockedUnits = data.unlocked || ['light','medium','heavy','rocket'];
                completedLevels = data.completed || [];
                currentLevel = data.currentLevel || 0;
            }
        } catch(e) {}
    }
    function saveProgress() {
        try {
            localStorage.setItem('laneDefenseProgress', JSON.stringify({
                coins: playerCoins,
                unlocked: unlockedUnits,
                completed: completedLevels,
                currentLevel: currentLevel
            }));
        } catch(e) {}
    }

    function getLevelConfig(index) {
        return LEVELS[index] || LEVELS[0];
    }

    function initGame(levelIndex) {
        currentLevel = levelIndex;
        levelConfig = getLevelConfig(levelIndex);
        playerMoney = levelConfig.startMoney;
        maxBaseHp = levelConfig.baseHp;
        playerBaseHp = maxBaseHp;
        enemyBaseHp = maxBaseHp;
        isGameOver = false;
        gameRunning = true;
        units = [];
        unitIdCounter = 0;
        lastTime = 0;
        enemyTimer = 0;
        enemySpawnInterval = levelConfig.enemyInterval;
        document.getElementById('game-status').textContent = 'BATTLE';
        document.getElementById('game-status').style.color = '#00ffcc';
        document.getElementById('level-label').textContent = levelIndex+1;
        document.getElementById('p-base-hp').style.width = '100%';
        document.getElementById('e-base-hp').style.width = '100%';
        document.getElementById('p-base-hp-text').textContent = maxBaseHp;
        document.getElementById('e-base-hp-text').textContent = maxBaseHp;
        document.querySelectorAll('.unit').forEach(el => el.remove());
        updateUI();
        if (moneyInterval) clearInterval(moneyInterval);
        moneyInterval = setInterval(addMoney, 1000);
        if (animFrame) cancelAnimationFrame(animFrame);
        requestAnimationFrame(gameLoop);
    }

    function addMoney() {
        if (!gameRunning || isGameOver) return;
        playerMoney += 8;
        updateUI();
    }

    function updateUI() {
        document.getElementById('money-display').textContent = playerMoney;
        const allowed = levelConfig.allowedUnits || [];
        for (let type of ['light','medium','heavy','rocket','artillery','jet']) {
            const btn = document.getElementById('btn-'+type);
            if (!btn) continue;
            const unlocked = unlockedUnits.includes(type);
            const allowedNow = allowed.includes(type);
            if (unlocked && allowedNow) {
                btn.style.display = 'flex';
                btn.disabled = playerMoney < TANK_TYPES[type].cost;
            } else {
                btn.style.display = 'none';
            }
        }
    }

    function spawnUnit(side, laneIndex, type) {
        const stats = TANK_TYPES[type];
        if (!stats) return;
        const id = 'u_' + unitIdCounter++;
        const x = side === 'player' ? LEFT_BASE + 2 : RIGHT_BASE - 2 - stats.width;
        const y = lanesY[laneIndex] - stats.height/2;
        const unit = {
            id, side, lane: laneIndex, type,
            x, y,
            hp: stats.hp, maxHp: stats.hp,
            speed: side === 'player' ? stats.speed : -stats.speed,
            damage: stats.damage,
            width: stats.width, height: stats.height,
            attackCooldown: stats.attackCooldown,
            siegeCooldown: stats.siegeCooldown,
            attackRange: stats.attackRange,
            attackTimer: 0, siegeTimer: 0,
            fighting: false, besieging: false,
            target: null
        };
        units.push(unit);
        const container = document.getElementById('game-container');
        const el = document.createElement('div');
        el.id = id;
        el.className = 'unit ' + side;
        el.style.left = x + 'px';
        el.style.top = y + 'px';
        el.style.width = stats.width + 'px';
        el.style.height = stats.height + 'px';
        const body = document.createElement('div');
        body.className = 'tank-body';
        const turret = document.createElement('div');
        turret.className = 'tank-turret';
        body.appendChild(turret);
        const barrel = document.createElement('div');
        barrel.className = 'tank-barrel';
        body.appendChild(barrel);
        el.appendChild(body);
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
        hpText.textContent = Math.floor(unit.hp)+'/'+unit.maxHp;
        el.appendChild(hpText);
        container.appendChild(el);
    }

    function enemyAiLogic() {
        if (!gameRunning || isGameOver) return;
        const types = levelConfig.enemyTypes || ['light','medium'];
        const type = types[Math.floor(Math.random() * types.length)];
        const lane = Math.floor(Math.random() * 4);
        spawnUnit('enemy', lane, type);
    }

    function gameLoop(timestamp) {
        if (!gameRunning) return;
        if (isGameOver) { animFrame = requestAnimationFrame(gameLoop); return; }
        if (lastTime === 0) lastTime = timestamp;
        let delta = (timestamp - lastTime) / 1000;
        if (delta > 0.05) delta = 0.05;
        lastTime = timestamp;

        enemyTimer -= delta * 1000;
        if (enemyTimer <= 0) {
            enemyAiLogic();
            enemyTimer = enemySpawnInterval;
        }

        units.forEach(u => { u.fighting = false; u.besieging = false; u.target = null; });

        for (let i = 0; i < units.length; i++) {
            for (let j = i+1; j < units.length; j++) {
                const u1 = units[i], u2 = units[j];
                if (u1.lane !== u2.lane || u1.side === u2.side) continue;
                const dx = (u1.x + u1.width/2) - (u2.x + u2.width/2);
                const dy = (u1.y + u1.height/2) - (u2.y + u2.height/2);
                const dist = Math.sqrt(dx*dx + dy*dy);
                const range = u1.attackRange + u2.attackRange;
                if (dist <= range) {
                    u1.fighting = true; u2.fighting = true;
                    u1.target = u2; u2.target = u1;
                }
            }
        }

        for (let u of units) {
            if (u.fighting && u.target) {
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
            if (hpText) hpText.textContent = Math.floor(u.hp)+'/'+u.maxHp;

            if (!u.fighting) {
                if (u.side === 'player' && (u.x + u.width) >= RIGHT_BASE - 2) {
                    u.besieging = true;
                    u.siegeTimer -= delta;
                    if (u.siegeTimer <= 0) {
                        enemyBaseHp -= u.damage;
                        u.siegeTimer = u.siegeCooldown;
                    }
                } else if (u.side === 'enemy' && u.x <= LEFT_BASE + 2) {
                    u.besieging = true;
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

            if (!u.fighting && !u.besieging) {
                u.x += u.speed * delta * 60;
            }
            const el = document.getElementById(u.id);
            if (el) el.style.left = u.x + 'px';
        }

        playerBaseHp = Math.max(0, playerBaseHp);
        enemyBaseHp = Math.max(0, enemyBaseHp);
        document.getElementById('p-base-hp').style.width = (playerBaseHp/maxBaseHp*100) + '%';
        document.getElementById('e-base-hp').style.width = (enemyBaseHp/maxBaseHp*100) + '%';
        document.getElementById('p-base-hp-text').textContent = Math.floor(playerBaseHp);
        document.getElementById('e-base-hp-text').textContent = Math.floor(enemyBaseHp);

        if (playerBaseHp <= 0) endGame(false);
        if (enemyBaseHp <= 0) endGame(true);

        animFrame = requestAnimationFrame(gameLoop);
    }

    function endGame(win) {
        if (isGameOver) return;
        isGameOver = true;
        gameRunning = false;
        if (moneyInterval) clearInterval(moneyInterval);
        const status = document.getElementById('game-status');
        if (win) {
            status.textContent = 'VICTORY!';
            status.style.color = '#00ff66';
            const reward = levelConfig.reward || 50;
            playerCoins += reward;
            if (!completedLevels.includes(currentLevel)) {
                completedLevels.push(currentLevel);
                if (currentLevel + 1 < LEVELS.length && !completedLevels.includes(currentLevel+1)) {
                    completedLevels.push(currentLevel+1); // unlock next
                }
            }
            saveProgress();
            setTimeout(() => {
                alert('Victory! +'+reward+' coins');
                showMenu();
            }, 300);
        } else {
            status.textContent = 'DEFEAT';
            status.style.color = '#ff3333';
            setTimeout(() => {
                alert('Defeat! Try again.');
                showMenu();
            }, 300);
        }
    }

    function showMenu() {
        gameRunning = false;
        if (moneyInterval) clearInterval(moneyInterval);
        if (animFrame) cancelAnimationFrame(animFrame);
        document.getElementById('game-screen').style.display = 'none';
        document.getElementById('menu-screen').style.display = 'flex';
        renderLevels();
        renderShop();
        document.getElementById('coins-display').textContent = playerCoins;
    }

    function renderLevels() {
        const grid = document.getElementById('level-grid');
        grid.innerHTML = '';
        for (let i = 0; i < LEVELS.length; i++) {
            const btn = document.createElement('div');
            btn.className = 'level-btn';
            const isCompleted = completedLevels.includes(i);
            const isUnlocked = i === 0 || completedLevels.includes(i-1) || completedLevels.includes(i);
            if (!isUnlocked) btn.classList.add('locked');
            if (isCompleted) btn.classList.add('completed');
            if (i === currentLevel && isUnlocked) btn.classList.add('current');
            btn.innerHTML = `<div class="lv-num">${i+1}</div><div class="lv-status">${isCompleted ? '✓' : (isUnlocked ? '▶' : '🔒')}</div>`;
            btn.dataset.index = i;
            btn.addEventListener('click', function() {
                const idx = parseInt(this.dataset.index);
                const unlocked = idx === 0 || completedLevels.includes(idx-1) || completedLevels.includes(idx);
                if (!unlocked) return;
                currentLevel = idx;
                const info = document.getElementById('level-info');
                document.getElementById('level-name').textContent = 'Level '+(idx+1);
                document.getElementById('level-reward').textContent = 'Reward: '+LEVELS[idx].reward+' coins';
                document.getElementById('btn-play-level').dataset.index = idx;
                renderLevels();
            });
            grid.appendChild(btn);
        }
        const info = document.getElementById('level-info');
        document.getElementById('level-name').textContent = 'Level '+(currentLevel+1);
        document.getElementById('level-reward').textContent = 'Reward: '+LEVELS[currentLevel].reward+' coins';
        document.getElementById('btn-play-level').dataset.index = currentLevel;
    }

    function renderShop() {
        const container = document.getElementById('shop-items');
        container.innerHTML = '';
        const allTypes = ['light','medium','heavy','rocket','artillery','jet'];
        const shopPrices = { artillery: 150, jet: 250 };
        for (let type of allTypes) {
            const unlocked = unlockedUnits.includes(type);
            const div = document.createElement('div');
            div.className = 'shop-item' + (unlocked ? ' unlocked' : '');
            const name = type.charAt(0).toUpperCase()+type.slice(1);
            div.innerHTML = `<div>${name}</div>`;
            if (!unlocked) {
                const price = shopPrices[type] || 999;
                div.innerHTML += `<div class="cost">${price} coins</div>`;
                const btn = document.createElement('button');
                btn.textContent = 'Buy';
                btn.disabled = playerCoins < price;
                btn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    if (playerCoins >= price) {
                        playerCoins -= price;
                        unlockedUnits.push(type);
                        saveProgress();
                        renderShop();
                        document.getElementById('coins-display').textContent = playerCoins;
                    }
                });
                div.appendChild(btn);
            } else {
                div.innerHTML += `<span style="color:#00ff66;">✓ Unlocked</span>`;
            }
            container.appendChild(div);
        }
        document.getElementById('coins-display').textContent = playerCoins;
    }

    document.addEventListener('DOMContentLoaded', function() {
        loadProgress();
        const menuScreen = document.getElementById('menu-screen');
        const gameScreen = document.getElementById('game-screen');
        const btnLevels = document.getElementById('btn-levels');
        const btnShop = document.getElementById('btn-shop');
        const levelsPanel = document.getElementById('levels-panel');
        const shopPanel = document.getElementById('shop-panel');
        const btnPlay = document.getElementById('btn-play-level');
        const backBtn = document.getElementById('btn-back-menu');

        btnLevels.addEventListener('click', function() {
            btnLevels.classList.add('active');
            btnShop.classList.remove('active');
            levelsPanel.style.display = 'block';
            shopPanel.style.display = 'none';
            renderLevels();
        });
        btnShop.addEventListener('click', function() {
            btnShop.classList.add('active');
            btnLevels.classList.remove('active');
            levelsPanel.style.display = 'none';
            shopPanel.style.display = 'block';
            renderShop();
        });

        btnPlay.addEventListener('click', function() {
            const idx = parseInt(this.dataset.index);
            if (isNaN(idx)) return;
            if (!(idx === 0 || completedLevels.includes(idx-1) || completedLevels.includes(idx))) return;
            menuScreen.style.display = 'none';
            gameScreen.style.display = 'flex';
            initGame(idx);
        });

        backBtn.addEventListener('click', function() {
            if (gameRunning) {
                if (confirm('Return to menu? Progress in this battle will be lost.')) {
                    showMenu();
                }
            } else {
                showMenu();
            }
        });

        document.querySelectorAll('.spawn-btn').forEach(btn => {
            btn.addEventListener('dragstart', function(e) {
                if (this.disabled) { e.preventDefault(); return false; }
                e.dataTransfer.setData('text/plain', this.dataset.type);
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
                this.classList.add('drag-over');
            });
            lane.addEventListener('dragleave', function(e) {
                this.classList.remove('drag-over');
            });
            lane.addEventListener('drop', function(e) {
                e.preventDefault();
                this.classList.remove('drag-over');
                const type = e.dataTransfer.getData('text/plain');
                if (!type || !gameRunning || isGameOver) return;
                const stats = TANK_TYPES[type];
                if (!stats) return;
                if (playerMoney < stats.cost) {
                    alert('Not enough resources!');
                    return;
                }
                const laneIndex = parseInt(this.dataset.lane);
                if (isNaN(laneIndex)) return;
                playerMoney -= stats.cost;
                spawnUnit('player', laneIndex, type);
                updateUI();
            });
        });

        document.addEventListener('dragover', e => e.preventDefault());
        document.addEventListener('drop', e => e.preventDefault());

        renderLevels();
        renderShop();
        document.getElementById('coins-display').textContent = playerCoins;
        menuScreen.style.display = 'flex';
        gameScreen.style.display = 'none';
        btnLevels.classList.add('active');
        levelsPanel.style.display = 'block';
        shopPanel.style.display = 'none';
    });
})();