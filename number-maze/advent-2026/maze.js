const start_date = new Date("2026-12-01T00:00:00-08:00");
const current_time = new Date();
const days_since_start = Math.ceil((current_time - start_date) / 86400000);
const num_days = Math.min(Math.max(0, days_since_start), 25);
const levels = all_levels.slice(0, 1 + num_days);

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status_text = document.getElementById("status");
const time_text = document.getElementById("timeText");
const time_display = document.getElementById("time");
const upper_text = document.getElementById("introText");
const time_warning_text = document.getElementById("timeWarning");

const dark_button = document.getElementById("darkModeButton");
let dark_mode = false;
const op_color_button = document.getElementById("opColorsButton");
let op_colors = true;
let colors = {
    background: "white",
    wall: "black",
    target: "blue",
    "+": "green",
    "-": "magenta",
    "x": "darkorange",
    "/": "SlateBlue"
};

const hide_controls_button = document.getElementById("hideControlsButton");
const controls = document.getElementById("controls")
let controls_hidden = false;
if (localStorage.getItem("controlsHidden") === "true") {
    controls_hidden = true;
    controls.classList.toggle("hidden");
    hide_controls_button.textContent = "Show D-pad";
}

let adventLevelTimes;
let adventLevelSolved;
let lastTimestamp = Date.now();
localStorage.setItem("lastUpdateTimestamp", lastTimestamp);
let timeUpdated = false;

if (localStorage.getItem("adventLevelTimes") === null) {
    adventLevelTimes = {};
} else {
    adventLevelTimes = JSON.parse(localStorage.getItem("adventLevelTimes"));
}
if (localStorage.getItem("adventLevelSolved") === null) {
    adventLevelSolved = {};
} else {
    adventLevelSolved = JSON.parse(localStorage.getItem("adventLevelSolved"));
}

for (const level of levels) {
    if (!(adventLevelTimes.hasOwnProperty(level.id))) {
        adventLevelTimes[level.id] = 0;
    }
    if (!(adventLevelSolved.hasOwnProperty(level.id))) {
        adventLevelSolved[level.id] = 0;
    }
}
localStorage.setItem("adventLevelTimes", JSON.stringify(adventLevelTimes));
localStorage.setItem("adventLevelSolved", JSON.stringify(adventLevelSolved));

function show_time(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);

    const ss = seconds % 60;
    const ss_string = String(ss).padStart(2, "0");
    const minutes = Math.floor(seconds / 60);

    const mm = minutes % 60;
    const mm_string = String(mm).padStart(2, "0");
    const hh = Math.floor(minutes / 60);

    if (hh == 0) {
        return `${mm}:${ss_string}`;
    } else {
        return `${hh}:${mm_string}:${ss_string}`;
    }
}

setInterval(function () {
    const currentTimestamp = Date.now();
    const elapsed = currentTimestamp - lastTimestamp;
    localLastTimestamp = Number(localStorage.getItem("lastUpdateTimestamp"));
    if (timeUpdated && !(lastTimestamp === localLastTimestamp)) {
        time_warning_text.textContent = `Timer counting up too quickly? Check if you have other tabs open!`
    }
    lastTimestamp = currentTimestamp;
    localStorage.setItem("lastUpdateTimestamp", lastTimestamp);
    timeUpdated = true;
    if (!document.hidden) {
        adventLevelTimes = JSON.parse(localStorage.getItem("adventLevelTimes"));
        adventLevelSolved = JSON.parse(localStorage.getItem("adventLevelSolved"));

        if (!adventLevelSolved[level_id]) {
            adventLevelTimes[level_id] += elapsed;
            time_text.textContent = `Time elapsed`;
            time_display.textContent = `${show_time(adventLevelTimes[level_id])}`;
        }
        localStorage.setItem("adventLevelTimes", JSON.stringify(adventLevelTimes));
    }
}, 250);

let mouse_down = false;
let scratch_work = new Set();
let last_mouse_x = -1;
let last_mouse_y = -1;
let draw_mode = 0;

