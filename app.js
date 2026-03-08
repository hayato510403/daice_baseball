// --- グローバル変数 ---
let gameState = {
    teams: {
        A: { name: "Aチーム", lineup: [], pitcher: null, benchFielders: [], benchPitchers: [], score: Array(9).fill(0), totalScore: 0, orderIndex: 0 },
        B: { name: "Bチーム", lineup: [], pitcher: null, benchFielders: [], benchPitchers: [], score: Array(9).fill(0), totalScore: 0, orderIndex: 0 }
    },
    inning: 1,      // 1〜9
    isTop: true,    // true=先攻(A), false=後攻(B)
    outs: 0,
    bases: [null, null, null], // [0]:1塁, [1]:2塁, [2]:3塁 (null or player object)
    fateGrid: [],
    isGameOver: false,
    subTargetTeam: null, // 交代操作中のチーム
    playMode: 2,         // 1: 1人用, 2: 2人用
    playerTeam: null     // 1人用時のプレイヤー使用チーム ("A" or "B")
};

// 打撃力ごとの内訳設定
const POWER_DISTRIBUTION = {
    1: { walk: 1, hit: 4, double: 2, triple: 1, hr: 1, out: 27 },
    2: { walk: 2, hit: 4, double: 3, triple: 2, hr: 1, out: 24 },
    3: { walk: 2, hit: 5, double: 4, triple: 1, hr: 2, out: 22 }
};

const ACTION_MAP = {
    "out": { label: "アウト", class: "fate-val-out", textClass: "result-out" },
    "walk": { label: "四球", class: "fate-val-walk", textClass: "result-hit" },
    "hit": { label: "ヒット", class: "fate-val-hit", textClass: "result-hit" },
    "double": { label: "２ベース", class: "fate-val-2b", textClass: "result-hit" },
    "triple": { label: "３ベース", class: "fate-val-3b", textClass: "result-hit" },
    "hr": { label: "ホームラン", class: "fate-val-hr", textClass: "result-hr" }
};

const POSITIONS = ['DH', '捕', '一', '二', '三', '遊', '左', '中', '右'];

// --- 初期化・イベントリスナー ---
document.addEventListener("DOMContentLoaded", () => {
    initSetupInputs();
    document.getElementById("start-btn").addEventListener("click", startGame);
    document.getElementById("sample-a-btn").addEventListener("click", () => fillSampleData('A'));
    document.getElementById("sample-b-btn").addEventListener("click", () => fillSampleData('B'));
    document.getElementById("roll-btn").addEventListener("click", handleRoll);
    document.getElementById("restart-btn").addEventListener("click", resetGame);
});

