let levels = [];
let local_levels = JSON.parse(localStorage.getItem("user_levels"));
if (local_levels !== null) {
    levels = local_levels;
}

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status_text = document.getElementById("status");
const time_text = document.getElementById("timeText");
const time_display = document.getElementById("time");
const upper_text = document.getElementById("introText");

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

let lastTimestamp = Date.now();
let playActive = false;
let timeSpent = 0;
let puzzleSolved = false;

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
    lastTimestamp = currentTimestamp;
    if ((!document.hidden) && (playActive) && (!puzzleSolved)) {
        timeSpent += elapsed;
        time_text.textContent = `Time elapsed`;
        time_display.textContent = `${show_time(timeSpent)}`;
    }
}, 250);

let tile_selected = false;
let selected_x = -2;
let selected_y = -2;
let original_text = "";
let selected_text = "";

let start_selected = false;
let target_selected = false;

let intro_selected = false;

let mouse_down = false;
let scratch_work = new Set();
let last_mouse_x = -2;
let last_mouse_y = -2;
let draw_mode = 0;

const level_select = document.getElementById("levelSelect");
const previous_level = document.getElementById("previousLevel");
const next_level = document.getElementById("nextLevel");
const reset_level = document.getElementById("resetLevel");

const delete_level = document.getElementById("deleteLevel");
const rename_level = document.getElementById("renameLevel");
const save_level = document.getElementById("saveLevel");
const play_level = document.getElementById("playLevel");

const edit_cell = document.getElementById("editCell");
const edit_cell_input = document.getElementById("editCellInput");
const edit_cell_desc = document.getElementById("editCellDesc");

const intro_text_edit = document.getElementById("introTextEdit");
const title_edit = document.getElementById("titleEdit");
const text_edit = document.getElementById("textEdit");

const import_level = document.getElementById("importLevel");
const export_level = document.getElementById("exportLevel");
const info_button = document.getElementById("info");
const info_dialog = document.getElementById("infoDialog");
const close_button = document.getElementById("close");

const up_button = document.getElementById("upButton");
const down_button = document.getElementById("downButton");
const left_button = document.getElementById("leftButton");
const right_button = document.getElementById("rightButton");
const undo_button = document.getElementById("undoButton");

const grid = document.getElementById("grid");
const expand_up = document.getElementById("expandUp");
const expand_down = document.getElementById("expandDown");
const expand_left = document.getElementById("expandLeft");
const expand_right = document.getElementById("expandRight");
const contract_up = document.getElementById("contractUp");
const contract_down = document.getElementById("contractDown");
const contract_left = document.getElementById("contractLeft");
const contract_right = document.getElementById("contractRight");

const share_button = document.getElementById("share");
const share_copied = document.getElementById("shareCopied");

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

function updateSelect() {
    level_select.replaceChildren();
    for (let i = 0; i < levels.length; i++) {
        const option = document.createElement("option");

        option.value = i;
        option.textContent = levels[i].title;

        level_select.appendChild(option);
    }
    const option = document.createElement("option");

    option.value = levels.length;
    option.innerHTML = `New level...`;

    level_select.appendChild(option);

    level_select.selectedIndex = 0;
}

updateSelect();

let maze;
let title;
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
let level_data;

function updateLevel() {
    save_level.classList.toggle("red", true);
    level_data = {
        title: title,
        intro_text: intro_text,
        maze: maze,
        walls_h: walls_h,
        walls_v: walls_v,
        start_num: start_num,
        start_x: start_x,
        start_y: start_y,
        target_num: target_num,
        target_x: target_x,
        target_y: target_y
    };
    draw();
}

function saveLevel() {
    updateLevel();
    levels[level_select.selectedIndex] = level_data;
    save_level.classList.toggle("red", false);
    localStorage.setItem("user_levels", JSON.stringify(levels));
}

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
    const display_width = Math.floor(Math.min(default_width, window.innerWidth * 0.9 - (playActive ? 0 : 120)));
    canvas.style.width = `${display_width}px`;
    canvas.style.height = `${Math.floor(display_width * canvas.height / canvas.width)}px`;
    ctx.scale(dpr, dpr);
}