const level_select = document.getElementById("levelSelect");
const previous_level = document.getElementById("previousLevel");
const next_level = document.getElementById("nextLevel");
const reset_level = document.getElementById("resetLevel");

const up_button = document.getElementById("upButton");
const down_button = document.getElementById("downButton");
const left_button = document.getElementById("leftButton");
const right_button = document.getElementById("rightButton");
const undo_button = document.getElementById("undoButton");

const share_button = document.getElementById("share");
const share_copied = document.getElementById("shareCopied");
const share_all = document.getElementById("shareAll");
const share_all_copied = document.getElementById("shareAllCopied");

const tile_size = 50;
const wall_size = 5;
const wall_length = tile_size + wall_size
const tile_offset = wall_length / 2;
const half_wall_size = wall_size / 2;

let rect = canvas.getBoundingClientRect();
let scale_x = canvas.width / rect.width;
let scale_y = canvas.height / rect.height;

const player_size = 36;
const player_offset = tile_offset - player_size / 2;
const font_size = player_size * 0.75;

const player_num_rounder = new Intl.NumberFormat('en-US', {
    useGrouping: false,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
});

const status_num_rounder = new Intl.NumberFormat('en-US', {
    useGrouping: false,
    minimumFractionDigits: 0,
    maximumFractionDigits: 10
});

for (let i = 0; i < levels.length; i++) {
    const option = document.createElement("option");

    option.value = i;
    option.textContent = `Day ${i} - ${levels[i].title}`;

    level_select.appendChild(option);
}

let maze;
let height;
let width;
let default_height;
let default_width;
let target_x;
let target_y;
let walls_h;
let walls_v;
let start_num;
let target_num;
let player_x;
let player_y;
let player_num;
let intro_text;
let player_path;
let level_id;

function centerView() {
    requestAnimationFrame(() => {
        const scroller = document.scrollingElement;
        scroller.scrollLeft =
            (scroller.scrollWidth - scroller.clientWidth) / 2;
    });
}

function scalePixels() {
    default_width = width * tile_size + wall_size;
    default_height = height * tile_size + wall_size;
    dpr = window.devicePixelRatio * (window.visualViewport?.scale ?? 1);

    canvas.width = Math.floor(dpr * default_width);
    canvas.height = Math.floor(dpr * default_height);
    const display_width = Math.floor(Math.min(default_width, window.innerWidth * 0.9));
    canvas.style.width = `${display_width}px`;
    canvas.style.height = `${Math.floor(display_width * canvas.height / canvas.width)}px`;
    ctx.scale(dpr, dpr);
}

function initialize_maze(level_number) {
    let level_data = levels[level_number];

    maze = level_data.maze;
    height = maze.length;
    width = maze[0].length;
    target_x = width - 1;
    target_y = 0;

    scalePixels();

    ctx.textBaseline = "middle";
    ctx.textAlign = "center";

    walls_h = level_data.walls_h;
    walls_v = level_data.walls_v;

    start_num = level_data.start_num;
    target_num = level_data.target_num;

    player_x = 0;
    player_y = height - 1;
    player_num = start_num;

    intro_text = level_data.intro_text;

    level_id = level_data.id;

    player_path = [[player_x, player_y, start_num]];

    if (adventLevelSolved[level_id]) {
        time_text.textContent = `Solved in`
        time_display.textContent = `${show_time(adventLevelTimes[level_id])}!`;
        share_button.classList.toggle("hidden", false);
    } else {
        time_text.textContent = `Time elapsed`;
        time_display.textContent = `${show_time(adventLevelTimes[level_id])}`;
        share_button.classList.toggle("hidden", true);
    }
    share_copied.textContent = "";

    mouse_down = false;
    scratch_work = new Set();
    last_mouse_x = -1;
    last_mouse_y = -1;
    draw_mode = 0;

    share_all.classList.toggle("hidden", true);
    share_all_copied.innerText = "";
    if (level_number === 0) {
        intro_text += "\n <center><table> <style>td {padding: 2px 5px;} </style>";
        for (let i = 1; i < levels.length; i++) {
            const temp_id = levels[i].id;
            const temp_solved = adventLevelSolved[temp_id] ? show_time(adventLevelTimes[temp_id]) : "<span style='color: red'>Unsolved</span>";
            intro_text += `\n <tr><td style = 'text-align: center;'>Day ${i}</td> <td>${levels[i].title}</td> <td style='text-align: center;'>${temp_solved}</td></tr>`;
        }
        intro_text += "</table></center}";
        share_all.classList.toggle("hidden", false);
    }
    upper_text.innerHTML = intro_text;

    draw();
}

