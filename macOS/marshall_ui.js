ObjC.import("Cocoa"); ObjC.import("Foundation");
var app = $.NSApplication.sharedApplication;
app.setActivationPolicy($.NSApplicationActivationPolicyAccessory);
var args = $.NSProcessInfo.processInfo.arguments, showOnLaunch = true;
for (var i = 0; i < args.count; i++) { if (ObjC.unwrap(args.objectAtIndex(i)) === "--bg") showOnLaunch = false; }
var APP_PATH = "/Applications/Заряд Marshall.app", STATE_FILE = "~/.marshall_charge_state.json", PY_SCRIPT = "~/marshall_charge.py";
var appIcon = $.NSWorkspace.sharedWorkspace.iconForFile(APP_PATH);
function batToMin(b) { return b <= 80 ? (b / 80.0) * 115.0 : 115.0 + ((b - 80.0) / 20.0) * 65.0; }
function minToBat(m) { return m <= 0 ? 0.0 : (m <= 115.0 ? (m / 115.0) * 80.0 : (m >= 180.0 ? 100.0 : 80.0 + ((m - 115.0) / 65.0) * 20.0)); }
function calcMetrics(startTs, startBat) {
    var elMin = Math.max(0, (Date.now() / 1000.0 - startTs) / 60.0), baseMin = batToMin(startBat), curMin = baseMin + elMin;
    var exactBat = Math.min(100.0, minToBat(curMin)), estBat = Math.round(exactBat);
    return { elMin: elMin, exactBat: exactBat, estBat: estBat, leftMin: Math.max(0, Math.round(180.0 - curMin)), finishTs: startTs + Math.max(0, 180.0 - baseMin) * 60.0, musicHours: Math.round((exactBat / 100.0) * 80.0) };
}
function fmtDur(mins) { var m = Math.max(0, Math.round(mins)); if (m < 60) return m + " мин"; var h = Math.floor(m / 60), r = m % 60; return r > 0 ? (h + " ч " + r + " мин") : (h + " ч"); }
function fmtTime(ts) { var d = new Date(ts * 1000); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
function runPy(a) { var t = $.NSTask.alloc.init; t.launchPath = "/usr/bin/python3"; t.arguments = [PY_SCRIPT].concat(a); var p = $.NSPipe.pipe; t.standardOutput = p; t.launch; t.waitUntilExit; var s = $.NSString.alloc.initWithDataEncoding(p.fileHandleForReading.readDataToEndOfFile, $.NSUTF8StringEncoding); return s ? ObjC.unwrap(s).trim() : ""; }
function readState() { var s = $.NSString.stringWithContentsOfFileEncodingError(STATE_FILE, $.NSUTF8StringEncoding, null); if (!s || s.isNil()) return {}; try { return JSON.parse(ObjC.unwrap(s)); } catch (e) { return {}; } }
function sendNotify(txt) { var t = $.NSTask.alloc.init; t.launchPath = "/usr/bin/osascript"; t.arguments = ["-e", 'display notification "' + txt + '" with title "Marshall Major IV" sound name "Glass"']; t.launch; }
function makeAlert(title, text) { var a = $.NSAlert.alloc.init; a.messageText = title; a.informativeText = text; if (appIcon && !appIcon.isNil()) a.icon = appIcon; return a; }
function askBattery(allowBack) { var a = makeAlert("🔋 Начальный заряд", "Укажите примерный заряд перед подключением кабеля:"); a.addButtonWithTitle("~35% (средне)"); a.addButtonWithTitle("~10% (почти сели)"); a.addButtonWithTitle("~60% (половина)"); if (allowBack) a.addButtonWithTitle("Назад"); app.activateIgnoringOtherApps(true); var r = Number(a.runModal); return r === 1000 ? 35 : (r === 1001 ? 10 : (r === 1002 ? 60 : null)); }
function askTime(curTs) { var a = makeAlert("🕒 Время начала зарядки", "Введите время в формате ЧЧ:ММ (например, 16:40):"); var inp = $.NSTextField.alloc.initWithFrame($.NSMakeRect(0, 0, 200, 24)); inp.stringValue = fmtTime(curTs); a.accessoryView = inp; a.window.initialFirstResponder = inp; a.addButtonWithTitle("Сохранить"); a.addButtonWithTitle("Назад"); app.activateIgnoringOtherApps(true); if (Number(a.runModal) !== 1000) return null; var parts = ObjC.unwrap(inp.stringValue).trim().split(":"); if (parts.length !== 2) return "ERR"; var h = parseInt(parts[0], 10), m = parseInt(parts[1], 10); if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return "ERR"; var dt = new Date(); dt.setHours(h, m, 0, 0); if (dt.getTime() > Date.now()) dt.setDate(dt.getDate() - 1); return dt.getTime() / 1000.0; }
var statusItem = $.NSStatusBar.systemStatusBar.statusItemWithLength($.NSVariableStatusItemLength), menu = $.NSMenu.alloc.init;
var infoItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent("Marshall Major IV", null, ""); infoItem.enabled = false;
menu.addItem(infoItem); menu.addItem($.NSMenuItem.separatorItem);
var openWinItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent("Открыть окно прогресса...", "openWindow:", "");
var resetItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent("Сбросить / Указать заряд...", "resetCharge:", "");
var quitItem = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent("Выйти", "quitApp:", "q");
var windowOpen = false;
function showMainWindow() {
    if (windowOpen) { app.activateIgnoringOtherApps(true); return; }
    windowOpen = true; var btStatus = runPy(["--check-bt"]), st = readState();
    if (btStatus === "CONNECTED") { var a = makeAlert("🎧 Наушники подключены по Bluetooth", "Автостарт сработает сам, как только вы воткнёте кабель зарядки."); a.addButtonWithTitle("OK"); app.activateIgnoringOtherApps(true); a.runModal; windowOpen = false; return; }
    if (!st.charge_start) { var b = askBattery(false); if (b === null) { windowOpen = false; return; } runPy(["--save-state", String(Date.now() / 1000.0), String(b)]); st = readState(); }
    var startTs = Date.parse(st.charge_start) / 1000.0, startBat = st.start_battery || 35, alert, lbl, bar;
    function updateModalUI() {
        var m = calcMetrics(startTs, startBat); bar.doubleValue = m.exactBat;
        if (m.estBat >= 100) { alert.messageText = "✅ Marshall Major IV заряжены"; lbl.stringValue = "Уровень заряда: ~100% (~80 ч музыки)"; alert.informativeText = "• Старт: " + fmtTime(startTs) + " (от ~" + startBat + "%)\n• На зарядке: " + fmtDur(m.elMin); }
        else { alert.messageText = "🔌 Зарядка Marshall Major IV"; lbl.stringValue = "Заряд: ~" + m.estBat + "% · Запас: ~" + m.musicHours + " ч музыки"; alert.informativeText = "• Старт: " + fmtTime(startTs) + " (база ~" + startBat + "%)\n• Прошло: " + fmtDur(m.elMin) + "\n• Готово в ~" + fmtTime(m.finishTs) + " (осталось ~" + fmtDur(m.leftMin) + ")"; }
    }
    while (true) {
        alert = makeAlert("", ""); var box = $.NSView.alloc.initWithFrame($.NSMakeRect(0, 0, 300, 44));
        lbl = $.NSTextField.labelWithString(""); lbl.frame = $.NSMakeRect(0, 24, 300, 18); lbl.font = $.NSFont.boldSystemFontOfSize(12); box.addSubview(lbl);
        bar = $.NSProgressIndicator.alloc.initWithFrame($.NSMakeRect(0, 4, 300, 16)); bar.indeterminate = false; bar.minValue = 0; bar.maxValue = 100; bar.style = $.NSProgressIndicatorBarStyle; box.addSubview(bar);
        alert.accessoryView = box; updateModalUI();
        var modalTmr = $.NSTimer.timerWithTimeIntervalTargetSelectorUserInfoRepeats(1.0, delegate, "modalTick:", null, true);
        $.NSRunLoop.currentRunLoop.addTimerForMode(modalTmr, $.NSModalPanelRunLoopMode); delegate.currentUpdateFn = updateModalUI;
        alert.addButtonWithTitle("OK"); alert.addButtonWithTitle("Указать время"); alert.addButtonWithTitle("Сбросить");
        app.activateIgnoringOtherApps(true); var r = Number(alert.runModal); modalTmr.invalidate; delegate.currentUpdateFn = null;
        if (r === 1001) { var newTs = askTime(startTs); if (newTs === "ERR") { var e = makeAlert("❌ Неверный формат", "Введите время в формате ЧЧ:ММ."); e.addButtonWithTitle("OK"); e.runModal; } else if (newTs !== null) { var nb = askBattery(true); if (nb !== null) { startTs = newTs; startBat = nb; runPy(["--save-state", String(startTs), String(startBat)]); } } }
        else if (r === 1002) { var nb2 = askBattery(true); if (nb2 !== null) { startTs = Date.now() / 1000.0; startBat = nb2; runPy(["--save-state", String(startTs), String(startBat)]); } }
        else { break; }
    }
    windowOpen = false; refreshStatusBar();
}
function refreshStatusBar() {
    var btStatus = runPy(["--check-bt"]), st = readState();
    if (btStatus === "CONNECTED" || !st.charge_start) { statusItem.visible = false; return; }
    statusItem.visible = true; var m = calcMetrics(Date.parse(st.charge_start) / 1000.0, st.start_battery || 35);
    if (m.estBat >= 100) { statusItem.button.title = "🎧 100%"; infoItem.title = "✅ Заряжены (~80 ч музыки)"; if (!st.notified) { sendNotify("Наушники заряжены на ~100% (~80 ч музыки)!"); runPy(["--mark-notified"]); } }
    else { statusItem.button.title = "🎧 ~" + m.estBat + "%"; infoItem.title = "Запас: ~" + m.musicHours + " ч · Осталось: ~" + fmtDur(m.leftMin); }
}
ObjC.registerSubclass({ name: "AppDelegate", methods: { "bgTick:": { types: ["void", ["id"]], implementation: function() { refreshStatusBar(); } }, "modalTick:": { types: ["void", ["id"]], implementation: function() { if (this.currentUpdateFn) this.currentUpdateFn(); } }, "openWindow:": { types: ["void", ["id"]], implementation: function() { showMainWindow(); } }, "resetCharge:": { types: ["void", ["id"]], implementation: function() { var b = askBattery(true); if (b !== null) { runPy(["--save-state", String(Date.now() / 1000.0), String(b)]); refreshStatusBar(); showMainWindow(); } } }, "quitApp:": { types: ["void", ["id"]], implementation: function() { app.terminate(null); } } } });
var delegate = $.AppDelegate.alloc.init; openWinItem.target = delegate; resetItem.target = delegate; quitItem.target = delegate;
menu.addItem(openWinItem); menu.addItem(resetItem); menu.addItem($.NSMenuItem.separatorItem); menu.addItem(quitItem);
statusItem.menu = menu; refreshStatusBar();
$.NSTimer.scheduledTimerWithTimeIntervalTargetSelectorUserInfoRepeats(15.0, delegate, "bgTick:", null, true);
if (showOnLaunch) showMainWindow();
app.run;
