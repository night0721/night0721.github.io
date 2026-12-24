const hamburger = document.querySelector(".hamburger");
const bars = document.querySelectorAll(".hamburger span");
const topbar = document.querySelector(".topbar");
let active = false;
function toggleham() {
    if (!active) {
        topbar.style.display = "flex";
        bars[0].style.transform = "rotate(45deg)";
        bars[1].style.opacity = "0";
        bars[2].style.transform = "rotate(-45deg)";
        active = true;
    } else {
        topbar.style.display = "none";
        bars[0].style.transform = "rotate(0deg)";
        bars[1].style.opacity = "1";
        bars[2].style.transform = "rotate(0deg)";
        active = false;
    }
}
hamburger.addEventListener("click", toggleham);

const terminal = document.querySelector(".terminal");
if (terminal) startTerminal();

function startTerminal() {
    const files = JSON.parse(document.getElementById("files").textContent);
    const firstLine = terminal.querySelector(".prompts");
    const emptyLine = firstLine.cloneNode(true);
    const entered = [];
    let position = 0;

    const list = (dir) => files.filter(file => file.dir === dir).map(file => file.name);
    const find = (path) => {
        const name = path.toLowerCase().replace(/^(posts|projects)\//, "");
        return files.find(file => file.name.toLowerCase() === name);
    }
    const missing = (command, path) =>
        path ? `${command}: ${path}: No such file or directory` : `${command}: missing operand`;

    const open = (path) => {
        const file = find(path);
        if (!file) return missing("open", path);
        window.open(file.url, "_blank", "noopener");
    }

    const commands = {
        help: {
            about: "Show this list",
            run: () => Object.entries(commands)
                .map(([name, command]) => name.padEnd(10) + command.about)
                .join("\n") + "\n\nTab completes, up/down for history"
        },
        ls: {
            about: "List files or a folder",
            run: (path) => {
                if (!path) return [...list(undefined), "posts/", "projects/"].join("\n");
                const names = list(path.toLowerCase().replace(/\/$/, ""));
                if (names.length) return names.join("\n");
                return find(path)?.name ?? `ls: cannot access '${path}': No such file or directory`;
            }
        },
        cat: {
            about: "Read a file or project",
            run: (path) => find(path)?.text ?? missing("cat", path)
        },
        open: {
            about: "Open it in a new tab",
            run: open
        },
        cv: {
            about: "Open my CV",
            run: () => open("cv")
        },
        contact: {
            about: "Show how to reach me",
            run: () => find("contact").text
        },
        neofetch: {
            about: "Show system info",
            run: () => [
                " _  _  ___",
                "| \\| |/ __|",
                "| .` | (_ |",
                "|_|\\_|\\___|",
                "",
                "ng@2d1",
                "------",
                "OS: NG Linux 6.6-rc1",
                "Host: night0721.xyz",
                "Shell: nsh",
                `Projects: ${list("projects").length}`,
                `Posts: ${list("posts").length}`,
                "Uptime: coding since 2020"
            ].join("\n")
        },
        stats: {
            about: "Show stats about me",
            run: async () => {
                let stars = 0;
                let StarsData = await fetch(`https://api.github.com/users/night0721/repos?per-page=100`).then(res => res.json());
                for (const repo of StarsData) stars += repo.stargazers_count;
                let FollowersData = await fetch(`https://api.github.com/users/night0721`).then(res => res.json());
                return `Followers: ${FollowersData.followers}\nStars: ${stars}`;
            }
        },
        clear: {
            about: "Clear the screen",
            run: () => terminal.replaceChildren()
        }
    };

    const run = async (line) => {
        const name = line.split(" ")[0];
        if (!name) return;
        if (!Object.hasOwn(commands, name)) return `nsh: command not found: ${name}`;
        try {
            return await commands[name].run(line.slice(name.length).trim());
        } catch {
            return `nsh: ${name}: failed`;
        }
    }

    const print = (text) => {
        const pre = document.createElement("pre");
        pre.classList.add("info");
        pre.textContent = text;
        terminal.append(pre);
    }

    const linting = (input) => {
        const name = input.value.trim().split(" ")[0];
        input.style.color = !name ? "" : Object.hasOwn(commands, name) ? "green" : "red";
    }

    const lock = (input) => {
        input.disabled = true;
        input.removeAttribute("id");
    }

    const newLine = (value = "") => {
        const line = emptyLine.cloneNode(true);
        terminal.append(line);
        const input = line.querySelector(".prompt");
        input.value = value;
        listen(input);
        linting(input);
        input.focus();
    }

    const submit = async (input) => {
        const line = input.value.trim();
        lock(input);
        if (line) entered.push(line);
        position = entered.length;
        const output = await run(line);
        if (output) print(output);
        newLine();
    }

    // Returns the completed line, and the choices when more than one name fits
    const complete = (line) => {
        const [command] = line.split(" ");
        let names = [];
        if (command === line) names = Object.keys(commands).map(name => name + " ");
        else if (command === "ls") names = ["posts/", "projects/"];
        else if (command === "cat" || command === "open") names = files.map(file => file.name);

        const typed = command === line ? line : line.slice(command.length + 1);
        const matches = names.filter(name => name.toLowerCase().startsWith(typed.toLowerCase()));
        if (!matches.length) return undefined;

        let end = matches[0].length;
        while (!matches.every(name => name.slice(0, end).toLowerCase() === matches[0].slice(0, end).toLowerCase())) end--;
        const completed = end > typed.length || matches.length === 1 ? matches[0].slice(0, end) : typed;
        return { line: line.slice(0, line.length - typed.length) + completed, matches };
    }

    const onKey = (e) => {
        const input = e.target;
        if (e.key === "Enter") {
            e.preventDefault();
            submit(input);
        } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            position = e.key === "ArrowUp" ? Math.max(position - 1, 0) : Math.min(position + 1, entered.length);
            input.value = entered[position] ?? "";
            linting(input);
        } else if (e.key === "Tab" && !e.shiftKey && input.value) {
            const result = complete(input.value);
            if (!result) return;
            e.preventDefault();
            if (result.matches.length > 1 && result.line === input.value) {
                lock(input);
                print(result.matches.join("\n"));
                newLine(result.line);
            } else {
                input.value = result.line;
                linting(input);
            }
        }
    }

    const listen = (input) => {
        input.addEventListener("keydown", onKey);
        input.addEventListener("input", () => linting(input));
    }

    listen(firstLine.querySelector(".prompt"));
}