function avoidsPath(new_x, new_y) {
    for (let i = 0; i < player_path.length; i++) {
        if (player_path[i][0] == new_x && player_path[i][1] == new_y) {
            return false
        }
    }
    return true
}

function updateNum(old_num, new_x, new_y) {
    const current_text = maze[new_y][new_x];
    let new_num = old_num;
    if (current_text.length > 0) {
        oper_num = parseInt(current_text.slice(1), 10);
        if (current_text[0] == '+') {
            new_num = old_num + oper_num;
        } else if (current_text[0] == '-') {
            new_num = old_num - oper_num;
        } else if (current_text[0] == 'x') {
            new_num = old_num * oper_num;
        } else if (current_text[0] == '/') {
            new_num = old_num / oper_num;
        }
    }
    player_path.push([new_x, new_y, new_num]);
    return new_num;
}

function reverseNum(old_num, new_x, new_y) {
    const current_text = maze[new_y][new_x];
    let new_num = old_num;
    if (current_text.length > 0) {
        oper_num = parseInt(current_text.slice(1), 10);
        if (current_text[0] == '+') {
            new_num = old_num - oper_num;
        } else if (current_text[0] == '-') {
            new_num = old_num + oper_num;
        } else if (current_text[0] == 'x') {
            new_num = old_num / oper_num;
        } else if (current_text[0] == '/') {
            new_num = old_num * oper_num;
        }
    }
    return new_num;
}

function scratchNeighbors(endpoint_x, endpoint_y) {
    const up_neighbor = `${endpoint_x},${endpoint_y - 1},${endpoint_x},${endpoint_y}`;
    const down_neighbor = `${endpoint_x},${endpoint_y},${endpoint_x},${endpoint_y + 1}`;
    const left_neighbor = `${endpoint_x - 1},${endpoint_y},${endpoint_x},${endpoint_y}`;
    const right_neighbor = `${endpoint_x},${endpoint_y},${endpoint_x + 1},${endpoint_y}`;
    return [
        [up_neighbor, endpoint_x, endpoint_y - 1],
        [down_neighbor, endpoint_x, endpoint_y + 1],
        [left_neighbor, endpoint_x - 1, endpoint_y],
        [right_neighbor, endpoint_x + 1, endpoint_y]
    ];
}

