import json, os, subprocess, sys
from datetime import datetime

STATE_FILE = os.path.expanduser("~/.marshall_charge_state.json")

def get_bt():
    sp = subprocess.run(["system_profiler", "SPBluetoothDataType"], capture_output=True, text=True).stdout
    conn = False
    for line in sp.splitlines():
        s = line.strip()
        if s.startswith("Connected:"): conn = True
        elif s.startswith("Not Connected:"): conn = False
        elif conn and "MAJOR" in s.upper(): return True
    return False

def load_st():
    try: return json.load(open(STATE_FILE, encoding="utf-8"))
    except Exception: return {}

def save_st(d):
    json.dump(d, open(STATE_FILE, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
if "--check-bt" in sys.argv:
    st, c = load_st(), get_bt()
    if c:
        if not st.get("was_connected") or st.get("charge_start"): save_st({"was_connected": True, "charge_start": None})
        print("CONNECTED")
    else:
        if st.get("was_connected") and not st.get("charge_start"):
            save_st({"was_connected": False, "charge_start": datetime.now().isoformat(), "start_battery": 35, "notified": False})
        print("CHARGING" if load_st().get("charge_start") else "IDLE")
    sys.exit(0)

if "--save-state" in sys.argv:
    i = sys.argv.index("--save-state")
    st = load_st()
    st["charge_start"], st["start_battery"], st["notified"] = datetime.fromtimestamp(float(sys.argv[i+1])).isoformat(), int(sys.argv[i+2]), False
    save_st(st); sys.exit(0)

if "--mark-notified" in sys.argv:
    st = load_st(); st["notified"] = True; save_st(st); sys.exit(0)

bg = "--background" in sys.argv
st = load_st()
if get_bt() and st.get("charge_start"): save_st({"was_connected": True, "charge_start": None})
subprocess.run(["pkill", "-f", "marshall_ui.js"], stderr=subprocess.DEVNULL)
args = ["osascript", "-l", "JavaScript", os.path.expanduser("~/marshall_ui.js")] + (["--bg"] if bg else [])
subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