function initialize_maze(level_number, level_changed) {
    if (level_number === levels.length) {
        const new_level = {
            title: "Untitled",
            intro_text: "<i>placeholder text</i>",
            maze: [
                ["", "", "", "", "", "", ""],
                ["", "", "", "", "", "", ""],
                ["", "", "", "", "", "", ""],
                ["", "", "", "", "", "", ""],
                ["", "", "", "", "", "", ""],
                ["", "", "", "", "", "", ""],
                ["", "", "", "", "", "", ""]
            ],
            walls_h: [
                [1, 1, 1, 1, 1, 1, 1],
                [0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0],
                [1, 1, 1, 1, 1, 1, 1]
            ],
            walls_v: [
                [1, 0, 0, 0, 0, 0, 0, 1],
                [1, 0, 0, 0, 0, 0, 0, 1],
                [1, 0, 0, 0, 0, 0, 0, 1],
                [1, 0, 0, 0, 0, 0, 0, 1],
                [1, 0, 0, 0, 0, 0, 0, 1],
                [1, 0, 0, 0, 0, 0, 0, 1],
                [1, 0, 0, 0, 0, 0, 0, 1]
            ],
            start_num: 1,
            start_x: 0,
            start_y: 6,
            target_num: 1,
            target_x: 6,
            target_y: 0
        };
        levels.push(new_level);
        updateSelect();
        level_select.selectedIndex = levels.length - 1;
    }
    if (level_changed) {
        level_data = levels[level_number];
    }
    title = level_data.title;

    maze = level_data.maze;
    height = maze.length;
    width = maze[0].length;

    target_x = level_data.target_x;
    target_y = level_data.target_y;
    start_x = level_data.start_x;
    start_y = level_data.start_y;

    scalePixels();

    ctx.textBaseline = "middle";
    ctx.textAlign = "center";

    walls_h = level_data.walls_h;
    walls_v = level_data.walls_v;

    start_num = level_data.start_num;
    target_num = level_data.target_num;

    player_x = start_x;
    player_y = start_y;
    player_num = start_num;

    intro_text = level_data.intro_text;

    level_id = level_data.id;

    player_path = [[player_x, player_y, start_num]];

    mouse_down = false;
    scratch_work = new Set();
    last_mouse_x = -2;
    last_mouse_y = -2;
    draw_mode = 0;

    share_button.classList.toggle("hidden", true);
    share_copied.innerText = "";
    title_edit.value = title;
    intro_text_edit.value = intro_text;
    upper_text.innerHTML = intro_text;

    playActive = false;

    canvas.classList.toggle("hidden", false);
    upper_text.classList.toggle("hidden", false);
    controls.classList.toggle("hidden", true);
    status_text.classList.toggle("hidden", true);
    time_text.classList.toggle("hidden", true);
    time_display.classList.toggle("hidden", true);
    text_edit.classList.toggle("hidden", false);

    expand_up.classList.toggle("hidden", false);
    expand_down.classList.toggle("hidden", false);
    expand_left.classList.toggle("hidden", false);
    expand_right.classList.toggle("hidden", false);
    contract_down.classList.toggle("hidden", false);
    contract_up.classList.toggle("hidden", false);
    contract_right.classList.toggle("hidden", false);
    contract_left.classList.toggle("hidden", false);
    grid.style.gridTemplateRows = `20px 20px 1fr 20px 20px`;
    grid.style.gridTemplateColumns = `20px 20px 1fr 20px 20px`;
    play_level.innerHTML = `<span class="material-symbols-outlined">play_arrow</span>`;

    tile_selected = false;
    selected_x = -2;
    selected_y = -2;
    selected_text = "";

    start_selected = false;
    target_selected = false;

    draw();
}