async function draw() {
    updateScale();
    scalePixels();

    await document.fonts.load('48px "Roboto"');

    ctx.textBaseline = "middle";
    ctx.textAlign = "center";

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = colors.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // walls
    ctx.fillStyle = colors.wall;

    for (let j = 0; j < height + 1; j++) {
        for (let i = 0; i < width; i++) {
            if (walls_h[j][i]) {
                ctx.fillRect(i * tile_size, j * tile_size, wall_length, wall_size);
            }
        }
    }

    for (let j = 0; j < height; j++) {
        for (let i = 0; i < width + 1; i++) {
            if (walls_v[j][i]) {
                ctx.fillRect(i * tile_size, j * tile_size, wall_size, wall_length);
            }
        }
    }

    // scratch work lines
    ctx.strokeStyle = "lightgreen";
    ctx.lineWidth = wall_size;
    for (const entry of scratch_work) {
        const coords = entry.split(",").map(Number);
        let start_x = coords[0] * tile_size + tile_offset;
        let start_y = coords[1] * tile_size + tile_offset;
        let end_x = coords[2] * tile_size + tile_offset;
        let end_y = coords[3] * tile_size + tile_offset;
        if (coords[0] === coords[2]) {
            start_y -= half_wall_size;
            end_y += half_wall_size;
        } else {
            start_x -= half_wall_size;
            end_x -= half_wall_size;
        }
        ctx.beginPath();
        ctx.moveTo(start_x, start_y);
        ctx.lineTo(end_x, end_y);
        ctx.stroke();
    }

    // operations
    for (let j = 0; j < height; j++) {
        for (let i = 0; i < width; i++) {
            let cell_text = maze[j][i];
            if (j == target_y && i == target_x) {
                ctx.fillStyle = colors.target;
                cell_text = String(target_num);
            } else {
                if (op_colors) {
                    ctx.fillStyle = colors[cell_text[0]];
                } else {
                    ctx.fillStyle = colors.wall;
                }
            }
            ctx.font = `${font_size * (2.0 / Math.max(2, cell_text.length))}px Roboto`;
            ctx.fillText(cell_text, i * tile_size + tile_offset, j * tile_size + tile_offset);
        }
    }

    // scratch work number
    let neighbors = 1;
    let last_line = "";
    let new_line = "";
    let current_x = target_x;
    let current_y = target_y;
    let new_x = -1;
    let new_y = -1;
    let current_num = target_num;
    while (neighbors === 1) {
        neighbors = 0;
        for (const entry of scratchNeighbors(current_x, current_y)) {
            line = entry[0];
            if (line !== last_line && scratch_work.has(line)) {
                neighbors++;
                new_line = line;
                new_x = entry[1];
                new_y = entry[2];
            }
        }
        last_line = new_line;
        if (neighbors === 0
            && (current_x !== player_x || current_y != player_y)
            && (current_x !== target_x || current_y != target_y)) {
            ctx.fillStyle = "lightgreen";
            ctx.fillRect(current_x * tile_size + player_offset, current_y * tile_size + player_offset, player_size, player_size);
            ctx.fillStyle = "green";
            let rounded_current_num = 0.0 + Number(current_num.toFixed(10));
            let current_text = player_num_rounder.format(rounded_current_num);
            let re_rounded_num = Number(current_text);
            if (Number.isInteger(re_rounded_num)) {
                if (rounded_current_num - re_rounded_num > 5e-11) {
                    current_text += "+ε";
                } else if (rounded_current_num - re_rounded_num < -5e-11) {
                    current_text += "-ε";
                }
            }
            ctx.font = `${font_size * (2.0 / Math.max(2, current_text.length))}px Arial`
            ctx.fillText(current_text, current_x * tile_size + tile_offset, current_y * tile_size + tile_offset);
        }
        current_num = reverseNum(current_num, current_x, current_y);
        current_x = new_x;
        current_y = new_y;
    }

    // player path
    ctx.strokeStyle = "red";
    ctx.lineWidth = wall_size;
    ctx.beginPath();
    ctx.moveTo(player_path[0][0] * tile_size + tile_offset, player_path[0][1] * tile_size + tile_offset);
    for (let i = 1; i < player_path.length; i++) {
        ctx.lineTo(player_path[i][0] * tile_size + tile_offset, player_path[i][1] * tile_size + tile_offset)
    }
    ctx.stroke()

    // player
    ctx.fillStyle = "red";
    ctx.fillRect(player_x * tile_size + player_offset, player_y * tile_size + player_offset, player_size, player_size);
    ctx.fillStyle = "yellow";
    let rounded_num = 0.0 + Number(player_num.toFixed(10));
    let player_text = player_num_rounder.format(rounded_num);
    let re_rounded_num = Number(player_text);
    if (Number.isInteger(re_rounded_num)) {
        if (rounded_num - re_rounded_num > 5e-11) {
            player_text += "+ε";
        } else if (rounded_num - re_rounded_num < -5e-11) {
            player_text += "-ε";
        }
    }
    ctx.font = `${font_size * (2.0 / Math.max(2, player_text.length))}px Roboto`
    ctx.fillText(player_text, player_x * tile_size + tile_offset, player_y * tile_size + tile_offset);

    let status_num = status_num_rounder.format(rounded_num);
    if (player_x == target_x && player_y == target_y) {
        if (rounded_num == target_num) {
            status_text.textContent = "You win!";
            adventLevelSolved[level_id] = 1;
            localStorage.setItem("adventLevelSolved", JSON.stringify(adventLevelSolved));
            time_text.textContent = `Solved in `;
            time_display.textContent = `${show_time(adventLevelTimes[level_id])}!`;
            share_button.classList.toggle("hidden", false);
        } else {
            status_text.innerHTML = `You need to finish with the target number <span style="color: ${colors.target};">${target_num}</span>. Keep trying! (Current number: <span style="color: red">${status_num}</span>)`;
        }
    } else {
        status_text.innerHTML = `Reach the top-right corner with the target number <span style="color: ${colors.target};">${target_num}</span> to win! (Current number: <span style="color: red">${status_num}</span>)`;
    }
}