function initSetupInputs() {
    ['A', 'B'].forEach(team => {
        const container = document.getElementById(`team${team}-inputs`);
        container.innerHTML = "";

        // スタメン (1〜9番)
        let html = `<h3>🌟 スタメン (1〜9番)</h3>`;
        for (let i = 1; i <= 9; i++) {
            let posOptions = POSITIONS.map(p => `<option value="${p}">${p}</option>`).join('');
            html += `
                <div class="player-input-row" style="margin-bottom: 5px; flex-wrap: wrap;">
                    <span class="player-order" style="width: 25px;">${i}.</span>
                    <select id="t${team}-p${i}-pos" class="player-power-select" style="width: 60px;">${posOptions}</select>
                    <input type="text" id="t${team}-p${i}-name" class="player-name-input" placeholder="選手${i}" style="width: 100px;">
                    <select id="t${team}-p${i}-power" class="player-power-select">
                        <option value="1">打力 1</option>
                        <option value="2">打力 2</option>
                        <option value="3">打力 3</option>
                    </select>
                </div>
            `;
        }

        // 先発投手
        html += `
            <h3 style="margin-top: 15px;">⚾️ 先発投手</h3>
            <div class="player-input-row">
                <span class="player-order" style="width: 25px;">投</span>
                <input type="text" id="t${team}-pitcher-name" class="player-name-input" placeholder="先発投手" style="width: 100px;">
            </div>
        `;

        // 控え野手
        html += `<h3 style="margin-top: 15px;">🪑 控え野手 (4名)</h3>`;
        for (let i = 1; i <= 4; i++) {
            html += `
                <div class="player-input-row" style="margin-bottom: 5px;">
                    <span class="player-order" style="width: 25px;">控${i}</span>
                    <input type="text" id="t${team}-fbench${i}-name" class="player-name-input" placeholder="控え野手${i}" style="width: 100px;">
                    <select id="t${team}-fbench${i}-power" class="player-power-select">
                        <option value="1">打力 1</option>
                        <option value="2">打力 2</option>
                        <option value="3" selected>打力 3</option>
                    </select>
                </div>
            `;
        }

        // 控え投手
        html += `<h3 style="margin-top: 15px;"> bullpen 控え投手 (6名)</h3>`;
        for (let i = 1; i <= 6; i++) {
            html += `
                <div class="player-input-row" style="margin-bottom: 5px;">
                    <span class="player-order" style="width: 25px;">投${i}</span>
                    <input type="text" id="t${team}-pbench${i}-name" class="player-name-input" placeholder="控え投手${i}" style="width: 100px;">
                </div>
            `;
        }

        container.innerHTML = html;
    });
}

function fillSampleData(team) {
    if (team === 'A') {
        // 2026 WBC 3/8 試合 日本代表
        const listA = [
            { name: "大谷 翔平", p: "DH", pw: 3 },
            { name: "近藤 健介", p: "右", pw: 3 },
            { name: "鈴木 誠也", p: "中", pw: 3 },
            { name: "吉田 正尚", p: "左", pw: 3 },
            { name: "岡本 和真", p: "三", pw: 3 },
            { name: "村上 宗隆", p: "一", pw: 3 },
            { name: "牧 秀悟", p: "二", pw: 2 },
            { name: "源田 壮亮", p: "遊", pw: 1 },
            { name: "坂本 誠志郎", p: "捕", pw: 1 }
        ];
        for (let i = 1; i <= 9; i++) {
            document.getElementById(`tA-p${i}-name`).value = listA[i - 1].name;
            document.getElementById(`tA-p${i}-pos`).value = listA[i - 1].p;
            document.getElementById(`tA-p${i}-power`).value = listA[i - 1].pw;
        }
        document.getElementById(`tA-pitcher-name`).value = "山本 由伸";

        const benchF = [
            { name: "佐藤 輝明", pw: 3 }, { name: "小園 海斗", pw: 2 },
            { name: "森下 翔太", pw: 3 }, { name: "周東 佑京", pw: 1 }
        ];
        for (let i = 1; i <= 4; i++) {
            document.getElementById(`tA-fbench${i}-name`).value = benchF[i - 1].name;
            document.getElementById(`tA-fbench${i}-power`).value = benchF[i - 1].pw;
        }

        const benchP = ["種市 篤暉", "菅野 智之", "髙橋 宏斗", "伊藤 大海", "菊池 雄星", "大勢"];
        for (let i = 1; i <= 6; i++) document.getElementById(`tA-pbench${i}-name`).value = benchP[i - 1];

    } else {
        // 2026 WBC 3/8 試合 アメリカ代表
        const listB = [
            { name: "P.クロウ＝アームストロング", p: "中", pw: 2 },
            { name: "ボビー・ウィットJr.", p: "遊", pw: 3 },
            { name: "アーロン・ジャッジ", p: "右", pw: 3 },
            { name: "ブライス・ハーパー", p: "一", pw: 3 },
            { name: "カイル・シュワーバー", p: "DH", pw: 3 },
            { name: "カイル・タッカー", p: "左", pw: 3 },
            { name: "アーニー・クレメント", p: "二", pw: 2 },
            { name: "G.ヘンダーソン", p: "三", pw: 3 },
            { name: "カル・ラレー", p: "捕", pw: 2 }
        ];
        for (let i = 1; i <= 9; i++) {
            document.getElementById(`tB-p${i}-name`).value = listB[i - 1].name;
            document.getElementById(`tB-p${i}-pos`).value = listB[i - 1].p;
            document.getElementById(`tB-p${i}-power`).value = listB[i - 1].pw;
        }
        document.getElementById(`tB-pitcher-name`).value = "T.スクーバル";

        const benchF = [
            { name: "A.ブレグマン", pw: 3 }, { name: "P.ゴールドシュミット", pw: 3 },
            { name: "B.バクストン", pw: 3 }, { name: "B.トゥラング", pw: 2 }
        ];
        for (let i = 1; i <= 4; i++) {
            document.getElementById(`tB-fbench${i}-name`).value = benchF[i - 1].name;
            document.getElementById(`tB-fbench${i}-power`).value = benchF[i - 1].pw;
        }

        const benchP = ["P.スキーンズ", "C.カーショウ", "M.ミラー", "C.ホームズ", "M.ワカ", "D.ベドナー"];
        for (let i = 1; i <= 6; i++) document.getElementById(`tB-pbench${i}-name`).value = benchP[i - 1];
    }
}