function play_maze(resetTimer) {
    player_x = start_x;
    player_y = start_y;
    player_num = start_num;
    player_path = [[player_x, player_y, start_num]];

    play_level.innerHTML = `<span class="material-symbols-outlined">edit</span>`;

    if (resetTimer) {
        puzzleSolved = false;
        timeSpent = 0;
    }
    time_text.textContent = puzzleSolved ? `Solved in` : `Time elapsed`;
    time_display.textContent = `${show_time(timeSpent)}`;
    if (puzzleSolved) {
        time_display.textContent += `!`;
    }
    share_button.classList.toggle("hidden", true);
    share_copied.textContent = "";

    mouse_down = false;
    scratch_work = new Set();
    last_mouse_x = -2;
    last_mouse_y = -2;
    draw_mode = 0;

    share_copied.innerText = "";
    upper_text.innerHTML = intro_text;

    playActive = true;

    canvas.classList.toggle("hidden", false);
    upper_text.classList.toggle("hidden", false);
    controls.classList.toggle("hidden", controls_hidden);
    share_button.classList.toggle("hidden", true);
    status_text.classList.toggle("hidden", false);
    time_text.classList.toggle("hidden", false);
    time_display.classList.toggle("hidden", false);
    text_edit.classList.toggle("hidden", true);

    expand_up.classList.toggle("hidden", true);
    expand_down.classList.toggle("hidden", true);
    expand_left.classList.toggle("hidden", true);
    expand_right.classList.toggle("hidden", true);
    contract_down.classList.toggle("hidden", true);
    contract_up.classList.toggle("hidden", true);
    contract_right.classList.toggle("hidden", true);
    contract_left.classList.toggle("hidden", true);
    grid.style.gridTemplateRows = `0px 0px 1fr 0px 0px`;
    grid.style.gridTemplateColumns = `0px 0px 1fr 0px 0px`;

    tile_selected = false;
    selected_x = -2;
    selected_y = -2;
    selected_text = "";

    start_selected = false;
    target_selected = false;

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

    // selected cell
    if (!playActive && tile_selected) {
        ctx.fillStyle = dark_mode ? "#333333" : "#cccccc";
        ctx.fillRect((selected_x+0.08) * tile_size + half_wall_size, 
            (selected_y+0.08) * tile_size + half_wall_size, 
            0.84*tile_size, 0.84*tile_size);
    }
    if (!playActive && target_selected) {
        ctx.fillStyle = dark_mode ? "#333333" : "#cccccc";
        ctx.fillRect((target_x+0.08) * tile_size + half_wall_size, 
            (target_y+0.08) * tile_size + half_wall_size, 
            0.84*tile_size, 0.84*tile_size);
    }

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

    // grid indicators
    if (!playActive) {
        ctx.fillStyle = "gray";
        for (let j = 0; j < height + 1; j++) {
            for (let i = 0; i < width + 1; i++) {
                ctx.fillRect(i * tile_size, j * tile_size, wall_size, wall_size);
            }
        }
    }

    // scratch work lines
    if (playActive) {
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
    }

    // operations
    for (let j = 0; j < height; j++) {
        for (let i = 0; i < width; i++) {
            let cell_text = maze[j][i];
            if (!playActive && tile_selected && j === selected_y && i === selected_x) {
                cell_text = selected_text;
            }
            if (j === target_y && i === target_x) {
                ctx.fillStyle = colors.target;
                cell_text = String(target_num);
                if (!playActive && target_selected) {
                    cell_text = selected_text;
                }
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
    if (playActive) {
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
    }

    // player path
    if (playActive) {
        ctx.strokeStyle = "red";
        ctx.lineWidth = wall_size;
        ctx.beginPath();
        ctx.moveTo(player_path[0][0] * tile_size + tile_offset, player_path[0][1] * tile_size + tile_offset);
        for (let i = 1; i < player_path.length; i++) {
            ctx.lineTo(player_path[i][0] * tile_size + tile_offset, player_path[i][1] * tile_size + tile_offset)
        }
        ctx.stroke()
    }

    // player
    ctx.fillStyle = "red";
    if (!playActive && start_selected) {
        ctx.fillStyle = "gray";
    }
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
    if (!playActive && start_selected) {
        player_text = selected_text;
    }
    ctx.font = `${font_size * (2.0 / Math.max(2, player_text.length))}px Roboto`
    ctx.fillText(player_text, player_x * tile_size + tile_offset, player_y * tile_size + tile_offset);

    // check if solved
    if (playActive) {
        let status_num = status_num_rounder.format(rounded_num);
        if (player_x == target_x && player_y == target_y) {
            if (rounded_num == target_num) {
                status_text.textContent = "You win!";
                puzzleSolved = true;
                time_text.textContent = `Solved in `;
                time_display.textContent = `${show_time(timeSpent)}!`;
                share_button.classList.toggle("hidden", false);
            } else {
                status_text.innerHTML = `You need to finish with the target number <span style="color: ${colors.target};">${target_num}</span>. Keep trying! (Current number: <span style="color: red">${status_num}</span>)`;
            }
        } else {
            status_text.innerHTML = `Reach the top-right corner with the target number <span style="color: ${colors.target};">${target_num}</span> to win! (Current number: <span style="color: red">${status_num}</span>)`;
        }
    }
}

function undo() {
    if (playActive) {
        if (player_path.length > 1) {
            player_path.pop();
            last_point = player_path[player_path.length - 1];
            player_x = last_point[0];
            player_y = last_point[1];
            player_num = last_point[2];
            draw();
        }
    }
}

function moveUp() {
    if (playActive) {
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
}

function moveDown() {
    if (playActive) {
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
}

function moveLeft() {
    if (playActive) {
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
}

function moveRight() {
    if (playActive) {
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
    if (playActive) {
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
}

document.addEventListener("keydown", function (event) {
    if([intro_text_edit, title_edit].includes(document.activeElement)){
        return;
    }
    if(!start_selected && !target_selected && !tile_selected) {
        if (event.key == "ArrowUp" || event.key == "w") {
            if (document.activeElement !== level_select) {
                event.preventDefault();
            }
            moveUp();
        } else if (event.key == "ArrowDown" || event.key == "s") {
            if (document.activeElement !== level_select) {
                event.preventDefault();
            }
            if (!playActive) {
                saveLevel();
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
            if (playActive) {
                play_maze(false);
            }
        } else if (event.key == "n") {
            previous_level.dispatchEvent(new Event("click"));
        } else if (event.key == "m") {
            next_level.dispatchEvent(new Event("click"));
        } else if (event.key == "p") {
            play_level.dispatchEvent(new Event("click"));
        }
    }
});

intro_text_edit.addEventListener("input", function(){
    intro_text = intro_text_edit.value;
    upper_text.innerHTML = intro_text_edit.value;
    updateLevel();
});

title_edit.addEventListener("input", function(){
    title = title_edit.value;
    level_select.options[level_select.selectedIndex].textContent = title;
    updateLevel();
});

level_select.addEventListener("change", function () {
    initialize_maze(Number(level_select.value), true);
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
    play_maze(false);
});

up_button.addEventListener("click", moveUp);
down_button.addEventListener("click", moveDown);
left_button.addEventListener("click", moveLeft);
right_button.addEventListener("click", moveRight);
undo_button.addEventListener("click", undo);

share_button.addEventListener("click", async function () {
    const copy_text = `Number Mazes Custom Levels
${title}
Solved in ${show_time(timeSpent)}!
https://dxl540.github.io/number-maze/editor`;
    try {
        await navigator.clipboard.writeText(copy_text);
        share_copied.textContent = "Copied to clipboard!";
    } catch (error) {
        share_copied.textContent = "Failed to copy :(";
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
    if (playActive) {
        controls.classList.toggle("hidden");
    }
    localStorage.setItem("controlsHidden", controls_hidden);
    if (controls_hidden) {
        hide_controls_button.textContent = "Show D-pad";
    } else {
        hide_controls_button.textContent = "Hide D-pad";
    }
});

delete_level.addEventListener("click", function () {
    if (window.confirm("Are you sure you want to delete this level?")) {
        delete_warned = false;
        levels.splice(level_select.selectedIndex, 1);
        updateSelect();
        level_select.selectedIndex = 0;
        initialize_maze(0, true);
        saveLevel();
    }
});

// rename_level.addEventListener("click", function () {
//     const inp = window.prompt("Enter level title:", title);
//     if (inp !== null) {
//         title = inp;
//         level_select.options[level_select.selectedIndex].textContent = title;
//         updateLevel();
//     }
// });

save_level.addEventListener("click", saveLevel);

play_level.addEventListener("click", function () {
    if (playActive) {
        initialize_maze(level_select.selectedIndex, false);
    } else {
        play_maze(true);
    }
});

import_level.addEventListener("click", function () {
    const level_code = window.prompt("Enter level code:");
    try {
        level_data = JSON.parse(level_code);
        initialize_maze(level_select.selectedIndex, false);
        updateLevel();
        level_select.options[level_select.selectedIndex].textContent = title;
    } catch {
        window.alert("Invalid level code.");
    }
});

export_level.addEventListener("click", async function () {
    updateLevel();
    const copy_text = JSON.stringify(level_data);
    try {
        await navigator.clipboard.writeText(copy_text);
        export_level.innerHTML = `<span class="material-symbols-outlined">content_paste</span>`;
    } catch (error) {
        export_level.innerHTML = `<span class="material-symbols-outlined">error</span>`;
    }
});

info_button.addEventListener("click", function () {
    info_dialog.showModal();
});

close_button.addEventListener("click", function () {
    info_dialog.close();
});

let canSelectStart = true;
let canSelectTarget = true;
let canSelectSame = true;

canvas.addEventListener("pointerdown", function (event) {
    const unclipped_mouse_x = Math.floor((event.clientX - rect.left - half_wall_size) / tile_size * scale_x);
    const unclipped_mouse_y = Math.floor((event.clientY - rect.top - half_wall_size) / tile_size * scale_y);

    const mouse_x = Math.min(width - 1, Math.max(0, unclipped_mouse_x));
    const mouse_y = Math.min(height - 1, Math.max(0, unclipped_mouse_y));

    canSelectStart = true;
    canSelectTarget = true;
    canSelectSame = !tile_selected;
    if (!playActive && start_selected) {
        edit_cell_input.blur();
        canSelectStart = false;
        start_selected = false;
        if (mouse_x !== target_x || mouse_y !== target_y) {
            edit_cell_input.blur();
            start_x = mouse_x;
            start_y = mouse_y;
            player_x = start_x;
            player_y = start_y;
            maze[start_y][start_x] = "";
        }
        updateLevel();
    } else if (!playActive & target_selected) {
        edit_cell_input.blur();
        target_selected = false;
        canSelectTarget = false;
        if (mouse_x !== start_x || mouse_y !== start_y) {
            target_x = mouse_x;
            target_y = mouse_y;
            maze[target_y][target_x] = "";
        }
        updateLevel();
    }
    edit_cell_input.blur();
    tile_selected = false;
    intro_selected = false;
    mouse_down = true;
    canvas.setPointerCapture(event.pointerId);
});

function updateEditCellLocation(){
    const w = edit_cell.offsetWidth;
    const h = edit_cell.offsetHeight;
    const x = selected_x * tile_size + rect.left + half_wall_size;
    const y = selected_y * tile_size + rect.top + half_wall_size;;
    // Center horizontally and stay within the viewport.
    const left = Math.max(4, Math.min(
        x + (tile_size - w) / 2,
        window.innerWidth - w - 4
    ));
    // Show above the cell if possible, otherwise below.
    const top = y >= h + 8 ? y - h - 8 : y + tile_size + 8;
    edit_cell.style.left = `${left}px`;
    edit_cell.style.top = `${top}px`;
}

window.addEventListener("scroll", () => {
   if(edit_cell.checkVisibility()){
        updateEditCellLocation();
   }
});

canvas.addEventListener("pointerup", function (event) {
    export_level.innerHTML = `<span class="material-symbols-outlined">upload</span>`;
    mouse_down = false;
    if (!playActive && draw_mode === 0) {
        const unclipped_mouse_x = Math.floor((event.clientX - rect.left - half_wall_size) / tile_size * scale_x);
        const unclipped_mouse_y = Math.floor((event.clientY - rect.top - half_wall_size) / tile_size * scale_y);

        const mouse_x = Math.min(width - 1, Math.max(0, unclipped_mouse_x));
        const mouse_y = Math.min(height - 1, Math.max(0, unclipped_mouse_y));
        selected_x = mouse_x;
        selected_y = mouse_y;
        if (mouse_x === start_x && mouse_y === start_y) {
            if (canSelectStart) {
                start_selected = true;
                edit_cell.style.display = "block";
                edit_cell_desc.innerHTML = 'Type a start number.';
                updateEditCellLocation();
                edit_cell_input.value = String(start_num);
                edit_cell_input.focus();
                selected_text = String(start_num);
                original_text = String(start_num);
            }
        } else if (mouse_x === target_x && mouse_y === target_y) {
            if (canSelectTarget) {
                target_selected = true;
                edit_cell.style.display = "block";
                edit_cell_desc.innerHTML = 'Type a target number.';
                updateEditCellLocation();
                edit_cell_input.value = String(target_num);
                edit_cell_input.focus();
                selected_text = String(target_num);
                original_text = String(target_num);
            }
        } else if (canSelectSame || (selected_x !== mouse_x || selected_y !== mouse_y)) {
            tile_selected = true;
            edit_cell.style.display = "block";
            edit_cell_desc.innerHTML = 'Type a value (e.g., "x2" or "/3").';
            updateEditCellLocation();
            edit_cell_input.value = maze[selected_y][selected_x];
            edit_cell_input.focus();
            original_text = maze[selected_y][selected_x];

            selected_text = maze[selected_y][selected_x];
        }
        draw();
    }
    draw_mode = 0;
    last_mouse_x = -2;
    last_mouse_y = -2;
    canvas.releasePointerCapture(event.pointerId);
});

canvas.addEventListener("pointercancel", function (event) {
    mouse_down = false;
    draw_mode = 0;
    last_mouse_x = -2;
    last_mouse_y = -2;
});

canvas.addEventListener("pointermove", function (event) {
    if (mouse_down) {
        if (playActive) {
            const unclipped_mouse_x = Math.floor((event.clientX - rect.left - half_wall_size) / tile_size * scale_x);
            const unclipped_mouse_y = Math.floor((event.clientY - rect.top - half_wall_size) / tile_size * scale_y);
            const mouse_x = Math.min(width - 1, Math.max(0, unclipped_mouse_x));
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
        } else {
            const unclipped_mouse_x = Math.floor((event.clientX - rect.left + half_wall_size + tile_offset) / tile_size * scale_x);
            const unclipped_mouse_y = Math.floor((event.clientY - rect.top + half_wall_size + tile_offset) / tile_size * scale_y);

            const mouse_x = Math.min(width, Math.max(0, unclipped_mouse_x));
            const mouse_y = Math.min(height, Math.max(0, unclipped_mouse_y));

            const mouse_x_delta = mouse_x - last_mouse_x;
            const mouse_y_delta = mouse_y - last_mouse_y;

            let dir = "";
            let x_index = -2;
            let y_index = -2;

            if (mouse_x_delta === 0 && mouse_y_delta === -1) {
                dir = "v";
                x_index = mouse_x;
                y_index = mouse_y;
            } else if (mouse_x_delta === 0 && mouse_y_delta === 1) {
                dir = "v";
                x_index = last_mouse_x;
                y_index = last_mouse_y;
            } else if (mouse_x_delta === -1 && mouse_y_delta === 0) {
                dir = "h";
                x_index = mouse_x;
                y_index = mouse_y;
            } else if (mouse_x_delta === 1 && mouse_y_delta === 0) {
                dir = "h";
                x_index = last_mouse_x;
                y_index = last_mouse_y;
            }

            if (dir === "h") {
                if (draw_mode === 0) {
                    draw_mode = walls_h[y_index][x_index] ? -1 : 1;
                }
                if (draw_mode === 1) {
                    walls_h[y_index][x_index] = 1;
                } else if (draw_mode === -1 && y_index !== 0 && y_index !== height) {
                    walls_h[y_index][x_index] = 0;
                }
            } else if (dir === "v") {
                if (draw_mode === 0) {
                    draw_mode = walls_v[y_index][x_index] ? -1 : 1;
                }
                if (draw_mode === 1) {
                    walls_v[y_index][x_index] = 1;
                } else if (draw_mode === -1 && x_index !== 0 && x_index !== width) {
                    walls_v[y_index][x_index] = 0;
                }
            }
            last_mouse_x = mouse_x;
            last_mouse_y = mouse_y;
            updateLevel();
        }
    }
});

expand_up.addEventListener("click", function () {
    if (!playActive) {
        const new_row = new Array(width).fill("");
        maze.splice(0, 0, new_row);

        const new_walls_h = new Array(width).fill(0);
        walls_h.splice(1, 0, new_walls_h);

        const new_walls_v = new Array(width + 1).fill(0);
        new_walls_v[0] = 1;
        new_walls_v[width] = 1;
        walls_v.splice(0, 0, new_walls_v);

        height += 1;
        start_y += 1;
        player_y = start_y;
        target_y += 1;
        maze[start_y][start_x] = "";
        maze[target_y][target_x] = "";

        updateLevel();
    }
});

expand_down.addEventListener("click", function () {
    if (!playActive) {
        const new_row = new Array(width).fill("");
        maze.push(new_row);

        const new_walls_h = new Array(width).fill(0);
        walls_h.splice(-1, 0, new_walls_h);

        const new_walls_v = new Array(width + 1).fill(0);
        new_walls_v[0] = 1;
        new_walls_v[width] = 1;
        walls_v.push(new_walls_v);

        height += 1;

        updateLevel();
    }
});

expand_left.addEventListener("click", function () {
    if (!playActive) {
        for (let i = 0; i < height; i++) {
            maze[i].splice(0, 0, "");
            walls_h[i].splice(0, 0, i === 0 ? 1 : 0);
            walls_v[i].splice(1, 0, 0);
        }
        walls_h[height].splice(0, 0, 1);

        width += 1;
        start_x += 1;
        player_x = start_x;
        target_x += 1;
        maze[start_y][start_x] = "";
        maze[target_y][target_x] = "";

        updateLevel();
    }
});

expand_right.addEventListener("click", function () {
    if (!playActive) {
        for (let i = 0; i < height; i++) {
            maze[i].push("");
            walls_h[i].push(i === 0 ? 1 : 0);
            walls_v[i].splice(-1, 0, 0);
        }
        walls_h[height].push(1);

        width += 1;

        updateLevel();
    }
});

contract_down.addEventListener("click", function () {
    if (!playActive && height > 1) {
        maze.splice(0, 1);
        walls_h.splice(1, 1);
        walls_v.splice(0, 1);

        height -= 1;
        if (start_y > 0) {
            start_y -= 1;
            player_y = start_y;
            maze[start_y][start_x] = "";
        }
        if (target_y > 0) {
            target_y -= 1;
            maze[target_y][target_x] = "";
        }

        updateLevel();
    }
});

contract_up.addEventListener("click", function () {
    if (!playActive && height > 1) {
        maze.splice(-1, 1);
        walls_h.splice(-2, 1);
        walls_v.splice(-1, 1);

        height -= 1;
        if (start_y >= height) {
            start_y = height - 1;
            player_y = start_y;
            maze[start_y][start_x] = "";
        }
        if (target_y >= height) {
            target_y = height - 1;
            maze[target_y][target_x] = "";
        }

        updateLevel();
    }
});

contract_right.addEventListener("click", function () {
    if (!playActive && width > 1) {
        for (let i = 0; i < height; i++) {
            maze[i].splice(0, 1);
            walls_h[i].splice(0, 1);
            walls_v[i].splice(1, 1);
        }
        walls_h[height].splice(0, 1);

        width -= 1;
        if (start_x > 0) {
            start_x -= 1;
            player_x = start_x;
            maze[start_y][start_x] = "";
        }
        if (target_x > 0) {
            target_x -= 1;
            maze[target_y][target_x] = "";
        }

        updateLevel();
    }
});

contract_left.addEventListener("click", function () {
    if (!playActive && width > 1) {
        for (let i = 0; i < height; i++) {
            maze[i].splice(-1, 1);
            walls_h[i].splice(-1, 1);
            walls_v[i].splice(-2, 1);
        }
        walls_h[height].splice(-1, 1);

        width -= 1;
        if (start_x >= width) {
            start_x = width - 1;
            player_x = start_x;
            maze[start_y][start_x] = "";
        }
        if (target_x >= width) {
            target_x = width - 1;
            maze[target_y][target_x] = "";
        }

        updateLevel();
    }
});

edit_cell_input.addEventListener("blur", function(){
    if (!edit_cell_input.checkVisibility()) return; 
    if(start_selected){
        if (selected_text.match(/^-?\d+$/)) {
            start_num = Number(selected_text);
        } else {
            start_num = 1;
        }
        player_num = start_num;
        start_selected = false;
        updateLevel();
    }
    else if(target_selected){
        if (selected_text.match(/^-?\d+$/)) {
            target_num = Number(selected_text);
        } else {
            target_num = 1;
        }
        target_selected = false;
        updateLevel();
    }
    else if(tile_selected){
        if (edit_cell_input.value.match(/^[+x\/-](\d+)$/) 
        || edit_cell_input.value === "") {
            maze[selected_y][selected_x] = edit_cell_input.value;
            updateLevel();
        }
        else{
            maze[selected_y][selected_x] = original_text;
            updateLevel();
        }
        tile_selected = false;
    }
    edit_cell.style.display = "none";
});

edit_cell_input.addEventListener("input", function(){
    selected_text = edit_cell_input.value;
    updateLevel();
});

edit_cell_input.addEventListener("keydown", function(e){
    e.stopPropagation();
    if (e.key === "Enter") {
        if (start_selected){
            if (edit_cell_input.value.match(/^-?\d+$/)) {
                start_num = Number(edit_cell_input.value);
            } else {
                start_num = 1;
            }
            player_num = start_num;
        }
        else if (target_selected){
            if (edit_cell_input.value.match(/^-?\d+$/)) {
                target_num = Number(edit_cell_input.value);
            } else {
                target_num = 1;
            }
        }
        else if(tile_selected){
            if (edit_cell_input.value.match(/^[+x\/-](\d+)$/) || 
                edit_cell_input.value === "") {
                maze[selected_y][selected_x] = edit_cell_input.value;
            }
            selected_text = "";
            tile_selected = false;
        }
        updateLevel();
        edit_cell.style.display = "none";
    } else if (e.key === "Escape") {
        if (start_selected){
            start_num = Number(original_text);
            selected_text = original_text;
            player_num = start_num;
        }
        else if (target_selected){
            target_num = Number(original_text);
            selected_text = original_text;
        }
        else if(tile_selected){
            maze[selected_y][selected_x] = original_text;
            tile_selected = false;
        }
        updateLevel();
        edit_cell.style.display = "none";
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

level_select.selectedIndex = 0;
initialize_maze(level_select.selectedIndex, true);
level_select.options[level_select.selectedIndex].textContent = title;

if (localStorage.getItem("darkMode") === "true") {
    dark_button.dispatchEvent(new Event("click"));
}
if (localStorage.getItem("opcolor") === "false") {
    op_color_button.dispatchEvent(new Event("click"));
}