function undo() {
    if (player_path.length > 1) {
        player_path.pop();
        last_point = player_path[player_path.length - 1];
        player_x = last_point[0];
        player_y = last_point[1];
        player_num = last_point[2];
        draw();
    }
}

function moveUp() {
    if (!walls_h[player_y][player_x] && avoidsPath(player_x, player_y - 1)) {
        player_y--;
        player_num = updateNum(player_num, player_x, player_y);
        draw();
    } else if (player_path.length > 1) {
        last_move = player_path[player_path.length - 2];
        if (last_move[0] == player_x && last_move[1] == player_y - 1) {
            undo();
        }
    }
}

function moveDown() {
    if (!walls_h[player_y + 1][player_x] && avoidsPath(player_x, player_y + 1)) {
        player_y++;
        player_num = updateNum(player_num, player_x, player_y);
        draw();
    } else if (player_path.length > 1) {
        last_move = player_path[player_path.length - 2];
        if (last_move[0] == player_x && last_move[1] == player_y + 1) {
            undo();
        }
    }
}

function moveLeft() {
    if (!walls_v[player_y][player_x] && avoidsPath(player_x - 1, player_y)) {
        player_x--;
        player_num = updateNum(player_num, player_x, player_y);
        draw();
    } else if (player_path.length > 1) {
        last_move = player_path[player_path.length - 2];
        if (last_move[0] == player_x - 1 && last_move[1] == player_y) {
            undo();
        }
    }
}

function moveRight() {
    if (!walls_v[player_y][player_x + 1] && avoidsPath(player_x + 1, player_y)) {
        player_x++;
        player_num = updateNum(player_num, player_x, player_y);
        draw();
    } else if (player_path.length > 1) {
        last_move = player_path[player_path.length - 2];
        if (last_move[0] == player_x + 1 && last_move[1] == player_y) {
            undo();
        }
    }
}

const move_list = {
    "left": moveLeft,
    "up": moveUp,
    "right": moveRight,
    "down": moveDown
};

const move_undos = {
    "left": moveRight,
    "up": moveDown,
    "right": moveLeft,
    "down": moveUp
};

function chainMoves(moves) {
    let last_x = player_x;
    let last_y = player_y;
    let count = 0;
    for (const move of moves) {
        move_list[move]();
        if (last_x === player_x && last_y === player_y) {
            for (let i = count - 1; i > -1; i--) {
                move_undos[moves[i]]();
            }
            return
        }
        last_x = player_x
        last_y = player_y
        count += 1;
    }
}

document.addEventListener("keydown", function (event) {
    if (event.key == "ArrowUp" || event.key == "w") {
        if (document.activeElement !== level_select) {
            event.preventDefault();
        }
        moveUp();
    } else if (event.key == "ArrowDown" || event.key == "s") {
        if (document.activeElement !== level_select) {
            event.preventDefault();
        }
        moveDown();
    } else if (event.key == "ArrowLeft" || event.key == "a") {
        if (document.activeElement !== level_select) {
            event.preventDefault();
        }
        moveLeft();
    } else if (event.key == "ArrowRight" || event.key == "d") {
        if (document.activeElement !== level_select) {
            event.preventDefault();
        }
        moveRight();
    } else if (event.key == "z") {
        undo();
    } else if (event.key == "r") {
        level_select.dispatchEvent(new Event("change"));
    } else if (event.key == "n") {
        previous_level.dispatchEvent(new Event("click"));
    } else if (event.key == "m") {
        next_level.dispatchEvent(new Event("click"));
    }
});