function parseSetup(team) {
    const data = { name: "", lineup: [], pitcher: null, benchFielders: [], benchPitchers: [] };
    data.name = document.getElementById(`team${team}-name`).value.trim() || `${team}チーム`;

    for (let i = 1; i <= 9; i++) {
        const name = document.getElementById(`t${team}-p${i}-name`).value.trim() || `選手${i}`;
        const pos = document.getElementById(`t${team}-p${i}-pos`).value;
        const power = parseInt(document.getElementById(`t${team}-p${i}-power`).value, 10) || 1;
        data.lineup.push({ id: `L${i}`, name, pos, power });
    }
    const pName = document.getElementById(`t${team}-pitcher-name`).value.trim() || "先発投手";
    data.pitcher = { id: `P0`, name: pName, pos: "投", power: 1 };

    for (let i = 1; i <= 4; i++) {
        const name = document.getElementById(`t${team}-fbench${i}-name`).value.trim();
        const power = parseInt(document.getElementById(`t${team}-fbench${i}-power`).value, 10);
        if (name) data.benchFielders.push({ id: `BF${i}`, name, pos: "控", power });
    }

    for (let i = 1; i <= 6; i++) {
        const name = document.getElementById(`t${team}-pbench${i}-name`).value.trim();
        if (name) data.benchPitchers.push({ id: `BP${i}`, name, pos: "投", power: 1 });
    }
    return data;
}

function startGame() {
    gameState.playMode = parseInt(document.querySelector('input[name="playMode"]:checked').value, 10);
    if (gameState.playMode === 1) {
        gameState.playerTeam = document.querySelector('input[name="playerTeam"]:checked').value;
    } else {
        gameState.playerTeam = null;
    }

    gameState.teams.A = { ...gameState.teams.A, ...parseSetup('A') };
    gameState.teams.B = { ...gameState.teams.B, ...parseSetup('B') };

    document.getElementById("display-teamA-name").textContent = gameState.teams.A.name;
    document.getElementById("display-teamB-name").textContent = gameState.teams.B.name;
    document.querySelector("#score-row-A .team-name-cell").textContent = gameState.teams.A.name;
    document.querySelector("#score-row-B .team-name-cell").textContent = gameState.teams.B.name;

    renderPlayerList('A');
    renderPlayerList('B');

    // Setup to Game Screen transition
    document.getElementById("setup-screen").classList.remove("active");
    document.getElementById("game-screen").classList.add("active");

    updateStatusUI();
    prepareNextBatter();
}

