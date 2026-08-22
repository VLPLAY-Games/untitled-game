(function(){
    const LEVELS = [];
    for (let i = 0; i < 25; i++) {
        const baseHp = 3000 + i * 120;
        const startMoney = 120 + i * 8;
        const reward = 20 + i * 3;
        let enemyTypes;
        if (i < 5) enemyTypes = ['light','medium'];
        else if (i < 10) enemyTypes = ['light','medium','heavy'];
        else if (i < 15) enemyTypes = ['medium','heavy','rocket'];
        else if (i < 20) enemyTypes = ['heavy','rocket','artillery'];
        else enemyTypes = ['heavy','rocket','artillery','jet'];
        const interval = Math.max(1800, 3500 - i * 60);
        LEVELS.push({ startMoney, baseHp, enemyTypes, reward, interval });
    }

    const TANK_TYPES = {
        light: { hp: 60, speed: 1.8, damage: 12, cost: 40, width: 40, height: 28, attackCooldown: 1.0, siegeCooldown: 1.5, attackRange: 60 },
        medium: { hp: 100, speed: 1.2, damage: 18, cost: 60, width: 46, height: 32, attackCooldown: 0.8, siegeCooldown: 1.2, attackRange: 65 },
        heavy: { hp: 160, speed: 0.8, damage: 28, cost: 80, width: 52, height: 36, attackCooldown: 1.2, siegeCooldown: 1.8, attackRange: 55 },
        rocket: { hp: 120, speed: 0.5, damage: 40, cost: 110, width: 50, height: 34, attackCooldown: 1.8, siegeCooldown: 2.5, attackRange: 80 },
        artillery: { hp: 80, speed: 0.35, damage: 55, cost: 150, width: 54, height: 38, attackCooldown: 2.5, siegeCooldown: 3.0, attackRange: 90 },
        jet: { hp: 70, speed: 2.8, damage: 25, cost: 200, width: 48, height: 26, attackCooldown: 0.6, siegeCooldown: 1.0, attackRange: 70 }
    };

    const SHOP_PRICES = { heavy: 80, rocket: 120, artillery: 200, jet: 300 };
    const ALL_UNITS = ['light','medium','heavy','rocket','artillery','jet'];
    let unlockedUnits = ['light','medium'];
    let completedLevels = [];
    let coins = 0;
    let currentLevel = 0;
    let difficulty = 'normal';
    let baseUpgradeLevel = 1;
    let baseUpgradeMaxHp = 3000;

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
    let enemyBaseHpMax = 0;
    const lanesY = [50, 150, 250, 350];
    const CONTAINER_WIDTH = 1120;
    const LEFT_BASE = 80;
    const RIGHT_BASE = CONTAINER_WIDTH - 80;

    function loadProgress() {
        try {
            const data = JSON.parse(localStorage.getItem('laneDefenseProgress'));
            if (data) {
                coins = data.coins || 0;
                unlockedUnits = data.unlocked || ['light','medium'];
                completedLevels = data.completed || [];
                currentLevel = data.currentLevel || 0;
                difficulty = data.difficulty || 'normal';
                baseUpgradeLevel = data.baseUpgradeLevel || 1;
            }
        } catch(e) {}
        document.getElementById('diff-'+difficulty).checked = true;
        updateBaseMaxHp();
    }
    function saveProgress() {
        try {
            localStorage.setItem('laneDefenseProgress', JSON.stringify({
                coins, unlocked: unlockedUnits, completed: completedLevels,
                currentLevel, difficulty, baseUpgradeLevel
            }));
        } catch(e) {}
    }

    function updateBaseMaxHp() {
        baseUpgradeMaxHp = 3000 + (baseUpgradeLevel - 1) * 500;
        if (baseUpgradeMaxHp > 10000) baseUpgradeMaxHp = 10000;
    }

    function getUpgradeCost() {
        return 200 + (baseUpgradeLevel - 1) * 150;
    }

    function getLevelConfig(index) { return LEVELS[index] || LEVELS[0]; }

    function getDifficultyMultiplier() {
        switch(difficulty) {
            case 'easy': return 1.4;
            case 'hard': return 0.6;
            default: return 1.0;
        }
    }

    function getRewardMultiplier() {
        switch(difficulty) {
            case 'easy': return 1.5;
            case 'hard': return 0.7;
            default: return 1.0;
        }
    }

    function initGame(levelIndex) {
        currentLevel = levelIndex;
        levelConfig = getLevelConfig(levelIndex);
        playerMoney = levelConfig.startMoney;
        maxBaseHp = baseUpgradeMaxHp;
        playerBaseHp = maxBaseHp;
        enemyBaseHpMax = levelConfig.baseHp;
        enemyBaseHp = enemyBaseHpMax;
        isGameOver = false;
        gameRunning = true;
        units = [];
        unitIdCounter = 0;
        lastTime = 0;
        enemyTimer = 0;
        const baseInterval = levelConfig.interval || 3000;
        enemySpawnInterval = Math.round(baseInterval * getDifficultyMultiplier());
        document.getElementById('game-status').textContent = 'BATTLE';
        document.getElementById('game-status').style.color = '#00ffcc';
        document.getElementById('level-label').textContent = levelIndex+1;
        document.getElementById('p-base-hp').style.width = '100%';
        document.getElementById('e-base-hp').style.width = '100%';
        document.getElementById('p-base-hp-text').textContent = maxBaseHp;
        document.getElementById('e-base-hp-text').textContent = enemyBaseHp;
        document.querySelectorAll('.unit').forEach(el => el.remove());
        updateUI();
        if (moneyInterval) clearInterval(moneyInterval);
        moneyInterval = setInterval(addMoney, 1000);
        if (animFrame) cancelAnimationFrame(animFrame);
        requestAnimationFrame(gameLoop);
    }

    function addMoney() {
        if (!gameRunning || isGameOver) return;
        playerMoney += 10;
        updateUI();
    }

    function updateUI() {
        document.getElementById('money-display').textContent = playerMoney;
        const allowed = levelConfig.enemyTypes || ['light','medium'];
        for (let type of ALL_UNITS) {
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

    function animateAttack(unitEl) {
        if (!unitEl) return;
        const body = unitEl.querySelector('.tank-body');
        if (body) {
            body.classList.remove('shooting');
            void body.offsetWidth;
            body.classList.add('shooting');
            setTimeout(() => body.classList.remove('shooting'), 300);
        }
    }

    function animateDamage(targetEl) {
        if (!targetEl) return;
        targetEl.classList.remove('taking-damage', 'hit');
        void targetEl.offsetWidth;
        targetEl.classList.add('taking-damage');
        setTimeout(() => targetEl.classList.remove('taking-damage'), 300);
    }

    function animateBaseHit(side) {
        const baseEl = document.getElementById(side === 'player' ? 'player-base' : 'enemy-base');
        if (baseEl) {
            baseEl.classList.remove('hit');
            void baseEl.offsetWidth;
            baseEl.classList.add('hit');
            setTimeout(() => baseEl.classList.remove('hit'), 300);
        }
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
                    const attackerEl = document.getElementById(u.id);
                    animateAttack(attackerEl);
                    const targetEl = document.getElementById(u.target.id);
                    animateDamage(targetEl);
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
                        const attackerEl = document.getElementById(u.id);
                        animateAttack(attackerEl);
                        animateBaseHit('enemy');
                    }
                } else if (u.side === 'enemy' && u.x <= LEFT_BASE + 2) {
                    u.besieging = true;
                    u.siegeTimer -= delta;
                    if (u.siegeTimer <= 0) {
                        playerBaseHp -= u.damage;
                        u.siegeTimer = u.siegeCooldown;
                        const attackerEl = document.getElementById(u.id);
                        animateAttack(attackerEl);
                        animateBaseHit('player');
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
        document.getElementById('e-base-hp').style.width = (enemyBaseHp/enemyBaseHpMax*100) + '%';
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
            let reward = levelConfig.reward || 20;
            reward = Math.round(reward * getRewardMultiplier());
            coins += reward;
            if (!completedLevels.includes(currentLevel)) {
                completedLevels.push(currentLevel);
                if (currentLevel + 1 < LEVELS.length && !completedLevels.includes(currentLevel+1)) {
                    completedLevels.push(currentLevel+1);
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
        document.querySelectorAll('.screen').forEach(s => s.style.display = 'none');
        document.getElementById('menu-screen').style.display = 'flex';
        document.getElementById('menu-coins').textContent = coins;
        saveProgress();
    }

    function showLevelSelect() {
        document.querySelectorAll('.screen').forEach(s => s.style.display = 'none');
        document.getElementById('level-screen').style.display = 'flex';
        renderLevels();
    }

    function showShop() {
        document.querySelectorAll('.screen').forEach(s => s.style.display = 'none');
        document.getElementById('shop-screen').style.display = 'flex';
        renderShop();
        updateShopBaseInfo();
    }

    function showSettings() {
        document.querySelectorAll('.screen').forEach(s => s.style.display = 'none');
        document.getElementById('settings-screen').style.display = 'flex';
    }

    function renderLevels() {
        const grid = document.getElementById('level-grid');
        grid.innerHTML = '';
        for (let i = 0; i < LEVELS.length; i++) {
            const btn = document.createElement('div');
            btn.className = 'level-btn';
            const unlocked = i === 0 || completedLevels.includes(i-1) || completedLevels.includes(i);
            const completed = completedLevels.includes(i);
            if (!unlocked) btn.classList.add('locked');
            if (completed) btn.classList.add('completed');
            if (i === currentLevel && unlocked) btn.classList.add('current');
            btn.innerHTML = `<div class="lv-num">${i+1}</div><div class="lv-status">${completed ? '✓' : (unlocked ? '▶' : '🔒')}</div>`;
            btn.dataset.index = i;
            btn.addEventListener('click', function() {
                const idx = parseInt(this.dataset.index);
                if (!(idx === 0 || completedLevels.includes(idx-1) || completedLevels.includes(idx))) return;
                currentLevel = idx;
                document.getElementById('level-name').textContent = 'Level '+(idx+1);
                const reward = LEVELS[idx].reward;
                const finalReward = Math.round(reward * getRewardMultiplier());
                document.getElementById('level-reward').textContent = 'Reward: '+finalReward+' coins';
                document.getElementById('btn-play-level').dataset.index = idx;
                renderLevels();
            });
            grid.appendChild(btn);
        }
        document.getElementById('level-name').textContent = 'Level '+(currentLevel+1);
        const reward = LEVELS[currentLevel].reward;
        const finalReward = Math.round(reward * getRewardMultiplier());
        document.getElementById('level-reward').textContent = 'Reward: '+finalReward+' coins';
        document.getElementById('btn-play-level').dataset.index = currentLevel;
    }

    function renderShop() {
        const container = document.getElementById('shop-items');
        container.innerHTML = '';
        for (let type of ALL_UNITS) {
            if (type === 'light' || type === 'medium') continue;
            const unlocked = unlockedUnits.includes(type);
            const div = document.createElement('div');
            div.className = 'shop-item' + (unlocked ? ' unlocked' : '');
            const name = type.charAt(0).toUpperCase()+type.slice(1);
            div.innerHTML = `<div>${name}</div>`;
            if (!unlocked) {
                const price = SHOP_PRICES[type] || 999;
                div.innerHTML += `<div class="cost">${price} coins</div>`;
                const btn = document.createElement('button');
                btn.textContent = 'Buy';
                btn.disabled = coins < price;
                btn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    if (coins >= price) {
                        coins -= price;
                        unlockedUnits.push(type);
                        saveProgress();
                        renderShop();
                        updateShopBaseInfo();
                        document.getElementById('shop-coins-display').textContent = coins;
                        document.getElementById('menu-coins').textContent = coins;
                    }
                });
                div.appendChild(btn);
            } else {
                div.innerHTML += `<span style="color:#00ff66;">✓ Unlocked</span>`;
            }
            container.appendChild(div);
        }
        document.getElementById('shop-coins-display').textContent = coins;
        updateShopBaseInfo();
    }

    function updateShopBaseInfo() {
        document.getElementById('base-hp-level').textContent = baseUpgradeLevel;
        document.getElementById('base-hp-current').textContent = baseUpgradeMaxHp;
        const cost = getUpgradeCost();
        document.getElementById('upgrade-cost').textContent = cost;
        const btn = document.getElementById('btn-upgrade-base');
        btn.disabled = coins < cost || baseUpgradeLevel >= 15;
        if (baseUpgradeLevel >= 15) btn.textContent = 'Max Level';
        else btn.textContent = 'Upgrade (cost: '+cost+' coins)';
    }

    document.addEventListener('DOMContentLoaded', function() {
        loadProgress();

        document.getElementById('btn-play').addEventListener('click', showLevelSelect);
        document.getElementById('btn-shop').addEventListener('click', showShop);
        document.getElementById('btn-settings').addEventListener('click', showSettings);

        document.getElementById('btn-play-level').addEventListener('click', function() {
            const idx = parseInt(this.dataset.index);
            if (isNaN(idx)) return;
            if (!(idx === 0 || completedLevels.includes(idx-1) || completedLevels.includes(idx))) return;
            document.querySelectorAll('.screen').forEach(s => s.style.display = 'none');
            document.getElementById('game-screen').style.display = 'flex';
            initGame(idx);
        });
        document.getElementById('btn-back-menu-level').addEventListener('click', showMenu);

        document.getElementById('btn-back-shop').addEventListener('click', showMenu);

        document.getElementById('btn-upgrade-base').addEventListener('click', function() {
            const cost = getUpgradeCost();
            if (coins >= cost && baseUpgradeLevel < 15) {
                coins -= cost;
                baseUpgradeLevel++;
                updateBaseMaxHp();
                saveProgress();
                updateShopBaseInfo();
                document.getElementById('shop-coins-display').textContent = coins;
                document.getElementById('menu-coins').textContent = coins;
            }
        });

        document.querySelectorAll('input[name="difficulty"]').forEach(radio => {
            radio.addEventListener('change', function() {
                difficulty = this.value;
                saveProgress();
                if (document.getElementById('level-screen').style.display !== 'none') {
                    renderLevels();
                }
            });
        });
        document.getElementById('btn-back-settings').addEventListener('click', showMenu);

        document.getElementById('btn-back-game').addEventListener('click', function() {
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

        document.querySelectorAll('.screen').forEach(s => s.style.display = 'none');
        document.getElementById('menu-screen').style.display = 'flex';
        document.getElementById('menu-coins').textContent = coins;
        renderLevels();
        updateShopBaseInfo();
    });
})();