level_select.addEventListener("change", function () {
    initialize_maze(Number(level_select.value));
    level_select.blur();
});

previous_level.addEventListener("click", function () {
    if (level_select.selectedIndex > 0) {
        level_select.selectedIndex--;
        level_select.dispatchEvent(new Event("change"));
    }
});

next_level.addEventListener("click", function () {
    if (level_select.selectedIndex < levels.length - 1) {
        level_select.selectedIndex++;
        level_select.dispatchEvent(new Event("change"));
    }
});

reset_level.addEventListener("click", function () {
    level_select.dispatchEvent(new Event("change"));
});

up_button.addEventListener("click", moveUp);
down_button.addEventListener("click", moveDown);
left_button.addEventListener("click", moveLeft);
right_button.addEventListener("click", moveRight);
undo_button.addEventListener("click", undo);

share_button.addEventListener("click", async function () {
    const copy_text = `Number Mazes 2026 Advent
${level_select.options[level_select.selectedIndex].text}
Solved in ${show_time(adventLevelTimes[level_id])}!
https://dxl540.github.io/number-maze/advent-2026`;
    try {
        await navigator.clipboard.writeText(copy_text);
        share_copied.textContent = "Copied to clipboard!";
    } catch (error) {
        share_copied.textContent = "Failed to copy :(";
    }
});

share_all.addEventListener("click", async function () {
    let copy_text = `Number Mazes 2026 Advent`;
    for (let i = 1; i < levels.length; i++) {
        const temp_id = levels[i].id;
        const temp_solved = adventLevelSolved[temp_id] ? show_time(adventLevelTimes[temp_id]) : "Unsolved";
        copy_text += `\n${level_select.options[i].text}: ${temp_solved}`;
    }
    copy_text += `\nhttps://dxl540.github.io/number-maze/advent-2026`
    try {
        await navigator.clipboard.writeText(copy_text);
        share_all_copied.textContent = "Copied to clipboard!";
    } catch (error) {
        share_all_copied.textContent = "Failed to copy :(";
    }
});

dark_button.addEventListener("click", function () {
    dark = document.body.classList.toggle("dark");
    document.getElementById("topBar").classList.toggle("dark");
    if (dark_mode) {
        dark_mode = false;
        colors = {
            background: "white",
            wall: "black",
            target: "blue",
            "+": "green",
            "-": "magenta",
            "x": "darkorange",
            "/": "SlateBlue"
        };
        dark_button.innerHTML = '<span class="material-symbols-outlined">dark_mode</span>';
    } else {
        dark_mode = true;
        colors = {
            background: "black",
            wall: "white",
            target: "cyan",
            "+": "lightgreen",
            "-": "pink",
            "x": "NavajoWhite",
            "/": "plum"
        };
        dark_button.innerHTML = '<span class="material-symbols-outlined">brightness_6</span>';
    }
    localStorage.setItem("darkMode", dark);
    draw();
});

op_color_button.addEventListener("click", function () {
    if (op_colors) {
        op_colors = false;
        op_color_button.textContent = "Color operations";
    } else {
        op_colors = true;
        op_color_button.textContent = "Uncolor operations";
    }
    localStorage.setItem("opcolor", op_colors);
    draw();
});

hide_controls_button.addEventListener("click", function () {
    controls_hidden = !controls_hidden;
    controls.classList.toggle("hidden");
    localStorage.setItem("controlsHidden", controls_hidden);
    if (controls_hidden) {
        hide_controls_button.textContent = "Show D-pad";
    } else {
        hide_controls_button.textContent = "Hide D-pad";
    }
});

canvas.addEventListener("pointerdown", function (event) {
    mouse_down = true;
    canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointerup", function (event) {
    mouse_down = false;
    draw_mode = 0;
    last_mouse_x = -1;
    last_mouse_y = -1;
    canvas.releasePointerCapture(event.pointerId);
});