function renderPlayerList(teamId) {
    const listEl = document.getElementById(`team${teamId}-list`);
    listEl.innerHTML = "";
    const team = gameState.teams[teamId];
    const isBattingTeam = (gameState.isTop && teamId === 'A') || (!gameState.isTop && teamId === 'B');
    const currentIndex = team.orderIndex;

    team.lineup.forEach((p, idx) => {
        const li = document.createElement("li");
        li.innerHTML = `<span class="p-pos">[${p.pos}]</span> <span class="p-name">${idx + 1}. ${p.name}</span> <span class="p-power">打力${p.power}</span>`;
        if (isBattingTeam && idx === currentIndex) {
            li.classList.add("current-batter");
        }
        listEl.appendChild(li);
    });

    document.getElementById(`team${teamId}-pitcher-name`).textContent = team.pitcher.name;
}

// ---------------- 代打・継投 モーダルロジック ----------------
function openSubModal(teamId) {
    gameState.subTargetTeam = teamId;
    const team = gameState.teams[teamId];

    const targetSelect = document.getElementById("sub-target-select");
    const benchSelect = document.getElementById("sub-bench-select");
    targetSelect.innerHTML = "";
    benchSelect.innerHTML = "";

    // Target Options
    // Lineup
    team.lineup.forEach((p, idx) => {
        targetSelect.innerHTML += `<option value="L|${idx}">${idx + 1}番 [${p.pos}] ${p.name}</option>`;
    });
    // Pitcher
    targetSelect.innerHTML += `<option value="P|0">投手 ${team.pitcher.name}</option>`;

    // Bench Options
    benchSelect.innerHTML += `<optgroup label="控え野手">`;
    if (team.benchFielders.length === 0) benchSelect.innerHTML += `<option disabled>なし</option>`;
    team.benchFielders.forEach((p, idx) => {
        benchSelect.innerHTML += `<option value="BF|${idx}">[野手] ${p.name} (打力${p.power})</option>`;
    });
    benchSelect.innerHTML += `</optgroup>`;

    benchSelect.innerHTML += `<optgroup label="控え投手">`;
    if (team.benchPitchers.length === 0) benchSelect.innerHTML += `<option disabled>なし</option>`;
    team.benchPitchers.forEach((p, idx) => {
        benchSelect.innerHTML += `<option value="BP|${idx}">[投手] ${p.name}</option>`;
    });
    benchSelect.innerHTML += `</optgroup>`;

    document.getElementById("sub-modal").style.display = "flex";
}

function closeSubModal() {
    document.getElementById("sub-modal").style.display = "none";
    gameState.subTargetTeam = null;
}

function executeSub() {
    const team = gameState.teams[gameState.subTargetTeam];
    const targetVal = document.getElementById("sub-target-select").value;
    const benchVal = document.getElementById("sub-bench-select").value;

    if (!targetVal || !benchVal) {
        alert("交代対象と新しい選手を選択してください");
        return;
    }

    const [tType, tIdxStr] = targetVal.split('|');
    const [bType, bIdxStr] = benchVal.split('|');
    const tIdx = parseInt(tIdxStr, 10);
    const bIdx = parseInt(bIdxStr, 10);

    let incomingPlayer;
    if (bType === 'BF') {
        incomingPlayer = team.benchFielders[bIdx];
        team.benchFielders.splice(bIdx, 1); // remove from bench
    } else {
        incomingPlayer = team.benchPitchers[bIdx];
        team.benchPitchers.splice(bIdx, 1);
    }

    if (tType === 'L') {
        incomingPlayer.pos = team.lineup[tIdx].pos; // inherit position role temporarily (simplified)
        team.lineup[tIdx] = incomingPlayer;
    } else {
        incomingPlayer.pos = "投";
        team.pitcher = incomingPlayer;
    }

    // Replace bench with "used" if needed, but in baseball substituted players cannot return. 
    // They are just gone. (Our simple arrays handled the removal).

    closeSubModal();
    renderPlayerList(gameState.subTargetTeam);

    // If we substituted the batting team, update batter info if needed
    prepareNextBatter();
}

