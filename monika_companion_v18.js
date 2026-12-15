// monika_companion_v18.js - Monika companion for Flipper Zero (compact build: the Flipper
// stops reading scripts around 20,000 bytes, so comments are stripped to stay under that).
// Dialogue lives in monika_companion_v18.dat (same folder) and is read one line at a time to save RAM.
// Saved next to the script: monika_companion.name / .intro / .love (delete to reset).
let eventLoop = require("event_loop");
let gui = require("gui");
let textBoxView = require("gui/text_box");
let textInputView = require("gui/text_input");
let dialogView = require("gui/dialog");
let storage = require("storage");
let flipper = require("flipper");
let math = require("math");
let notify = require("notification");
let EFFECTS = true;
function fx(color, len) {
 if (EFFECTS) notify.blink(color, len);
}
function str(v) {
 if (v === undefined || v === null) return "n/a";
 if (typeof v === "string") return v;
 return v.toString();
}
let init = {
 view: textBoxView.makeWith({ text: "", font: "text", focus: "end" }),
 lines: [],
 max: 8,
};
function initRender() {
 let t = "";
 for (let i = 0; i < init.lines.length; i++) t += init.lines[i] + "\n";
 init.view.set("text", t);
}
function initLog(msg) {
 let next = [];
 let start = init.lines.length >= init.max ? 1 : 0;
 for (let i = start; i < init.lines.length; i++) next.push(init.lines[i]);
 next.push(msg);
 init.lines = next;
 initRender();
}
function initLast(msg) {
 init.lines[init.lines.length - 1] = msg;
 initRender();
}
function initInsert(msg) {
 let n = init.lines.length;
 let all = [];
 for (let i = 0; i < n - 1; i++) all.push(init.lines[i]);
 all.push(msg);
 if (n > 0) all.push(init.lines[n - 1]);
 let next = [];
 let start = all.length > init.max ? all.length - init.max : 0;
 for (let j = start; j < all.length; j++) next.push(all[j]);
 init.lines = next;
 initRender();
}
function initPct(done, total) {
 let pct = math.floor((done * 100) / total);
 initLast("Initializing: " + str(pct) + "%");
}
function randomIndex(n) {
 let r = 0;
 if (typeof math.random === "function") {
  r = math.floor(math.random() * n);
 } else {
  r = flipper.getBatteryCharge() % n;
 }
 if (r < 0) r = 0;
 if (r >= n) r = n - 1;
 return r;
}
function readFirst4(path) {
 let file = storage.openFile(path, "r", "open_existing");
 let text = file.read("ascii", 4);
 file.close();
 if (text.length === 0) return "empty";
 let out = "";
 for (let i = 0; i < text.length; i++) {
  let c = text.charCodeAt(i);
  out += (c >= 32 && c < 127) ? text.slice(i, i + 1) : ".";
 }
 return out;
}
let userName = "you";
function loadName(path) {
 if (!storage.fileExists(path)) return "";
 let file = storage.openFile(path, "r", "open_existing");
 let text = file.read("ascii", 32);
 file.close();
 return text;
}
function saveName(path, name) {
 let file = storage.openFile(path, "w", "create_always");
 file.write(name);
 file.close();
}
let loveCount = 0;
function loadCount(path) {
 if (!storage.fileExists(path)) return 0;
 let file = storage.openFile(path, "r", "open_existing");
 let text = file.read("ascii", 12);
 file.close();
 let n = parseInt(text);
 if (n >= 0) return n;
 return 0;
}
function saveCount(path, n) {
 let file = storage.openFile(path, "w", "create_always");
 file.write(n.toString());
 file.close();
}
function introSeen(path) {
 return storage.fileExists(path);
}
function saveIntroSeen(path) {
 let file = storage.openFile(path, "w", "create_always");
 file.write("1");
 file.close();
}
function replaceAll(text, tok, val) {
 let out = "";
 let j = text.indexOf(tok);
 while (j >= 0) {
  out += text.slice(0, j) + val;
  text = text.slice(j + tok.length);
  j = text.indexOf(tok);
 }
 return out + text;
}
function fill(text) {
 if (text.indexOf("{") < 0) return text;
 let T = ["{name}", "{count}", "{dolphin}", "{model}", "{battery}", "{food}", "{color}"];
 let V = [userName, loveCount.toString(), dolphinName, deviceModel, batt.toString(), favFood, favColor];
 for (let i = 0; i < T.length; i++) {
  if (text.indexOf(T[i]) >= 0) text = replaceAll(text, T[i], V[i]);
 }
 return text;
}
function wrap(text, width, maxLines) {
 let lines = [];
 let line = "";
 let start = 0;
 for (let i = 0; i <= text.length; i++) {
  if (i === text.length || text.slice(i, i + 1) === " ") {
   if (i > start) {
    let word = text.slice(start, i);
    if (line.length === 0) {
     line = word;
    } else if (line.length + 1 + word.length <= width) {
     line = line + " " + word;
    } else {
     lines.push(line);
     line = word;
    }
   }
   start = i + 1;
  }
 }
 if (line.length > 0) lines.push(line);
 let n = lines.length > maxLines ? maxLines : lines.length;
 let out = "";
 for (let k = 0; k < n; k++) {
  out += lines[k];
  if (k < n - 1) out += "\n";
 }
 if (lines.length > maxLines) out += "...";
 return out;
}
let deviceModel = str(flipper.getModel());
let dolphinName = str(flipper.getName());
let batt = flipper.getBatteryCharge();
let favFood = "";
let favColor = "";
function loadFav(path) {
 if (!storage.fileExists(path)) return;
 let f = storage.openFile(path, "r", "open_existing");
 let t = f.read("ascii", 48);
 f.close();
 let j = t.indexOf("|");
 if (j > 0) {
  favFood = t.slice(0, j);
  favColor = t.slice(j + 1);
 }
}
function saveFav(path, a, b) {
 let f = storage.openFile(path, "w", "create_always");
 f.write(a + "|" + b);
 f.close();
}
let CHOICE_LEFT = "No";
let CHOICE_RIGHT = "Yes";
let REPLY_LEFT = "...";
let REPLY_RIGHT = "...";
let BTN_LEFT = "...";
let BTN_CENTER = "<3";
let BTN_RIGHT = "Zzz";
let MENU_LEFT = "Talk";
let MENU_CENTER = "Love";
let MENU_RIGHT = "Bye";
let REC = 200;
let SKIP_SIZES = [1];
let N_INTRO = 1;
let N_TALK = 1;
let N_SPEC = 1;
let LOVE_BASE = [0, 0, 0];
let LOVE_N = [1, 1, 1];
let BASE_INTRO = 1;
let BASE_SKIP = 1;
let BASE_TALK = 0;
let BASE_SPEC = 0;
let BASE_GN = 0;
let BASE_BATT = 0;
let BASE_MISC = 0;
let TIERS = ["shy", "close", "devoted"];
function tier() {
 if (loveCount >= 45) return 2;
 if (loveCount >= 15) return 1;
 return 0;
}
let dataPath = "";
let hasData = false;
function parseNums(t) {
 let out = [];
 let start = 0;
 for (let i = 0; i <= t.length; i++) {
  if (i === t.length || t.slice(i, i + 1) === " ") {
   if (i > start) out.push(parseInt(t.slice(start, i)));
   start = i + 1;
  }
 }
 return out;
}
function loadLayout() {
 let h = rec(0);
 if (h.slice(0, 3) !== "MD2") return false;
 let n = parseNums(h.slice(4));
 N_INTRO = n[0];
 let k = n[1];
 SKIP_SIZES = [];
 let skipTotal = 0;
 for (let i = 0; i < k; i++) {
  SKIP_SIZES.push(n[2 + i]);
  skipTotal = skipTotal + n[2 + i];
 }
 let p = 2 + k;
 LOVE_N = [n[p], n[p + 1], n[p + 2]];
 N_TALK = n[p + 3];
 N_SPEC = n[p + 4];
 BASE_SKIP = 1 + N_INTRO;
 LOVE_BASE = [BASE_SKIP + skipTotal, 0, 0];
 LOVE_BASE[1] = LOVE_BASE[0] + LOVE_N[0];
 LOVE_BASE[2] = LOVE_BASE[1] + LOVE_N[1];
 BASE_TALK = LOVE_BASE[2] + LOVE_N[2];
 BASE_SPEC = BASE_TALK + N_TALK;
 BASE_GN = BASE_SPEC + N_SPEC;
 BASE_BATT = BASE_GN + 3;
 BASE_MISC = BASE_BATT + 5;
 REPLY_LEFT = rec(BASE_MISC);
 REPLY_RIGHT = rec(BASE_MISC + 1);
 CHOICE_LEFT = rec(BASE_MISC + 2);
 CHOICE_RIGHT = rec(BASE_MISC + 3);
 MENU_LEFT = rec(BASE_MISC + 4);
 MENU_CENTER = rec(BASE_MISC + 5);
 MENU_RIGHT = rec(BASE_MISC + 6);
 return true;
}
function rec(i) {
 if (!hasData) return "Oh no, I can't find my dialogue file, {name}. Copy monika_companion_v18.dat next to this script.";
 let f = storage.openFile(dataPath, "r", "open_existing");
 f.seekAbsolute(i * REC);
 let t = f.read("ascii", REC);
 f.close();
 let j = t.indexOf("\n");
 if (j > 0) return t.slice(0, j);
 return "...";
}
let chat = {
 view: textBoxView.makeWith({ text: "", font: "text", focus: "end" }),
 history: "-- Monika --\n\n",
 base: 1,
 total: 1,
 cur: "",
 pre: 0,
 off: 0,
 afterTalk: "ask",
 index: 0,
 typing: false,
 phase: "talk",
 reply: "",
 last: "",
 next: "menu",
 loveIdx: 0,
 talkIdx: 0,
 wait: 0,
slow: false,
};
function chatShow(chat) {
 let t = chat.history;
 if (chat.typing) t += "Monika is typing...\n";
 chat.view.set("text", t);
}
function typeTicks(n) {
 return 3 + math.floor(n / 16);
}
function readTicks(n) {
 return 2 + math.floor(n / 14);
}
function trimHistory(chat) {
 if (chat.history.length > 700) {
  let tail = chat.history.slice(chat.history.length - 600);
  let cut = tail.indexOf("\n\n");
  chat.history = cut >= 0 ? tail.slice(cut + 2) : tail;
 }
}
let askView = dialogView.makeWith({ text: "", left: CHOICE_LEFT, right: CHOICE_RIGHT });
let menuView = dialogView.makeWith({ text: "", left: BTN_LEFT, center: BTN_CENTER, right: BTN_RIGHT });
function showOptions(gui, chat, kind) {
 let v = kind === "ask" ? askView : menuView;
 v.set("text", wrap(chat.last, 24, 4) + "\n \n ");
 gui.viewDispatcher.switchTo(v);
}
function msgAt(i) {
 if (chat.off === 1 && i === 0) return rec(chat.pre);
 return rec(chat.base + i - chat.off);
}
function chatTick(_sub, _item, gui, chat, eventLoop) {
 if (chat.phase === "ask" || chat.phase === "menu" || chat.phase === "done") return;
 if (chat.wait > 0) {
  chat.wait = chat.wait - 1;
  return;
 }
 if (chat.phase === "pause") {
  chat.phase = chat.next;
  if (chat.next === "menu") {
   showOptions(gui, chat, "menu");
  } else if (chat.next === "done") {
   fx("blue", "long");
   eventLoop.stop();
  }
  return;
 }
 if (chat.phase === "talk" && chat.index >= chat.total) {
  if (chat.afterTalk === "ask") saveIntroSeen(introPath);
  chat.phase = chat.afterTalk;
  showOptions(gui, chat, chat.afterTalk);
  return;
 }
 if (!chat.typing) {
  chat.cur = chat.phase === "talk" ? msgAt(chat.index) : chat.reply;
  chat.typing = true;
  fx("blue", "long");
  chat.wait = typeTicks(chat.cur.length);
 } else {
  chat.typing = false;
  chat.last = fill(chat.cur);
  fx("green", "long");
  if (chat.phase === "talk") {
   chat.index = chat.index + 1;
  } else {
   chat.phase = "pause";
  }
  chat.history += "Monika:\n" + chat.last + "\n\n";
  trimHistory(chat);
  chat.wait = readTicks(chat.last.length);
if (chat.slow) {
   if (EFFECTS) notify.success();
chat.wait = chat.wait * 2 + 8;
chat.slow = false;
}
 }
 chatShow(chat);
}
function onOption(_sub, key, gui, chat) {
 if (chat.phase !== "ask" && chat.phase !== "menu") return;
 let you = userName + ":\n";
 if (chat.phase === "ask") {
  if (key === "left") {
   chat.history += you + CHOICE_LEFT + "\n\n";
   chat.reply = REPLY_LEFT;
  } else if (key === "right") {
   chat.history += you + CHOICE_RIGHT + "\n\n";
   chat.reply = REPLY_RIGHT;
  } else {
   return;
  }
  chat.next = "menu";
 } else {
  if (key === "left") {
   chat.history += you + MENU_LEFT + "\n\n";
   chat.reply = rec(BASE_TALK + chat.talkIdx);
   chat.talkIdx = chat.talkIdx + 1;
   if (chat.talkIdx >= N_TALK) chat.talkIdx = 0;
   chat.next = "menu";
  } else if (key === "center") {
   chat.history += you + MENU_CENTER + "\n\n";
   fx("red", "long");
   loveCount = loveCount + 1;
   saveCount(lovePath, loveCount);
   if (loveCount % 15 === 0) {
    let m = math.floor(loveCount / 15) - 1;
    chat.reply = rec(BASE_SPEC + m % N_SPEC);
chat.slow = true;
   } else {
    let t = tier();
    chat.reply = rec(LOVE_BASE[t] + chat.loveIdx % LOVE_N[t]);
    chat.loveIdx = chat.loveIdx + 1;
   }
   chat.next = "menu";
  } else if (key === "right") {
   chat.history += you + MENU_RIGHT + "\n\n";
   chat.reply = rec(BASE_GN + tier());
   chat.next = "done";
  } else {
   return;
  }
 }
 trimHistory(chat);
 chat.phase = "reply";
 chat.typing = false;
 chat.wait = 2;
 chatShow(chat);
 gui.viewDispatcher.switchTo(chat.view);
}
eventLoop.subscribe(gui.viewDispatcher.navigation, function (_sub, _item, eventLoop) {
 eventLoop.stop();
}, eventLoop);
let STEPS = 4;
gui.viewDispatcher.switchTo(init.view);
initLog("Starting Monika...");
initLog("Initializing: 0%");
delay(300);
initPct(1, STEPS);
delay(300);
initPct(2, STEPS);
delay(300);
let folder = __dirname;
let filePath = folder + "/Monika";
let namePath = folder + "/monika_companion.name";
let introPath = folder + "/monika_companion.intro";
let seenIntro = introSeen(introPath);
let lovePath = folder + "/monika_companion.love";
let favPath = folder + "/monika_companion.fav";
dataPath = folder + "/monika_companion_v18.dat";
hasData = storage.fileExists(dataPath);
if (hasData) hasData = loadLayout();
initInsert("Dialogue: " + (hasData ? "ok" : "MISSING"));
let found = storage.fileExists(filePath);
let header = found ? readFirst4(filePath) : "null";
initInsert("First 4: " + header);
initPct(3, STEPS);
delay(300);
let savedName = loadName(namePath);
if (savedName.length > 0) {
 userName = savedName;
 initInsert("Name: " + userName);
} else {
 initInsert("Name: (first run)");
}
loveCount = loadCount(lovePath);
initInsert("<3 count: " + loveCount.toString() + " (" + TIERS[tier()] + ")");
initInsert("Battery: " + batt.toString() + "%");
loadFav(favPath);
initInsert("Memories: " + (favFood.length > 0 ? "saved" : "ask once"));
initPct(4, STEPS);
delay(300);
if (!found) {
 initLog("Monika is missing.");
} else if (seenIntro) {
 initLog("Welcome back.");
} else {
 initLog("First meeting.");
}
delay(600);
function startChat(eventLoop, gui, chat, skipIntro) {
 chat.base = BASE_INTRO;
 chat.total = N_INTRO;
 chat.loveIdx = randomIndex(10);
 chat.talkIdx = randomIndex(N_TALK);
 askView.set("left", CHOICE_LEFT);
 askView.set("right", CHOICE_RIGHT);
 if (skipIntro) {
  let k = randomIndex(SKIP_SIZES.length);
  let b = BASE_SKIP;
  for (let i = 0; i < k; i++) b = b + SKIP_SIZES[i];
  chat.base = b;
  chat.total = SKIP_SIZES[k];
  chat.afterTalk = "menu";
  if (batt <= 20) {
   chat.pre = BASE_BATT + randomIndex(3);
   chat.off = 1;
  } else if (batt >= 100 && randomIndex(2) === 0) {
   chat.pre = BASE_BATT + 3 + randomIndex(2);
   chat.off = 1;
  }
  chat.total = chat.total + chat.off;
 }
 if (!hasData) chat.total = 1;
 chatShow(chat);
 gui.viewDispatcher.switchTo(chat.view);
 eventLoop.subscribe(askView.input, onOption, gui, chat);
 eventLoop.subscribe(menuView.input, onOption, gui, chat);
 let timer = eventLoop.timer("periodic", 400);
 eventLoop.subscribe(timer, chatTick, gui, chat, eventLoop);
}
function proceed(eventLoop, gui, chat) {
 startChat(eventLoop, gui, chat, seenIntro);
}
function askText(header, done) {
 let v = textInputView.makeWith({ header: header, minLength: 1, maxLength: 20 });
 eventLoop.subscribe(v.input, function (_sub, text, done) {
  done(text);
 }, done);
 gui.viewDispatcher.switchTo(v);
}
function onColor(color) {
 favColor = color;
 saveFav(favPath, favFood, favColor);
 proceed(eventLoop, gui, chat);
}
function onFood(food) {
 favFood = food;
 askText("Your favorite color?", onColor);
}
function afterName() {
 if (favFood.length > 0) {
  proceed(eventLoop, gui, chat);
 } else {
  askText("Your favorite food?", onFood);
 }
}
if (!found) {
 let missingView = dialogView.makeWith({
  header: "Error",
  text: "Monika is missing.",
  left: "Exit",
 });
 eventLoop.subscribe(missingView.input, function (_sub, button, eventLoop) {
  if (button === "left") eventLoop.stop();
 }, eventLoop);
 gui.viewDispatcher.switchTo(missingView);
} else if (savedName.length > 0) {
 afterName();
} else {
 let nameView = textInputView.makeWith({
  header: "What's your name?",
  minLength: 1,
  maxLength: 20,
 });
 eventLoop.subscribe(nameView.input, function (_sub, text) {
  userName = text;
  saveName(namePath, text);
  afterName();
 });
 gui.viewDispatcher.switchTo(nameView);
}
eventLoop.run();