canvas.addEventListener("pointercancel", function (event) {
    mouse_down = false;
    draw_mode = 0;
    last_mouse_x = -1;
    last_mouse_y = -1;
});

canvas.addEventListener("pointermove", function (event) {
    if (mouse_down) {
        const unclipped_mouse_x = Math.floor((event.clientX - rect.left - half_wall_size) / tile_size * scale_x);
        const mouse_x = Math.min(width - 1, Math.max(0, unclipped_mouse_x));
        const unclipped_mouse_y = Math.floor((event.clientY - rect.top - half_wall_size) / tile_size * scale_y);
        const mouse_y = Math.min(height - 1, Math.max(0, unclipped_mouse_y));

        const mouse_x_delta = mouse_x - last_mouse_x;
        const mouse_y_delta = mouse_y - last_mouse_y;

        let drawn_line = "";
        if (mouse_x_delta === 0 && mouse_y_delta === -1) {
            if (last_mouse_x === player_x && last_mouse_y === player_y && draw_mode % 2 === 0) {
                draw_mode = 2;
                moveUp();
            } else if (!walls_h[last_mouse_y][mouse_x]) {
                drawn_line = `${mouse_x},${mouse_y},${last_mouse_x},${last_mouse_y}`;
            }
        } else if (mouse_x_delta === 0 && mouse_y_delta === 1) {
            if (last_mouse_x === player_x && last_mouse_y === player_y && draw_mode % 2 === 0) {
                draw_mode = 2;
                moveDown();
            } else if (!walls_h[mouse_y][mouse_x]) {
                drawn_line = `${last_mouse_x},${last_mouse_y},${mouse_x},${mouse_y}`;
            }
        } else if (mouse_x_delta === -1 && mouse_y_delta === 0) {
            if (last_mouse_x === player_x && last_mouse_y === player_y && draw_mode % 2 === 0) {
                draw_mode = 2;
                moveLeft();
            } else if (!walls_v[mouse_y][last_mouse_x]) {
                drawn_line = `${mouse_x},${mouse_y},${last_mouse_x},${last_mouse_y}`;
            }
        } else if (mouse_x_delta === 1 && mouse_y_delta === 0) {
            if (last_mouse_x === player_x && last_mouse_y === player_y && draw_mode % 2 === 0) {
                draw_mode = 2;
                moveRight();
            } else if (!walls_v[mouse_y][mouse_x]) {
                drawn_line = `${last_mouse_x},${last_mouse_y},${mouse_x},${mouse_y}`;
            }
        }

        if (draw_mode === 2) {
            if (mouse_x - player_x === 1 && mouse_y - player_y === 1) {
                if (!walls_v[player_y][mouse_x] && !walls_h[mouse_y][mouse_x]) {
                    chainMoves(["right", "down"]);
                } else if (!walls_h[mouse_y][player_x] && !walls_v[mouse_y][mouse_x]) {
                    chainMoves(["down", "right"]);
                }
            } else if (mouse_x - player_x === 1 && mouse_y - player_y === -1) {
                if (!walls_v[player_y][mouse_x] && !walls_h[player_y][mouse_x]) {
                    chainMoves(["right", "up"]);
                } else if (!walls_h[player_y][player_x] && !walls_v[mouse_y][mouse_x]) {
                    chainMoves(["up", "right"]);
                }
            } else if (mouse_x - player_x === -1 && mouse_y - player_y === 1) {
                if (!walls_v[player_y][player_x] && !walls_h[mouse_y][mouse_x]) {
                    chainMoves(["left", "down"]);
                } else if (!walls_h[mouse_y][player_x] && !walls_v[mouse_y][player_x]) {
                    chainMoves(["down", "left"]);
                }
            } else if (mouse_x - player_x === -1 && mouse_y - player_y === -1) {
                if (!walls_v[player_y][player_x] && !walls_h[player_y][mouse_x]) {
                    chainMoves(["left", "up"]);
                } else if (!walls_h[player_y][player_x] && !walls_v[mouse_y][player_x]) {
                    chainMoves(["up", "left"]);
                }
            } else if (mouse_x - player_x === 1 && mouse_y - player_y === 0) {
                let under_blocked = walls_h[player_y + 1][player_x] || walls_v[player_y + 1][mouse_x] || walls_h[player_y + 1][mouse_x];
                let over_blocked = walls_h[player_y][player_x] || walls_v[player_y - 1][mouse_x] || walls_h[player_y][mouse_x];
                if (over_blocked && !under_blocked) {
                    chainMoves(["down", "right", "up"]);
                } else if (under_blocked && !over_blocked) {
                    chainMoves(["up", "right", "down"]);
                }
            } else if (mouse_x - player_x === -1 && mouse_y - player_y === 0) {
                let under_blocked = walls_h[player_y + 1][mouse_x] || walls_v[player_y + 1][player_x] || walls_h[player_y + 1][player_x];
                let over_blocked = walls_h[player_y][mouse_x] || walls_v[player_y - 1][player_x] || walls_h[player_y][player_x];
                if (over_blocked && !under_blocked) {
                    chainMoves(["down", "left", "up"]);
                } else if (under_blocked && !over_blocked) {
                    chainMoves(["up", "left", "down"]);
                }
            } else if (mouse_x - player_x === 0 && mouse_y - player_y === 1) {
                let left_blocked = walls_v[player_y][player_x] || walls_h[mouse_y][player_x - 1] || walls_v[mouse_y][player_x];
                let right_blocked = walls_v[player_y][player_x + 1] || walls_h[mouse_y][player_x + 1] || walls_v[mouse_y][player_x + 1];
                if (right_blocked && !left_blocked) {
                    chainMoves(["left", "down", "right"]);
                } else if (left_blocked && !right_blocked) {
                    chainMoves(["right", "down", "left"]);
                }
            } else if (mouse_x - player_x === 0 && mouse_y - player_y === -1) {
                let left_blocked = walls_v[mouse_y][player_x] || walls_h[player_y][player_x - 1] || walls_v[player_y][player_x];
                let right_blocked = walls_v[mouse_y][player_x + 1] || walls_h[player_y][player_x + 1] || walls_v[player_y][player_x + 1];
                if (right_blocked && !left_blocked) {
                    chainMoves(["left", "up", "right"]);
                } else if (left_blocked && !right_blocked) {
                    chainMoves(["right", "up", "left"]);
                }
            }
        }

        if (drawn_line !== "") {
            if (draw_mode === 0) {
                draw_mode = scratch_work.has(drawn_line) ? -1 : 1;
            }
            if (draw_mode === 1) {
                scratch_work.add(drawn_line);
            } else if (draw_mode === -1) {
                scratch_work.delete(drawn_line);
            }
        }

        last_mouse_x = mouse_x;
        last_mouse_y = mouse_y;

        draw();
    }
});

function updateScale() {
    rect = canvas.getBoundingClientRect();
    scale_x = default_width / rect.width;
    scale_y = default_height / rect.height;
}

window.addEventListener("resize", draw);
window.addEventListener("scroll", updateScale);
visualViewport.addEventListener("resize", draw);
window.addEventListener("load", updateScale);

level_select.selectedIndex = days_since_start > 25 ? 0 : levels.length - 1;
initialize_maze(level_select.selectedIndex);

if (localStorage.getItem("darkMode") === "true") {
    dark_button.dispatchEvent(new Event("click"));
}
if (localStorage.getItem("opcolor") === "false") {
    op_color_button.dispatchEvent(new Event("click"));
}

console.log("The console, eh? Can't say I'm surprised.");
console.log("Presumably you want the remaining levels early.");
console.log("Well, I'll give you what you're looking for.");
console.log("They're in the 'all_levels' variable. No tricks.");
console.log("But before you look, let me ask you one thing.")
console.log("This would be like buying a physical advent calendar,")
console.log("only to open every single compartment on the first day.")
console.log("Would you do that?")