// ---------------- ゲームロジック ----------------
function updateStatusUI() {
    document.getElementById("inning-display").textContent = `${gameState.inning}回${gameState.isTop ? "表" : "裏"}`;

    const dots = document.querySelectorAll(".out-dot");
    dots.forEach((dot, idx) => {
        dot.classList.toggle("active", idx < gameState.outs);
    });

    const aScores = document.querySelectorAll("#score-row-A td:not(.team-name-cell):not(.total)");
    const bScores = document.querySelectorAll("#score-row-B td:not(.team-name-cell):not(.total)");

    for (let i = 0; i < 9; i++) {
        if (i < gameState.inning || (i === gameState.inning - 1 && !gameState.isTop)) {
            aScores[i].textContent = gameState.teams.A.score[i] !== undefined ? gameState.teams.A.score[i] : "";
            if (i < gameState.inning - 1 || (!gameState.isTop && i === gameState.inning - 1) || (gameState.isGameOver && i === 8)) {
                bScores[i].textContent = gameState.teams.B.score[i] !== undefined ? gameState.teams.B.score[i] : "";
            }
        }
    }
    document.querySelector("#score-row-A .total").textContent = gameState.teams.A.totalScore;
    document.querySelector("#score-row-B .total").textContent = gameState.teams.B.totalScore;

    document.getElementById("base-1").classList.toggle("occupied", !!gameState.bases[0]);
    document.getElementById("base-2").classList.toggle("occupied", !!gameState.bases[1]);
    document.getElementById("base-3").classList.toggle("occupied", !!gameState.bases[2]);
}

function getCurrentTeam() {
    return gameState.isTop ? gameState.teams.A : gameState.teams.B;
}

function prepareNextBatter() {
    const team = getCurrentTeam();
    const currentBatter = team.lineup[team.orderIndex];

    document.getElementById("current-batter-name").textContent = currentBatter.name;
    document.getElementById("current-batter-power").textContent = `打力: ${currentBatter.power}`;

    renderPlayerList('A');
    renderPlayerList('B');

    generateFateTable(currentBatter.power);
    document.getElementById("roll-btn").disabled = false;
}

function generateFateTable(power) {
    const dist = POWER_DISTRIBUTION[power] || POWER_DISTRIBUTION[1];
    let pool = [];
    for (let i = 0; i < dist.walk; i++) pool.push("walk");
    for (let i = 0; i < dist.hit; i++) pool.push("hit");
    for (let i = 0; i < dist.double; i++) pool.push("double");
    for (let i = 0; i < dist.triple; i++) pool.push("triple");
    for (let i = 0; i < dist.hr; i++) pool.push("hr");
    for (let i = 0; i < dist.out; i++) pool.push("out");

    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    gameState.fateGrid = [];
    const tableEl = document.getElementById("fate-table");
    tableEl.innerHTML = "";

    let thead = "<tr><th>D1\\D2</th>";
    for (let i = 1; i <= 6; i++) thead += `<th>${i}</th>`;
    thead += "</tr>";
    tableEl.innerHTML = thead;

    let poolIdx = 0;
    for (let row = 0; row < 6; row++) {
        let rowData = [];
        let tr = document.createElement("tr");
        let th = document.createElement("th");
        th.textContent = row + 1;
        tr.appendChild(th);

        for (let col = 0; col < 6; col++) {
            let action = pool[poolIdx++];
            rowData.push(action);
            let td = document.createElement("td");
            td.textContent = ACTION_MAP[action].label;
            td.className = ACTION_MAP[action].class;
            td.id = `fate-${row}-${col}`;
            tr.appendChild(td);
        }
        gameState.fateGrid.push(rowData);
        tableEl.appendChild(tr);
    }
}

async function handleRoll() {
    if (gameState.isGameOver) return;

    const rollBtn = document.getElementById("roll-btn");
    rollBtn.disabled = true;

    const die1El = document.getElementById("die1");
    const die2El = document.getElementById("die2");
    const resultEl = document.getElementById("action-result");

    die1El.classList.add("rolling");
    die2El.classList.add("rolling");
    resultEl.textContent = "祈れ...!";
    resultEl.className = "result-display";

    document.querySelectorAll(".highlight").forEach(el => el.classList.remove("highlight"));

    await new Promise(r => setTimeout(r, 1000));

    die1El.classList.remove("rolling");
    die2El.classList.remove("rolling");

    const rootVal1 = Math.floor(Math.random() * 6);
    const rootVal2 = Math.floor(Math.random() * 6);

    die1El.textContent = rootVal1 + 1;
    die2El.textContent = rootVal2 + 1;

    const actionKey = gameState.fateGrid[rootVal1][rootVal2];
    const actionDef = ACTION_MAP[actionKey];

    document.getElementById(`fate-${rootVal1}-${rootVal2}`).classList.add("highlight");

    let resultMsg = actionDef.label + "！";

    // 1人プレイ時の演出テキスト切り替え
    if (gameState.playMode === 1) {
        // 現在の攻撃チームがユーザーの選択したチームかどうか
        const isPlayerAttacking = (gameState.isTop && gameState.playerTeam === 'A') || (!gameState.isTop && gameState.playerTeam === 'B');

        if (actionKey === 'hr') {
            resultMsg = isPlayerAttacking ? "ホームラン！やった点をとったぞ！" : "無念、ホームランを打たれてしまった";
        } else if (actionKey === 'out') {
            resultMsg = isPlayerAttacking ? "あぁ、アウト..." : "よし、アウトを取った！";
        } else if (['hit', 'double', 'triple', 'walk'].includes(actionKey)) {
            resultMsg = isPlayerAttacking ? `よし！${actionDef.label}だ！` : `しまった、${actionDef.label}を許した...`;
        }
    }

    resultEl.textContent = resultMsg;
    resultEl.className = "result-display " + actionDef.textClass;

    await new Promise(r => setTimeout(r, 1000));

    processAction(actionKey);
}

function processAction(action) {
    if (action === "out") playSound("out");
    else if (action === "hr") playSound("hr");
    else playSound("hit");

    const team = getCurrentTeam();
    const currentBatter = team.lineup[team.orderIndex];
    let runsScored = 0;

    if (action === "out") {
        gameState.outs++;
    } else if (action === "walk") {
        if (gameState.bases[0]) {
            if (gameState.bases[1]) {
                if (gameState.bases[2]) {
                    runsScored++;
                }
                gameState.bases[2] = gameState.bases[1];
            }
            gameState.bases[1] = gameState.bases[0];
        }
        gameState.bases[0] = currentBatter;
    } else if (action === "hit") {
        if (gameState.bases[2]) runsScored++;
        gameState.bases[2] = gameState.bases[1];
        gameState.bases[1] = gameState.bases[0];
        gameState.bases[0] = currentBatter;
    } else if (action === "double") {
        if (gameState.bases[2]) runsScored++;
        if (gameState.bases[1]) runsScored++;
        gameState.bases[2] = gameState.bases[0];
        gameState.bases[1] = currentBatter;
        gameState.bases[0] = null;
    } else if (action === "triple") {
        if (gameState.bases[2]) runsScored++;
        if (gameState.bases[1]) runsScored++;
        if (gameState.bases[0]) runsScored++;
        gameState.bases[2] = currentBatter;
        gameState.bases[1] = null;
        gameState.bases[0] = null;
    } else if (action === "hr") {
        runsScored++;
        if (gameState.bases[0]) runsScored++;
        if (gameState.bases[1]) runsScored++;
        if (gameState.bases[2]) runsScored++;
        gameState.bases = [null, null, null];
    }

    if (runsScored > 0) {
        team.score[gameState.inning - 1] += runsScored;
        team.totalScore += runsScored;
        const resEl = document.getElementById("action-result");
        resEl.textContent += ` ＋${runsScored}点！`;
    }

    team.orderIndex = (team.orderIndex + 1) % team.lineup.length;

    if (checkGameEnd()) {
        showGameOver();
        return;
    }

    if (gameState.outs >= 3) {
        changeInning();
    } else {
        updateStatusUI();
        prepareNextBatter();
    }
}

function changeInning() {
    gameState.outs = 0;
    gameState.bases = [null, null, null];

    const resEl = document.getElementById("action-result");
    resEl.textContent = "スリーアウト チェンジ！";
    resEl.className = "result-display";

    setTimeout(() => {
        if (gameState.isTop) {
            gameState.isTop = false;
        } else {
            gameState.inning++;
            gameState.isTop = true;
        }

        if (checkGameEnd()) {
            showGameOver();
            return;
        }

        updateStatusUI();
        prepareNextBatter();
    }, 1500);
}

function checkGameEnd() {
    if (gameState.inning > 9) return true;
    if (gameState.inning === 9 && !gameState.isTop) {
        if (gameState.teams.B.totalScore > gameState.teams.A.totalScore) {
            return true;
        }
    }
    return false;
}

function showGameOver() {
    gameState.isGameOver = true;
    updateStatusUI();

    const aScore = gameState.teams.A.totalScore;
    const bScore = gameState.teams.B.totalScore;
    let winnerText = "引き分け！";
    if (aScore > bScore) winnerText = `${gameState.teams.A.name} の勝利！`;
    if (bScore > aScore) winnerText = `${gameState.teams.B.name} の勝利！`;

    document.getElementById("winner-text").textContent = winnerText;
    document.getElementById("final-score-text").innerHTML =
        `<span>${gameState.teams.A.name}: ${aScore}</span> <span> - </span> <span>${bScore} :${gameState.teams.B.name}</span>`;

    setTimeout(() => {
        document.getElementById("game-over-modal").classList.add("active");
    }, 1000);
}

function resetGame() {
    gameState = {
        teams: {
            A: { name: gameState.teams.A.name, lineup: gameState.teams.A.lineup, pitcher: gameState.teams.A.pitcher, benchFielders: gameState.teams.A.benchFielders, benchPitchers: gameState.teams.A.benchPitchers, score: Array(9).fill(0), totalScore: 0, orderIndex: 0 },
            B: { name: gameState.teams.B.name, lineup: gameState.teams.B.lineup, pitcher: gameState.teams.B.pitcher, benchFielders: gameState.teams.B.benchFielders, benchPitchers: gameState.teams.B.benchPitchers, score: Array(9).fill(0), totalScore: 0, orderIndex: 0 }
        },
        inning: 1,
        isTop: true,
        outs: 0,
        bases: [null, null, null],
        fateGrid: [],
        isGameOver: false,
        subTargetTeam: null,
        playMode: 2,
        playerTeam: null
    };

    document.getElementById("game-over-modal").classList.remove("active");
    document.getElementById("game-screen").classList.remove("active");
    document.getElementById("setup-screen").classList.add("active");
}

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    if (type === 'hit') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1500, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
        document.body.classList.add('flash-hit');
        setTimeout(() => document.body.classList.remove('flash-hit'), 200);

    } else if (type === 'hr') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(440, audioCtx.currentTime);
        osc.frequency.setValueAtTime(554, audioCtx.currentTime + 0.1);
        osc.frequency.setValueAtTime(659, audioCtx.currentTime + 0.2);
        osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.3);
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.6);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.6);
        document.body.classList.add('flash-hr');
        setTimeout(() => document.body.classList.remove('flash-hr'), 500);

    } else if (type === 'out') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, audioCtx.currentTime);
        osc.frequency.linearRampToValueAtTime(80, audioCtx.currentTime + 0.2);
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.2);
    }
}
