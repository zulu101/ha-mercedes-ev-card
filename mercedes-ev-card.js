/**
 * Mercedes EV Card for Home Assistant
 *
 * Compact Lovelace card for an electric Mercedes-Benz (e.g. GLB 250 / EQB)
 * using the "Mercedes-Benz 2020" custom integration (mbapi2020).
 *
 * Shows: state of charge, charge target, range, charging state,
 * pre-climatisation, lock state and open doors / windows / tailgate.
 * Controls: maximum state of charge, start/stop pre-climatisation, lock/unlock.
 * Optional Fronius Wattpilot (integration "Fronius Wattpilot Flex"): start/stop
 * charging, mode PV surplus / fast / slow, home battery threshold for PV surplus.
 *
 * No build step, no external dependencies.
 */

const CARD_VERSION = "1.3.1";
const PLATFORM = "mbapi2020";
const PENDING_MS = 90 * 1000; // car commands can take a while to be confirmed

// role: [domain, translation_key, entity_id fallback pattern]
const ROLES = {
  soc: ["sensor", "soc", /_state_of_charge$/],
  range: ["sensor", "rangeelectrickm", /_range_electric$/],
  range_max_soc: ["sensor", "chargingpredictionmaxsocrange", /_predicted_range_at_max_soc$/],
  max_soc: ["number", "max_soc", /_(target|max)_state_of_charge$/],
  charging_active: ["binary_sensor", "chargingactive", /_charging_active$/],
  charging_status: ["sensor", "chargingstatus", /_charging_status$/],
  charging_power: ["sensor", "chargingpowerkw", /_charging_power$/],
  end_of_charge: ["sensor", "endofchargetime", /_end_of_charge$/],
  preclimate: ["binary_sensor", "preclimatestatus", /_preclimate_status$/],
  precond_switch: ["switch", "precond", /_(precond|vorklimatisierung|preclimate)$/],
  preclimate_start: ["button", "btn_preheat_start_now", /_preclimate_start$/],
  preclimate_stop: ["button", "btn_preheat_stop_now", /_preclimate_stop$/],
  lock: ["lock", "lock", /_lock$/],
  lock_sensor: ["sensor", "lock", /_lock$/],
  windows: ["binary_sensor", "windowstatusoverall", /_windows_closed$/],
  deck_lid: ["binary_sensor", "decklidstatus", /_deck_lid$/],
  car: ["sensor", "car", /_car$/],
};

// Fronius Wattpilot (integration "Fronius Wattpilot Flex", wattpilot_flex)
const WB_PLATFORM = "wattpilot_flex";
const WB_PENDING_MS = 30 * 1000;
const WB_ROLES = {
  wb_mode: ["select", "lmo", /_(lademodus|charging_mode)$/],
  wb_pv: ["switch", "fup", /_(pv_uberschuss|pv_surplus)$/],
  wb_current: ["number", "amp", /_(maximaler_ladestrom|max_charging_current)$/],
  wb_current_preset: ["select", "amp_preset", /_(ladestrom_voreinstellung|charging_current_preset)$/],
  wb_battery: ["number", "fam", /_(pv_batterie_schwelle|pv_battery_threshold)$/],
  wb_start: ["button", "frc0", /_(laden_starten|start_charging)$/],
  wb_stop: ["button", "frc1", /_(laden_stoppen|stop_charging)$/],
  wb_status: ["sensor", "car", /_(fahrzeugstatus|car_state)$/],
  wb_plug: ["sensor", "car_connected", /_(fahrzeug_verbunden|car_connected)$/],
  wb_reason: ["sensor", "modelstatus", /_(ladegrund|charging_reason)$/],
  wb_power: ["sensor", "nrg", /_(ladeleistung|charging_power)$/],
  wb_energy: ["sensor", "wh", /_(geladen_aktuelle_verbindung|energy_since_connected)$/],
};
/** 3-phase power at 400 V, as the Wattpilot app labels it: 16 A → 11 kW, 6 A → 4.2 kW */
const kwOf = (amps) => Math.round(Math.sqrt(3) * 400 * amps / 100) / 10;

const COLORS = {
  ok: "#43a047",
  low: "#fb8c00",
  critical: "#e53935",
  charge: "#1e88e5",
  climate: "#00acc1",
  open: "#fb8c00",
};

// Material Design Icons (Apache 2.0) – inlined so the card has no icon dependency
const ICONS = {
  bolt: "M7,2V13H10V22L17,10H13L17,2H7Z",
  plug: "M16,7V3H14V7H10V3H8V7H8C7,7 6,8 6,9V14.5L9.5,18V21H14.5V18L18,14.5V9C18,8 17,7 16,7Z",
  check: "M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z",
  pause: "M14,19H18V5H14M6,19H10V5H6V19Z",
  alert: "M13,14H11V10H13M13,18H11V16H13M1,21H23L12,2L1,21Z",
  lock: "M12,17A2,2 0 0,0 14,15C14,13.89 13.1,13 12,13A2,2 0 0,0 10,15A2,2 0 0,0 12,17M18,8A2,2 0 0,1 20,10V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V10C4,8.89 4.9,8 6,8H7V6A5,5 0 0,1 12,1A5,5 0 0,1 17,6V8H18M12,3A3,3 0 0,0 9,6V8H15V6A3,3 0 0,0 12,3Z",
  unlock: "M18,8A2,2 0 0,1 20,10V20A2,2 0 0,1 18,22H6C4.89,22 4,21.1 4,20V10A2,2 0 0,1 6,8H15V6A3,3 0 0,0 12,3A3,3 0 0,0 9,6H7A5,5 0 0,1 12,1A5,5 0 0,1 17,6V8H18M12,17A2,2 0 0,0 14,15A2,2 0 0,0 12,13A2,2 0 0,0 10,15A2,2 0 0,0 12,17Z",
  fan: "M12,11A1,1 0 0,0 11,12A1,1 0 0,0 12,13A1,1 0 0,0 13,12A1,1 0 0,0 12,11M12.5,2C17,2 17.11,5.57 14.75,6.75C13.76,7.24 13.32,8.29 13.13,9.22C13.61,9.42 14.03,9.73 14.35,10.13C18.05,8.13 22.03,8.92 22.03,12.5C22.03,17 18.46,17.1 17.28,14.73C16.78,13.74 15.72,13.3 14.79,13.11C14.59,13.59 14.28,14 13.88,14.34C15.87,18.03 15.08,22 11.5,22C7,22 6.91,18.42 9.27,17.24C10.25,16.75 10.69,15.71 10.89,14.79C10.4,14.59 9.97,14.27 9.65,13.87C5.96,15.85 2,15.07 2,11.5C2,7 5.56,6.89 6.74,9.26C7.24,10.25 8.29,10.68 9.22,10.87C9.41,10.39 9.73,9.97 10.14,9.65C8.15,5.96 8.94,2 12.5,2Z",
  stop: "M18,18H6V6H18V18Z",
  minus: "M19,13H5V11H19V13Z",
  plus: "M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z",
  road: "M11,16H13V20H11M11,10H13V14H11M11,4H13V8H11M4,22H20V2H4V22Z",
  play: "M8,5.14V19.14L19,12.14L8,5.14Z",
  sun: "M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M3.36,17L5.12,13.23C5.26,14 5.53,14.78 5.95,15.5C6.37,16.24 6.91,16.86 7.5,17.37L3.36,17M20.65,7L18.88,10.79C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M20.64,17L16.5,17.36C17.09,16.85 17.62,16.22 18.04,15.5C18.46,14.77 18.73,14 18.87,13.21L20.64,17M12,22L9.59,18.56C10.33,18.83 11.14,19 12,19C12.82,19 13.63,18.83 14.37,18.56L12,22Z",
  battery: "M16,20H8V6H16M16.67,4H15V2H9V4H7.33A1.33,1.33 0 0,0 6,5.33V20.67C6,21.4 6.6,22 7.33,22H16.67A1.33,1.33 0 0,0 18,20.67V5.33C18,4.6 17.4,4 16.67,4Z",
  ev: "M19.77,7.23L19.78,7.22L16.06,3.5L15,4.56L17.11,6.67C16.17,7.03 15.5,7.93 15.5,9A2.5,2.5 0 0,0 18,11.5C18.36,11.5 18.69,11.42 19,11.29V18.5A1,1 0 0,1 18,19.5A1,1 0 0,1 17,18.5V14A2,2 0 0,0 15,12H14V5A2,2 0 0,0 12,3H6A2,2 0 0,0 4,5V21H14V13.5H15.5V18.5A2.5,2.5 0 0,0 18,21A2.5,2.5 0 0,0 20.5,18.5V9C20.5,8.31 20.22,7.68 19.77,7.23M18,10A1,1 0 0,1 17,9A1,1 0 0,1 18,8A1,1 0 0,1 19,9A1,1 0 0,1 18,10M8,18V13.5H6L10,6V11H12L8,18Z",
  target: "M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4M12,6A6,6 0 0,0 6,12A6,6 0 0,0 12,18A6,6 0 0,0 18,12A6,6 0 0,0 12,6M12,8A4,4 0 0,1 16,12A4,4 0 0,1 12,16A4,4 0 0,1 8,12A4,4 0 0,1 12,8Z",
};

const I18N = {
  de: {
    name: "Mercedes-Benz",
    unavailable: "Nicht verfügbar",
    no_car: "Kein Fahrzeug der Mercedes-Benz-Integration gefunden. Bitte in der Kartenkonfiguration das Fahrzeug wählen.",
    range: "Reichweite",
    target: "Max. Ladestand",
    max_soc: "Maximaler Ladestand",
    max_soc_desc: "Bis zu diesem Wert lädt das Auto die Batterie",
    max_soc_pending: "Wird ans Fahrzeug übertragen …",
    max_soc_hint: "Punkt ziehen zum Ändern",
    range_at_target: "{km} bei {p} %",
    charge: {
      0: "Lädt", 1: "Laden beendet", 2: "Ladepause", 3: "Nicht eingesteckt", 4: "Ladefehler", 5: "Lädt langsam",
      6: "Schnellladen", 7: "Entlädt", 8: "Lädt nicht", 9: "Lädt langsam", 10: "Lädt", 11: "Schnellladen", 12: "Unbekannt",
    },
    charging: "Lädt",
    until: "bis {t}",
    locked: "Verriegelt",
    unlocked: "Entriegelt",
    locking: "Wird verriegelt …",
    unlocking: "Wird entriegelt …",
    jammed: "Schloss blockiert",
    tap_lock: "Zum Verriegeln",
    tap_unlock: "Zum Entriegeln",
    confirm_unlock: "Nochmal tippen",
    climate_on: "Klima läuft",
    climate_off: "Klima aus",
    climate_starting: "Wird gestartet …",
    climate_stopping: "Wird gestoppt …",
    tap_start: "Zum Starten",
    tap_stop: "Zum Stoppen",
    all_closed: "Alles geschlossen",
    open_suffix: "offen",
    pin: "PIN",
    pin_hint: "PIN zum Entriegeln",
    pin_ok: "Entriegeln",
    cancel: "Abbrechen",
    failed: "Befehl fehlgeschlagen",
    wallbox: "Wallbox",
    wb_start: "Laden starten",
    wb_stop: "Laden stoppen",
    wb_starting: "Wird gestartet …",
    wb_stopping: "Wird gestoppt …",
    wb_no_car: "Kein Auto angesteckt",
    wb_modes: { pv: "PV", fast: "Schnell", slow: "Langsam" },
    wb_pv_sub: "Überschuss",
    wb_mode_desc: {
      pv: "Lädt nur mit Solarstrom, der sonst ins Netz ginge",
      fast: "Lädt sofort mit voller Leistung ({a} A, 3-phasig)",
      slow: "Lädt sofort mit reduzierter Leistung ({a} A, 3-phasig)",
      other: "Eigene Einstellung der Wallbox ({m}) – zum Umschalten Modus wählen",
      pending: "Wird an die Wallbox übertragen …",
    },
    wb_lmo: { default: "Standard", eco: "Eco", next_trip: "Nächste Fahrt" },
    wb_battery: "Hausspeicher-Mindeststand",
    wb_battery_desc: "PV-Laden startet erst ab diesem Ladestand des Hausspeichers",
    wb_battery_pending: "Wird an die Wallbox übertragen …",
    wb_state: { idle: "Bereit", charging: "Lädt", wait_car: "Wartet auf das Auto", complete: "Ladung beendet", error: "Fehler", unknown: "Unbekannt" },
    wb_reason: {
      chargingbecausepvsurplus: "Lädt mit PV-Überschuss",
      chargingbecausedischargingpvbattery: "Lädt aus dem Hausspeicher",
      chargingbecauseforcestateon: "Laden erzwungen",
      notchargingbecauseforcestateoff: "Manuell gestoppt",
      notchargingbecauseovertemperature: "Pausiert: zu heiß",
      notchargingbecausescheduler: "Pausiert: Ladezeitplan",
      notchargingbecauseenergylimit: "Energielimit erreicht",
      notchargingbecauseaccesscontrolwait: "Wartet auf Freigabe",
      notchargingbecauseminpauseduration: "Pausiert: Mindestpause",
      notchargingbecausephaseswitch: "Phasen werden umgeschaltet",
      notchargingbecauseloadmanagementdoesntwant: "Pausiert: Lastmanagement",
      notchargingbecauseerror: "Fehler der Wallbox",
      notchargingbecauseunbalancedload: "Pausiert: Schieflast",
      notchargingbecausegridmonitoring: "Pausiert: Netzüberwachung",
    },
    wb_wait_pv: "Wartet auf PV-Überschuss",
    parts: {
      door_fl: "Tür vorne links", door_fr: "Tür vorne rechts", door_rl: "Tür hinten links", door_rr: "Tür hinten rechts",
      win_fl: "Fenster vorne links", win_fr: "Fenster vorne rechts", win_rl: "Fenster hinten links", win_rr: "Fenster hinten rechts",
      windows: "Fenster", deck: "Heckklappe", hood: "Motorhaube", sunroof: "Schiebedach",
    },
    editor: {
      device: "Fahrzeug (Mercedes-Benz)",
      title: "Titel (optional)",
      name: "Name in der Karte (optional)",
      image: "Fahrzeugbild (URL, z. B. /local/auto.webp)",
      show_controls: "Steuerung anzeigen",
      show_target: "Maximalen Ladestand anzeigen",
      target_step: "Schrittweite des Reglers",
      confirm_unlock: "Entriegeln bestätigen lassen",
      ask_pin: "PIN beim Entriegeln abfragen",
      wallbox: "Wallbox (Fronius Wattpilot)",
      show_wallbox: "Wallbox anzeigen",
      wallbox_fast_current: "Ladestrom „Schnell“",
      wallbox_slow_current: "Ladestrom „Langsam“",
      wallbox_battery_step: "Schrittweite Hausspeicher",
      entities: "Entitäten einzeln festlegen",
    },
  },
  en: {
    name: "Mercedes-Benz",
    unavailable: "Unavailable",
    no_car: "No vehicle of the Mercedes-Benz integration found. Please select the vehicle in the card configuration.",
    range: "Range",
    target: "Max. charge",
    max_soc: "Maximum state of charge",
    max_soc_desc: "The car charges the battery up to this level",
    max_soc_pending: "Sending to the car …",
    max_soc_hint: "drag the dot to change",
    range_at_target: "{km} at {p} %",
    charge: {
      0: "Charging", 1: "Charging finished", 2: "Charging paused", 3: "Not plugged in", 4: "Charging error", 5: "Slow charging",
      6: "Fast charging", 7: "Discharging", 8: "Not charging", 9: "Slow charging", 10: "Charging", 11: "Fast charging", 12: "Unknown",
    },
    charging: "Charging",
    until: "until {t}",
    locked: "Locked",
    unlocked: "Unlocked",
    locking: "Locking …",
    unlocking: "Unlocking …",
    jammed: "Lock jammed",
    tap_lock: "Tap to lock",
    tap_unlock: "Tap to unlock",
    confirm_unlock: "Tap again",
    climate_on: "Climate on",
    climate_off: "Climate off",
    climate_starting: "Starting …",
    climate_stopping: "Stopping …",
    tap_start: "Tap to start",
    tap_stop: "Tap to stop",
    all_closed: "All closed",
    open_suffix: "open",
    pin: "PIN",
    pin_hint: "PIN to unlock",
    pin_ok: "Unlock",
    cancel: "Cancel",
    failed: "Command failed",
    wallbox: "Wallbox",
    wb_start: "Start charging",
    wb_stop: "Stop charging",
    wb_starting: "Starting …",
    wb_stopping: "Stopping …",
    wb_no_car: "No car plugged in",
    wb_modes: { pv: "PV", fast: "Fast", slow: "Slow" },
    wb_pv_sub: "surplus",
    wb_mode_desc: {
      pv: "Charges only with solar power that would otherwise go to the grid",
      fast: "Charges right away at full power ({a} A, 3-phase)",
      slow: "Charges right away at reduced power ({a} A, 3-phase)",
      other: "Custom wallbox setting ({m}) – pick a mode to switch",
      pending: "Sending to the wallbox …",
    },
    wb_lmo: { default: "Default", eco: "Eco", next_trip: "Next trip" },
    wb_battery: "Home battery minimum",
    wb_battery_desc: "PV charging starts only once the home battery reaches this level",
    wb_battery_pending: "Sending to the wallbox …",
    wb_state: { idle: "Ready", charging: "Charging", wait_car: "Waiting for the car", complete: "Charging finished", error: "Error", unknown: "Unknown" },
    wb_reason: {
      chargingbecausepvsurplus: "Charging with PV surplus",
      chargingbecausedischargingpvbattery: "Charging from the home battery",
      chargingbecauseforcestateon: "Charging forced",
      notchargingbecauseforcestateoff: "Stopped manually",
      notchargingbecauseovertemperature: "Paused: too hot",
      notchargingbecausescheduler: "Paused: schedule",
      notchargingbecauseenergylimit: "Energy limit reached",
      notchargingbecauseaccesscontrolwait: "Waiting for authorisation",
      notchargingbecauseminpauseduration: "Paused: minimum pause",
      notchargingbecausephaseswitch: "Switching phases",
      notchargingbecauseloadmanagementdoesntwant: "Paused: load management",
      notchargingbecauseerror: "Wallbox error",
      notchargingbecauseunbalancedload: "Paused: unbalanced load",
      notchargingbecausegridmonitoring: "Paused: grid monitoring",
    },
    wb_wait_pv: "Waiting for PV surplus",
    parts: {
      door_fl: "Front left door", door_fr: "Front right door", door_rl: "Rear left door", door_rr: "Rear right door",
      win_fl: "Front left window", win_fr: "Front right window", win_rl: "Rear left window", win_rr: "Rear right window",
      windows: "Windows", deck: "Tailgate", hood: "Bonnet", sunroof: "Sunroof",
    },
    editor: {
      device: "Vehicle (Mercedes-Benz)",
      title: "Title (optional)",
      name: "Name inside the card (optional)",
      image: "Vehicle image (URL, e.g. /local/car.webp)",
      show_controls: "Show controls",
      show_target: "Show maximum state of charge",
      target_step: "Slider step",
      confirm_unlock: "Confirm before unlocking",
      ask_pin: "Ask for PIN when unlocking",
      wallbox: "Wallbox (Fronius Wattpilot)",
      show_wallbox: "Show wallbox",
      wallbox_fast_current: "Current for “Fast”",
      wallbox_slow_current: "Current for “Slow”",
      wallbox_battery_step: "Home battery step",
      entities: "Override entities",
    },
  },
};

const DEFAULTS = {
  show_controls: true,
  show_target: true,
  confirm_unlock: true,
  ask_pin: false,
  target_step: 10,
  show_wallbox: true,
  wallbox_fast_current: 16,
  wallbox_slow_current: 6,
  wallbox_battery_step: 5,
};

/* ---------------------------------------------------------------- helpers */

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * Turns a file-system path to the `www` folder (as shown by the File editor or
 * Studio Code Server) into the URL Home Assistant serves it at, e.g.
 * `/homeassistant/www/images/car.png` or `/config/www/car.png` → `/local/…`.
 * Anything else (URLs, `/local/…`, `/api/…`, `data:` …) is returned unchanged.
 */
const imageUrl = (src) => {
  const s = String(src ?? "").trim();
  const m = s.match(/^\/?(?:(?:homeassistant|config)\/)?www\/(.+)$/i);
  if (m) return `/local/${m[1]}`;
  if (/^local\//i.test(s)) return `/${s}`;
  return s;
};

const svgIcon = (path, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>`;

const usable = (st) => st && st.state !== "unavailable" && st.state !== "unknown";
const num = (st) => {
  if (!usable(st)) return null;
  const v = Number(st.state);
  return Number.isFinite(v) ? v : null;
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** door / lid / hood flags of the API: true / 1 = open */
const flagOpen = (v) => v === true || v === 1 || v === "1" || v === "true" || v === "open";
/** window status of the API: 2 = closed, everything else (0 intermediate, 1 open, 3/4 airing, 5 running) = open */
const windowOpen = (v) => {
  if (v == null || v === "" || v === "unknown" || v === "unavailable") return false;
  if (v === "closed") return false;
  const n = Number(v);
  return Number.isFinite(n) ? n !== 2 : v !== "2";
};

function fireEvent(node, type, detail) {
  node.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
}

/* ------------------------------------------------------------------ card */

class MercedesEvCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._pending = {};
    this._busy = false;
    this._confirm = false;
    this._pin = false;
    this._error = null;
  }

  static getConfigElement() {
    return document.createElement("mercedes-ev-card-editor");
  }

  static getStubConfig(hass) {
    const card = new MercedesEvCard();
    card._hass = hass;
    card._config = { ...DEFAULTS };
    const device = card._findDevice();
    return device ? { device } : {};
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    this._config = { ...DEFAULTS, ...config };
    this._refs = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const ents = this._resolveEntities();
    const refs = [hass.locale, hass.language, ...Object.values(ents).map((id) => hass.states[id])];
    const prev = this._refs;
    const changed = !prev || prev.length !== refs.length || refs.some((r, i) => r !== prev[i]);
    if (!changed) return;
    this._refs = refs;
    this._checkCommandError();
    if (this._busy) this._dirty = true;
    else this._render();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    this._timer = setInterval(() => {
      const now = Date.now();
      if (Object.values(this._pending).some((p) => p.until < now) && !this._busy) this._render();
    }, 3000);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
  }

  getCardSize() {
    if (this._config?.show_controls === false) return 3;
    return this._wallbox ? 8 : 5;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  /* -------------------------------------------------------- data access */

  get _t() {
    const lang = (this._hass?.locale?.language || this._hass?.language || "en").slice(0, 2);
    return I18N[lang] || I18N.en;
  }

  get _lang() {
    return this._hass?.locale?.language || this._hass?.language || "en";
  }

  _entitiesOf(deviceId) {
    return Object.values(this._hass.entities || {}).filter((e) => e.device_id === deviceId);
  }

  /** first device of the integration that has a state of charge (= an electric car) */
  _findDevice() {
    const cfg = this._config || {};
    if (cfg.device) return cfg.device;
    const ents = Object.values(this._hass.entities || {}).filter((e) => e.platform === PLATFORM && e.device_id);
    const soc = ents.find((e) => e.entity_id.startsWith("sensor.") && (e.translation_key === "soc" || ROLES.soc[2].test(e.entity_id)));
    if (soc) return soc.device_id;
    return ents.find((e) => e.entity_id.startsWith("lock."))?.device_id;
  }

  /** first device of the Wattpilot integration (or config `wallbox`) */
  _findWallbox() {
    const cfg = this._config || {};
    if (cfg.wallbox) return cfg.wallbox;
    return Object.values(this._hass.entities || {}).find((e) => e.platform === WB_PLATFORM && e.device_id && e.entity_id.startsWith("select."))?.device_id;
  }

  /** assign entities to roles: first by translation key (stable), then by entity id pattern */
  _matchRoles(list, roles, result) {
    for (const pass of [0, 1]) {
      for (const [role, [domain, key, re]] of Object.entries(roles)) {
        if (result[role]) continue;
        const hit = list.find((e) => {
          if (!e.entity_id.startsWith(domain + ".")) return false;
          return pass === 0 ? e.translation_key === key : re.test(e.entity_id);
        });
        if (hit) result[role] = hit.entity_id;
      }
    }
  }

  _resolveEntities() {
    const hass = this._hass;
    const result = {};
    if (!hass || !this._config) return result;
    const device = this._findDevice();
    this._device = device;
    if (device) this._matchRoles(this._entitiesOf(device), ROLES, result);
    const wallbox = this._config.show_wallbox === false ? null : this._findWallbox();
    this._wallbox = wallbox;
    if (wallbox) this._matchRoles(this._entitiesOf(wallbox), WB_ROLES, result);
    for (const [role, id] of Object.entries(this._config.entities || {})) if (id) result[role] = id;
    this._entities = result;
    return result;
  }

  _state(role) {
    const id = this._entities?.[role];
    return id ? this._hass.states[id] : undefined;
  }

  /** value we just sent wins until the car confirms it (or it times out) */
  _withPending(key, actual) {
    const p = this._pending[key];
    if (!p) return { value: actual, pending: false };
    if (actual === p.value || Date.now() > p.until) {
      delete this._pending[key];
      return { value: actual, pending: false };
    }
    return { value: p.value, pending: true };
  }

  _climateActive() {
    const b = this._state("preclimate");
    if (usable(b)) return b.state === "on" || b.attributes.precondActive === true || flagOpen(b.attributes.precondNow);
    const s = this._state("precond_switch");
    return usable(s) ? s.state === "on" : null;
  }

  _lockState() {
    const l = this._state("lock");
    if (usable(l)) {
      if (l.state === "locked") return "locked";
      if (["unlocked", "open", "opening"].includes(l.state)) return "unlocked";
      return l.state; // locking, unlocking, jammed
    }
    const s = this._state("lock_sensor");
    if (!usable(s)) return null;
    // doorlockstatusvehicle: 0 unlocked, 1 locked internally, 2 locked externally, 3 selectively unlocked
    return s.state === "1" || s.state === "2" ? "locked" : "unlocked";
  }

  /** list of open doors, windows, lids – keys of I18N.parts */
  _openParts() {
    const open = [];
    const lockA = this._state("lock_sensor")?.attributes || {};
    for (const [k, attr] of [["door_fl", "doorstatusfrontleft"], ["door_fr", "doorstatusfrontright"], ["door_rl", "doorstatusrearleft"], ["door_rr", "doorstatusrearright"]]) {
      if (flagOpen(lockA[attr])) open.push(k);
    }
    const winSt = this._state("windows");
    const winA = winSt?.attributes || {};
    let anyWin = false;
    for (const [k, attr, suffix] of [
      ["win_fl", "windowstatusfrontleft", "front_left"],
      ["win_fr", "windowstatusfrontright", "front_right"],
      ["win_rl", "windowstatusrearleft", "rear_left"],
      ["win_rr", "windowstatusrearright", "rear_right"],
    ]) {
      let v = winA[attr];
      if (v == null && this._entities.lock_sensor) {
        // separate window sensors of the integration
        const base = this._entities.lock_sensor.replace(/_lock$/, "");
        v = this._hass.states[`${base}_window_status_${suffix}`]?.state;
      }
      if (windowOpen(v)) {
        open.push(k);
        anyWin = true;
      }
    }
    if (!anyWin && usable(winSt) && winSt.state === "off") open.push("windows");
    if (flagOpen(winA.sunroofstatus) || (winA.sunroofstatus != null && Number(winA.sunroofstatus) > 0)) open.push("sunroof");
    const deck = this._state("deck_lid");
    if ((usable(deck) && deck.state === "on") || flagOpen(lockA.decklidstatus)) open.push("deck");
    if (flagOpen(lockA.engineHoodStatus)) open.push("hood");
    return [...new Set(open)];
  }

  _data() {
    const soc = num(this._state("soc"));
    const maxSt = this._state("max_soc");
    const max = this._withPending("max_soc", num(maxSt));
    const statusSt = this._state("charging_status");
    const statusCode = usable(statusSt) ? Number(statusSt.state) : null;
    const activeSt = this._state("charging_active");
    const charging = usable(activeSt) ? activeSt.state === "on" : [0, 5, 6, 9, 10, 11].includes(statusCode);
    const climate = this._withPending("climate", this._climateActive());
    const lock = this._withPending("lock", this._lockState());
    return {
      soc,
      max: max.value,
      maxPending: max.pending,
      range: num(this._state("range")),
      rangeMax: num(this._state("range_max_soc")),
      power: num(this._state("charging_power")),
      end: usable(this._state("end_of_charge")) ? new Date(this._state("end_of_charge").state) : null,
      statusCode,
      charging,
      climate: climate.value,
      climatePending: climate.pending,
      lock: lock.value,
      lockPending: lock.pending,
      open: this._openParts(),
    };
  }

  /** current wallbox charging current: number entity, else the preset select */
  _wbCurrent() {
    return num(this._state("wb_current")) ?? num(this._state("wb_current_preset"));
  }

  /** "pv", "fast", "slow" or null (any other combination set in the app) */
  _wbModeActual() {
    const lmo = this._state("wb_mode");
    if (!usable(lmo)) return null;
    const c = this._config;
    const amp = this._wbCurrent();
    if (lmo.state === "eco" && this._state("wb_pv")?.state !== "off") return "pv";
    if (lmo.state === "default" && amp != null) {
      if (amp >= Number(c.wallbox_fast_current)) return "fast";
      if (amp <= Number(c.wallbox_slow_current)) return "slow";
    }
    return null;
  }

  _wbData() {
    if (!this._wallbox || !this._state("wb_mode")) return null;
    const status = this._state("wb_status");
    const plug = this._state("wb_plug");
    const reason = this._state("wb_reason");
    const charging = usable(status) ? status.state === "charging" : usable(plug) && plug.state === "charging";
    // go-e / Wattpilot car state: idle = no car plugged in
    const noCar = usable(plug) ? plug.state === "no_car" : usable(status) && status.state === "idle";
    const mode = this._withPending("wb_mode", this._wbModeActual());
    const charge = this._withPending("wb_charge", charging);
    const battery = this._withPending("wb_battery", num(this._state("wb_battery")));
    return {
      available: usable(this._state("wb_mode")),
      mode: mode.value,
      modePending: mode.pending,
      lmo: this._state("wb_mode")?.state,
      amp: this._wbCurrent(),
      charging: charge.value,
      chargePending: charge.pending,
      noCar,
      status: usable(status) ? status.state : null,
      reason: usable(reason) ? reason.state : null,
      power: num(this._state("wb_power")),
      energy: num(this._state("wb_energy")),
      battery: battery.value,
      batteryPending: battery.pending,
    };
  }

  /** status text of the wallbox: why it charges or not, power, energy */
  _wbLine(w) {
    const t = this._t;
    if (!w.available) return t.unavailable;
    if (w.noCar) return t.wb_no_car;
    let text = (w.reason && t.wb_reason[w.reason]) || "";
    if (!text) {
      // Eco mode without surplus reports a fallback / tariff reason
      if (!w.charging && w.mode === "pv" && /fallback|awattar/.test(w.reason || "")) text = t.wb_wait_pv;
      else text = t.wb_state[w.status] || (w.charging ? t.charging : "");
    }
    const extra = [];
    if (w.charging && w.power > 0) extra.push(`${this._fmt(w.power, 1)} kW`);
    if (w.energy > 0) extra.push(`${this._fmt(w.energy, 1)} kWh`);
    return [text, ...extra].filter(Boolean).join(" · ");
  }

  /* --------------------------------------------------------- formatting */

  _fmt(v, digits = 0) {
    return new Intl.NumberFormat(this._lang, { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(v);
  }

  _fmtTime(d) {
    if (!(d instanceof Date) || isNaN(d)) return "";
    const today = new Date();
    const sameDay = d.toDateString() === today.toDateString();
    const opts = sameDay ? { hour: "2-digit", minute: "2-digit" } : { weekday: "short", hour: "2-digit", minute: "2-digit" };
    return new Intl.DateTimeFormat(this._lang, opts).format(d);
  }

  _socColor(soc) {
    if (soc == null) return "#9e9e9e";
    if (soc <= 10) return COLORS.critical;
    if (soc < 25) return COLORS.low;
    return COLORS.ok;
  }

  /* ----------------------------------------------------------- services */

  _call(role, service, data = {}) {
    const id = this._entities[role];
    if (!id) return Promise.resolve();
    if (!role.startsWith("wb_")) this._cmdAt = Date.now(); // the car sensor reports only car commands
    this._error = null;
    return this._hass.callService(id.split(".")[0], service, { entity_id: id, ...data });
  }

  _fail(key, err) {
    delete this._pending[key];
    this._error = (err && (err.message || err.error?.message)) || this._t.failed;
    this._render();
  }

  /** the integration reports failed commands in the attributes of its "car" sensor */
  _checkCommandError() {
    const car = this._state("car");
    if (!car || !this._cmdAt) return;
    const a = car.attributes;
    if (new Date(car.last_updated).getTime() < this._cmdAt - 1000) return;
    if (/fail|error/i.test(a.last_command_state || "") && a.last_command_error_message) {
      this._error = `${this._t.failed}: ${a.last_command_error_message}`;
      this._pending = {};
      this._cmdAt = null;
    }
  }

  _setMaxSoc(value) {
    this._pending.max_soc = { value, until: Date.now() + PENDING_MS };
    this._call("max_soc", "set_value", { value }).catch((e) => this._fail("max_soc", e));
    this._render();
  }

  _toggleClimate(active) {
    const on = !active;
    this._pending.climate = { value: on, until: Date.now() + PENDING_MS };
    const btn = on ? "preclimate_start" : "preclimate_stop";
    const p = this._entities[btn]
      ? this._call(btn, "press")
      : this._call("precond_switch", on ? "turn_on" : "turn_off");
    p.catch((e) => this._fail("climate", e));
    this._render();
  }

  _setWbCurrent(amps) {
    if (this._entities.wb_current) return this._call("wb_current", "set_value", { value: amps });
    const preset = this._state("wb_current_preset");
    const opts = (preset?.attributes.options || []).map(Number).filter(Number.isFinite);
    if (!opts.length) return Promise.resolve();
    // nearest preset at or below the wanted current
    const opt = opts.filter((o) => o <= amps).sort((a, b) => b - a)[0] ?? Math.min(...opts);
    return this._call("wb_current_preset", "select_option", { option: String(opt) });
  }

  /** pv: Eco + PV surplus at full current · fast / slow: Default mode at the configured current */
  async _setWbMode(mode) {
    const c = this._config;
    this._pending.wb_mode = { value: mode, until: Date.now() + WB_PENDING_MS };
    this._render();
    try {
      const amps = Number(mode === "slow" ? c.wallbox_slow_current : c.wallbox_fast_current);
      if (this._wbCurrent() !== amps) await this._setWbCurrent(amps);
      if (mode === "pv") {
        if (this._state("wb_pv")?.state !== "on") await this._call("wb_pv", "turn_on");
        await this._call("wb_mode", "select_option", { option: "eco" });
      } else {
        await this._call("wb_mode", "select_option", { option: "default" });
      }
    } catch (e) {
      this._fail("wb_mode", e);
    }
  }

  _toggleWbCharge(charging) {
    const start = !charging;
    this._pending.wb_charge = { value: start, until: Date.now() + WB_PENDING_MS };
    this._call(start ? "wb_start" : "wb_stop", "press").catch((e) => this._fail("wb_charge", e));
    this._render();
  }

  _setWbBattery(value) {
    this._pending.wb_battery = { value, until: Date.now() + WB_PENDING_MS };
    this._call("wb_battery", "set_value", { value }).catch((e) => this._fail("wb_battery", e));
    this._render();
  }

  _lock() {
    this._pending.lock = { value: "locked", until: Date.now() + PENDING_MS };
    this._call("lock", "lock").catch((e) => this._fail("lock", e));
    this._render();
  }

  _unlock(code) {
    this._pending.lock = { value: "unlocked", until: Date.now() + PENDING_MS };
    this._pin = false;
    this._busy = false;
    const data = code ? { code } : {};
    this._call("lock", "unlock", data).catch((e) => {
      // no PIN stored in the integration options: ask for it on the card
      const codeFormat = this._state("lock")?.attributes.code_format;
      if (!code && codeFormat) {
        delete this._pending.lock;
        this._pin = true;
        this._render();
        return;
      }
      this._fail("lock", e);
    });
    this._render();
  }

  /* ------------------------------------------------------------- render */

  _render() {
    if (!this._config || !this._hass) return;
    this._dirty = false;
    const t = this._t;
    const c = this._config;
    this._resolveEntities();

    let body;
    if (!this._device || (!this._state("soc") && !this._state("lock"))) {
      body = `<div class="warning">${esc(t.no_car)}</div>`;
    } else {
      const d = this._data();
      body = `
        <div class="main">
          <div class="info">${this._renderHead(d)}</div>
          ${this._renderPhoto(d)}
        </div>
        ${this._renderStatus(d)}
        ${this._error ? `<div class="error">${svgIcon(ICONS.alert, 16)}<span>${esc(this._error)}</span></div>` : ""}
        ${c.show_controls ? this._renderControls(d) : ""}`;
    }

    this.shadowRoot.innerHTML = `
      <style>${STYLES}</style>
      <ha-card>
        ${c.title ? `<div class="card-header">${esc(c.title)}</div>` : ""}
        <div class="content">${body}</div>
      </ha-card>`;
    this._bind();
  }

  /** small status symbols: lock, open parts, climate, charging */
  _badges(d) {
    const t = this._t;
    const locked = d.lock === "locked";
    const badges = [];
    if (d.lock != null) {
      badges.push(`<span class="badge" style="--c:${locked ? COLORS.ok : COLORS.open}" title="${esc(locked ? t.locked : t.unlocked)}">${svgIcon(locked ? ICONS.lock : ICONS.unlock, 14)}</span>`);
    }
    if (d.open.length) badges.push(`<span class="badge" style="--c:${COLORS.open}" title="${esc(d.open.map((k) => t.parts[k]).join(", "))}">${svgIcon(ICONS.alert, 14)}</span>`);
    if (d.climate) badges.push(`<span class="badge spin" style="--c:${COLORS.climate}" title="${esc(t.climate_on)}">${svgIcon(ICONS.fan, 14)}</span>`);
    if (d.charging) badges.push(`<span class="badge pulse" style="--c:${COLORS.charge}" title="${esc(t.charging)}">${svgIcon(ICONS.bolt, 14)}</span>`);
    return badges.join("");
  }

  /** optional photo of the car (config `image`) with the status symbols on top */
  _renderPhoto(d) {
    const badges = this._badges(d);
    if (!this._config.image) return badges ? `<div class="badges inline">${badges}</div>` : "";
    return `
      <div class="photo${d.climate ? " climate" : ""}" role="button" tabindex="0" data-entity="${esc(this._entities.lock_sensor || this._entities.lock || "")}">
        <img src="${esc(imageUrl(this._config.image))}" alt="${esc(this._carName())}" draggable="false">
        ${badges ? `<div class="badges">${badges}</div>` : ""}
      </div>`;
  }

  _carName() {
    const c = this._config;
    const dev = this._device && this._hass.devices?.[this._device];
    return c.name ?? (dev?.name_by_user || dev?.model || this._t.name);
  }

  _chargeLine(d) {
    const t = this._t;
    if (d.statusCode == null && !d.charging) return null;
    let text = t.charge[d.statusCode] ?? (d.charging ? t.charging : "");
    if (!text) return null;
    if (d.charging) {
      const extra = [];
      if (d.power != null && d.power > 0) extra.push(`${this._fmt(d.power, 1)} kW`);
      if (d.end && !isNaN(d.end)) extra.push(t.until.replace("{t}", this._fmtTime(d.end)));
      if (extra.length) text += ` · ${extra.join(" · ")}`;
      return { text, icon: ICONS.bolt, color: COLORS.charge, pulse: true };
    }
    if (d.statusCode === 4) return { text, icon: ICONS.alert, color: COLORS.critical };
    if (d.statusCode === 1) return { text, icon: ICONS.check, color: COLORS.ok };
    if (d.statusCode === 3) return { text, icon: ICONS.plug, color: "var(--secondary-text-color)" };
    return { text, icon: ICONS.pause, color: "var(--secondary-text-color)" };
  }

  /** name, state of charge and range – left of the photo */
  _renderHead(d) {
    const c = this._config;
    const dev = this._device && this._hass.devices?.[this._device];
    const plate = c.name ? "" : dev?.name_by_user && dev?.model ? "" : dev?.name || "";
    return `
      <div class="name">${esc(this._carName())}${plate ? `<span class="plate">${esc(plate)}</span>` : ""}</div>
      <div class="soc" data-entity="${esc(this._entities.soc || "")}" role="button" tabindex="0">
        <span class="big">${d.soc == null ? "–" : esc(this._fmt(d.soc))}</span><span class="unit">%</span>
      </div>
      <div class="range" data-entity="${esc(this._entities.range || "")}" role="button" tabindex="0">
        ${svgIcon(ICONS.road, 16)}<span class="mid">${d.range == null ? "–" : esc(this._fmt(d.range))}</span><span class="unit-s">km</span>
      </div>`;
  }

  /** charge bar, charge target, charging state and open parts – full width */
  _renderStatus(d) {
    const t = this._t;
    const color = this._socColor(d.soc);
    const line = this._chargeLine(d);

    let rangeSub = "";
    if (d.rangeMax != null && d.max != null && d.soc != null && d.soc < d.max - 0.5) {
      rangeSub = t.range_at_target.replace("{km}", `${this._fmt(d.rangeMax)} km`).replace("{p}", this._fmt(d.max));
    }

    // maximum state of charge: a handle on the charge bar (unless controls are hidden)
    const c = this._config;
    const maxSt = this._state("max_soc");
    let target = null;
    if (c.show_controls && c.show_target && usable(maxSt)) {
      const a = maxSt.attributes;
      const step = Math.max(Number(a.step) || 1, Number(c.target_step) || 1);
      const min = Math.ceil(Number(a.min ?? 50) / step) * step;
      const max = Number(a.max ?? 100);
      target = { step, min, max, value: clamp(d.max ?? max, min, max) };
    }

    let alert = "";
    if (d.open.length) {
      const parts = d.open.map((k) => t.parts[k]);
      alert = `<div class="alert open" data-entity="${esc(this._entities.lock_sensor || "")}">${svgIcon(ICONS.alert, 15)}<span>${esc(parts.join(", "))} ${esc(t.open_suffix)}</span></div>`;
    } else if (this._state("lock_sensor") || this._state("windows")) {
      alert = `<div class="alert ok">${svgIcon(ICONS.check, 15)}<span>${esc(t.all_closed)}</span></div>`;
    }

    return `
      <div class="status">
        <div class="bar-wrap${target ? " editable" : ""}">
          <div class="bar" style="--soc-color:${color}">
            <div class="bar-fill${d.charging ? " charging" : ""}" style="width:${clamp(d.soc ?? 0, 0, 100)}%"></div>
            ${d.max != null && !target ? `<div class="bar-max" style="left:${clamp(d.max, 0, 100)}%"></div>` : ""}
          </div>
          ${target ? `<input class="soc-slider${d.maxPending ? " pending" : ""}" type="range" min="0" max="100" step="${target.step}"
            value="${target.value}" data-min="${target.min}" data-max="${target.max}" aria-label="${esc(t.max_soc)}">` : ""}
        </div>
        <div class="sub">
          ${d.max != null ? `<span class="target-label">${svgIcon(ICONS.target, 13)} ${esc(t.target)} <b class="target-val">${esc(this._fmt(target ? target.value : d.max))}</b> %</span>` : ""}
          ${rangeSub ? `<span>· ${esc(target ? `${this._fmt(d.rangeMax)} km` : rangeSub)}</span>` : ""}
          ${d.maxPending ? `<span class="target-hint pending">· ${esc(t.max_soc_pending)}</span>`
            : target ? `<span class="target-hint">· ${esc(t.max_soc_hint)}</span>` : ""}
        </div>
        <div class="lines">
          ${line ? `<div class="state" style="--state-color:${line.color}" data-entity="${esc(this._entities.charging_status || "")}">
            <span class="state-icon${line.pulse ? " pulse" : ""}">${svgIcon(line.icon, 14)}</span><span>${esc(line.text)}</span></div>` : ""}
          ${alert}
        </div>
      </div>`;
  }

  _renderControls(d) {
    const t = this._t;
    const c = this._config;
    const rows = [];

    // lock + climate tiles
    const tiles = [];
    if (this._state("lock") || this._state("lock_sensor")) {
      const locked = d.lock === "locked";
      const canControl = usable(this._state("lock"));
      let label, hint;
      if (d.lockPending) {
        label = d.lock === "locked" ? t.locking : t.unlocking;
        hint = "";
      } else if (d.lock === "locking" || d.lock === "unlocking") {
        label = t[d.lock];
        hint = "";
      } else if (d.lock === "jammed") {
        label = t.jammed;
        hint = t.tap_lock;
      } else {
        label = locked ? t.locked : d.lock == null ? t.unavailable : t.unlocked;
        hint = !canControl ? "" : locked ? (this._confirm ? t.confirm_unlock : t.tap_unlock) : t.tap_lock;
      }
      const color = locked ? COLORS.ok : d.lock == null ? "#9e9e9e" : COLORS.open;
      tiles.push(`
        <button class="tile lock${this._confirm ? " confirm" : ""}${d.lockPending ? " busy" : ""}" style="--c:${color}"${canControl && !d.lockPending ? "" : " disabled"}>
          <span class="tile-icon${d.lockPending ? " pulse" : ""}">${svgIcon(locked ? ICONS.lock : ICONS.unlock, 20)}</span>
          <span class="tile-text"><b>${esc(label)}</b>${hint ? `<small>${esc(hint)}</small>` : ""}</span>
        </button>`);
    }
    const canClimate = this._entities.preclimate_start || this._entities.precond_switch;
    if (canClimate || this._state("preclimate")) {
      const on = d.climate === true;
      let label = on ? t.climate_on : d.climate == null ? t.unavailable : t.climate_off;
      let hint = on ? t.tap_stop : t.tap_start;
      if (d.climatePending) {
        label = on ? t.climate_starting : t.climate_stopping;
        hint = "";
      }
      const color = on ? COLORS.climate : "var(--secondary-text-color)";
      tiles.push(`
        <button class="tile climate${on ? " on" : ""}${d.climatePending ? " busy" : ""}" style="--c:${color}"${canClimate && !d.climatePending ? "" : " disabled"}>
          <span class="tile-icon${on || d.climatePending ? " spin" : ""}">${svgIcon(ICONS.fan, 20)}</span>
          <span class="tile-text"><b>${esc(label)}</b>${hint ? `<small>${esc(hint)}</small>` : ""}</span>
        </button>`);
    }
    if (tiles.length) rows.push(`<div class="tiles">${tiles.join("")}</div>`);

    // wallbox
    const w = c.show_wallbox ? this._wbData() : null;
    if (w) rows.push(this._renderWallbox(w));

    // PIN prompt for unlocking
    if (this._pin) {
      rows.push(`
        <form class="pin">
          <input class="pin-input" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="${esc(t.pin_hint)}" aria-label="${esc(t.pin)}">
          <button type="submit" class="pin-ok">${esc(t.pin_ok)}</button>
          <button type="button" class="pin-cancel">${esc(t.cancel)}</button>
        </form>`);
    }

    if (!rows.length) return "";
    return `<div class="controls">${rows.join("")}</div>`;
  }

  /** labelled slider with − / + buttons; committed in _bind via data-slider */
  _sliderCtrl({ key, st, icon, color, label, desc, pending, min, max, step, value, unit = "%" }) {
    const val = clamp(value ?? max, min, max);
    const dis = usable(st) ? "" : " disabled";
    return `
        <div class="ctrl" data-slider="${key}" style="--c:${color}">
          <div class="ctrl-head">
            <span class="ctrl-icon">${svgIcon(icon, 18)}</span>
            <div class="ctrl-text">
              <div class="ctrl-label">${esc(label)}</div>
              <div class="ctrl-desc${pending ? " pending" : ""}">${esc(desc)}</div>
            </div>
            <div class="ctrl-value"><span class="val">${esc(this._fmt(val))}</span> ${esc(unit)}</div>
          </div>
          <div class="slider-row">
            <button class="icon-btn dec" aria-label="−"${dis}>${svgIcon(ICONS.minus, 18)}</button>
            <input class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${esc(label)}"
              style="--p:${((val - min) / (max - min || 1)) * 100}%"${dis}>
            <button class="icon-btn inc" aria-label="+"${dis}>${svgIcon(ICONS.plus, 18)}</button>
          </div>
        </div>`;
  }

  /** Fronius Wattpilot: start / stop, charging mode, home battery threshold for PV surplus */
  _renderWallbox(w) {
    const t = this._t;
    const c = this._config;
    const fast = Number(c.wallbox_fast_current);
    const slow = Number(c.wallbox_slow_current);
    const kw = (a) => { const v = kwOf(a); return `${this._fmt(v >= 10 ? Math.round(v) : v, 1)} kW`; };

    // one button: stop while charging, start otherwise
    const canStart = this._entities.wb_start && this._entities.wb_stop && w.available && !w.noCar;
    const on = w.charging;
    let btnLabel = on ? t.wb_stop : t.wb_start;
    if (w.chargePending) btnLabel = on ? t.wb_starting : t.wb_stopping;
    const btnColor = on ? COLORS.critical : COLORS.charge;
    const button = `
          <button class="wb-btn${on ? " stop" : ""}" style="--c:${btnColor}"${canStart && !w.chargePending ? "" : " disabled"}>
            ${svgIcon(on ? ICONS.stop : ICONS.play, 16)}<span>${esc(btnLabel)}</span>
          </button>`;

    const modes = [
      ["pv", t.wb_modes.pv, t.wb_pv_sub],
      ["fast", t.wb_modes.fast, kw(fast)],
      ["slow", t.wb_modes.slow, kw(slow)],
    ];
    const seg = modes.map(([k, label, sub]) => `
            <button class="seg-btn${w.mode === k ? " active" : ""}" data-mode="${k}" aria-pressed="${w.mode === k}"${w.available ? "" : " disabled"}>
              <b>${k === "pv" ? svgIcon(ICONS.sun, 14) : ""}${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}
            </button>`).join("");
    let desc;
    if (w.modePending) desc = t.wb_mode_desc.pending;
    else if (w.mode) desc = t.wb_mode_desc[w.mode].replace("{a}", this._fmt(w.mode === "slow" ? slow : fast));
    else {
      const m = [t.wb_lmo[w.lmo] || w.lmo, w.amp != null ? `${this._fmt(w.amp)} A` : ""].filter(Boolean).join(", ");
      desc = t.wb_mode_desc.other.replace("{m}", m);
    }

    let battery = "";
    const batSt = this._state("wb_battery");
    if (w.mode === "pv" && batSt) {
      const a = batSt.attributes;
      const step = Math.max(Number(a.step) || 1, Number(c.wallbox_battery_step) || 1);
      battery = this._sliderCtrl({
        key: "wb_battery", st: batSt, icon: ICONS.battery, color: COLORS.ok,
        label: t.wb_battery, desc: w.batteryPending ? t.wb_battery_pending : t.wb_battery_desc, pending: w.batteryPending,
        min: Number(a.min ?? 0), max: Number(a.max ?? 100), step, value: w.battery,
      });
    }

    const statusColor = w.charging ? COLORS.charge : w.noCar || !w.available ? "#9e9e9e" : COLORS.ok;
    return `
        <div class="wallbox">
          <div class="ctrl-head">
            <span class="ctrl-icon${w.charging ? " pulse" : ""}" style="--c:${statusColor}" data-entity="${esc(this._entities.wb_status || this._entities.wb_plug || "")}" role="button" tabindex="0">${svgIcon(w.charging ? ICONS.bolt : ICONS.ev, 18)}</span>
            <div class="ctrl-text">
              <div class="ctrl-label">${esc(t.wallbox)}</div>
              <div class="ctrl-desc">${esc(this._wbLine(w))}</div>
            </div>
            ${button}
          </div>
          <div class="seg" role="group" aria-label="${esc(t.wallbox)}">${seg}</div>
          <div class="seg-desc${w.modePending ? " pending" : ""}">${esc(desc)}</div>
          ${battery}
        </div>`;
  }

  _bind() {
    const root = this.shadowRoot;
    root.querySelectorAll("[data-entity]").forEach((el) => {
      if (!el.dataset.entity) return;
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        fireEvent(this, "hass-more-info", { entityId: el.dataset.entity });
      });
    });

    const soc = root.querySelector(".soc-slider");
    if (soc) {
      const min = Number(soc.dataset.min);
      const max = Number(soc.dataset.max);
      const step = Number(soc.step) || 1;
      const label = root.querySelector(".target-val");
      // the slider spans 0–100 % like the bar, the entity allows only min–max
      const limit = () => {
        const v = clamp(Number(soc.value), min, max);
        if (Number(soc.value) !== v) soc.value = v;
        label.textContent = this._fmt(v);
        return v;
      };
      const commit = () => {
        this._busy = false;
        const value = limit();
        if (value !== this._data().max) this._setMaxSoc(value);
        else this._render();
      };
      soc.addEventListener("pointerdown", () => (this._busy = true));
      soc.addEventListener("input", () => {
        this._busy = true;
        limit();
      });
      soc.addEventListener("change", commit);
      soc.addEventListener("blur", () => {
        if (this._busy) commit();
      });
    }

    root.querySelectorAll("[data-slider]").forEach((ctrl) => {
      const key = ctrl.dataset.slider;
      const slider = ctrl.querySelector(".slider");
      const label = ctrl.querySelector(".val");
      const min = Number(slider.min);
      const max = Number(slider.max);
      const step = Number(slider.step) || 1;
      const show = () => {
        label.textContent = this._fmt(Number(slider.value));
        slider.style.setProperty("--p", `${((slider.value - min) / (max - min || 1)) * 100}%`);
      };
      const current = () => (key === "max_soc" ? this._data().max : this._wbData()?.battery);
      const commit = (v) => {
        this._busy = false;
        const value = clamp(Math.round(Number(v) / step) * step, min, max);
        if (value === current()) return this._render();
        if (key === "max_soc") this._setMaxSoc(value);
        else this._setWbBattery(value);
      };
      slider.addEventListener("pointerdown", () => (this._busy = true));
      slider.addEventListener("input", () => {
        this._busy = true;
        show();
      });
      slider.addEventListener("change", () => commit(slider.value));
      slider.addEventListener("blur", () => {
        if (this._busy) commit(slider.value);
      });
      ctrl.querySelector(".dec")?.addEventListener("click", () => commit(Number(slider.value) - step));
      ctrl.querySelector(".inc")?.addEventListener("click", () => commit(Number(slider.value) + step));
    });

    root.querySelector(".wb-btn")?.addEventListener("click", () => this._toggleWbCharge(this._wbData()?.charging === true));
    root.querySelectorAll(".seg-btn").forEach((b) =>
      b.addEventListener("click", () => {
        if (b.dataset.mode !== this._wbData()?.mode) this._setWbMode(b.dataset.mode);
      }),
    );

    root.querySelector(".tile.lock")?.addEventListener("click", () => {
      const d = this._data();
      if (d.lock !== "locked") {
        this._confirm = false;
        this._lock();
        return;
      }
      if (this._config.ask_pin) {
        this._pin = true;
        this._render();
        return;
      }
      if (this._config.confirm_unlock && !this._confirm) {
        this._confirm = true;
        clearTimeout(this._confirmTimer);
        this._confirmTimer = setTimeout(() => {
          this._confirm = false;
          this._render();
        }, 4000);
        this._render();
        return;
      }
      this._confirm = false;
      clearTimeout(this._confirmTimer);
      this._unlock();
    });

    root.querySelector(".tile.climate")?.addEventListener("click", () => this._toggleClimate(this._data().climate === true));

    root.querySelector(".error")?.addEventListener("click", () => {
      this._error = null;
      this._render();
    });

    const form = root.querySelector(".pin");
    if (form) {
      const input = form.querySelector(".pin-input");
      input.addEventListener("focus", () => (this._busy = true));
      input.addEventListener("blur", () => {
        this._busy = false;
        if (this._dirty && !this._pin) this._render();
      });
      form.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const code = input.value.trim();
        if (code) this._unlock(code);
      });
      form.querySelector(".pin-cancel").addEventListener("click", () => {
        this._pin = false;
        this._busy = false;
        this._render();
      });
      setTimeout(() => input.focus(), 0);
    }
  }
}

const STYLES = `
  :host { display: block; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; }
  .card-header { padding: 16px 16px 0; font-size: 20px; font-weight: 500; color: var(--ha-card-header-color, var(--primary-text-color)); }
  .content { padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 12px; }
  .warning { color: var(--warning-color, #ffa600); }
  button { font: inherit; }
  .pulse { animation: pulse 1.6s ease-in-out infinite; }
  @keyframes pulse { 50% { opacity: .45; } }
  .spin svg { animation: spin 2.4s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* overview */
  .main { display: flex; gap: 8px; align-items: center; }
  .info { flex: none; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  .photo { position: relative; flex: 1; min-width: 0; cursor: pointer; margin: -4px -6px -4px 0; }
  .photo img { display: block; width: 100%; max-height: 150px; object-fit: contain; object-position: right center; user-select: none; }
  .photo.climate img { filter: drop-shadow(0 0 10px color-mix(in srgb, ${COLORS.climate} 55%, transparent)); }
  .badges { position: absolute; top: 0; left: 4px; display: flex; gap: 4px; }
  .badges.inline { position: static; margin-left: auto; align-self: flex-start; }
  .badge { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; color: var(--c);
    background: color-mix(in srgb, var(--c) 18%, var(--card-background-color, #fff)); box-shadow: 0 1px 3px rgba(0,0,0,.15); }
  .badge.spin svg { animation: spin 2.4s linear infinite; }
  .name { font-size: 13px; color: var(--secondary-text-color); font-weight: 500; display: flex; gap: 6px; align-items: baseline; flex-wrap: wrap; }
  .plate { font-size: 11px; font-weight: 600; letter-spacing: .04em; padding: 0 5px; border-radius: 4px; white-space: nowrap;
    border: 1px solid var(--divider-color, #d0d0d0); color: var(--secondary-text-color); }
  .soc, .range { display: flex; align-items: baseline; gap: 2px; cursor: pointer; line-height: 1; }
  .big { font-size: 44px; font-weight: 600; color: var(--primary-text-color); font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
  .unit { font-size: 20px; font-weight: 500; color: var(--secondary-text-color); }
  .range { gap: 4px; color: var(--secondary-text-color); }
  .range svg { align-self: center; }
  .mid { font-size: 22px; font-weight: 600; color: var(--primary-text-color); font-variant-numeric: tabular-nums; }
  .unit-s { font-size: 14px; color: var(--secondary-text-color); }
  .status { display: flex; flex-direction: column; gap: 5px; margin-top: -4px; }
  .lines { display: flex; flex-wrap: wrap; gap: 4px 16px; }
  .bar { position: relative; height: 8px; border-radius: 4px; background: var(--divider-color, #e0e0e0); margin: 3px 0 1px; }
  .bar-wrap { position: relative; }
  .bar-wrap.editable { padding: 7px 0; margin: -7px 0 -5px; }
  .bar-wrap.editable .bar { height: 10px; border-radius: 5px; }
  /* the range input covers the bar; it is wider by one thumb so the thumb centre matches the bar scale */
  .soc-slider { position: absolute; top: 0; bottom: 0; left: -11px; width: calc(100% + 22px); margin: 0; padding: 0;
    -webkit-appearance: none; appearance: none; background: transparent; touch-action: none;
    /* only the dot reacts: a tap or a scroll gesture on the bar must never move the value */
    pointer-events: none; }
  .soc-slider:focus { outline: none; }
  .soc-slider::-webkit-slider-runnable-track { background: transparent; height: 100%; }
  .soc-slider::-moz-range-track { background: transparent; }
  .soc-slider::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; margin-top: 0; border-radius: 50%; pointer-events: auto; cursor: grab;
    background: var(--card-background-color, #fff); border: 3px solid ${COLORS.charge}; box-sizing: border-box; box-shadow: 0 1px 4px rgba(0,0,0,.35); }
  .soc-slider::-moz-range-thumb { width: 22px; height: 22px; border-radius: 50%; box-sizing: border-box; pointer-events: auto; cursor: grab;
    background: var(--card-background-color, #fff); border: 3px solid ${COLORS.charge}; box-shadow: 0 1px 4px rgba(0,0,0,.35); }
  .soc-slider:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 4px color-mix(in srgb, ${COLORS.charge} 35%, transparent); }
  .soc-slider.pending::-webkit-slider-thumb { animation: pulse 1.4s ease-in-out infinite; }
  .target-val { font-weight: 600; color: var(--primary-text-color); }
  .target-hint.pending { color: ${COLORS.charge}; animation: pulse 1.4s ease-in-out infinite; }
  .sub svg { flex: none; align-self: center; }
  .bar-fill { position: absolute; inset: 0 auto 0 0; border-radius: 4px; background: var(--soc-color); transition: width .6s; }
  .bar-fill.charging { background: linear-gradient(90deg, var(--soc-color) 0%, color-mix(in srgb, var(--soc-color) 55%, #fff) 50%, var(--soc-color) 100%);
    background-size: 200% 100%; animation: flow 2s linear infinite; }
  @keyframes flow { from { background-position: 100% 0; } to { background-position: -100% 0; } }
  .bar-max { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: var(--primary-text-color); opacity: .55; border-radius: 1px; }
  .sub { display: flex; gap: 4px; flex-wrap: wrap; font-size: 12px; color: var(--secondary-text-color); }
  .target-label { display: inline-flex; align-items: center; gap: 3px; }
  .state { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 500; color: var(--primary-text-color); cursor: pointer; }
  .state-icon { flex: none; display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; color: var(--state-color);
    background: color-mix(in srgb, var(--state-color) 15%, transparent); }
  .alert { display: flex; align-items: flex-start; gap: 6px; font-size: 13px; line-height: 1.3; }
  .alert svg { flex: none; margin-top: 1px; }
  .alert.open { color: ${COLORS.open}; font-weight: 500; cursor: pointer; }
  .alert.ok { color: var(--secondary-text-color); }
  .alert.ok svg { color: ${COLORS.ok}; }
  .error { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 10px; font-size: 13px; cursor: pointer;
    color: ${COLORS.critical}; background: color-mix(in srgb, ${COLORS.critical} 10%, transparent); }

  /* controls */
  .controls { display: flex; flex-direction: column; gap: 10px; border-top: 1px solid var(--divider-color, #e0e0e0); padding-top: 12px; }
  .ctrl { display: flex; flex-direction: column; gap: 6px; }
  .ctrl-head { display: flex; align-items: center; gap: 10px; }
  .ctrl-icon { flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; color: var(--c);
    background: color-mix(in srgb, var(--c) 15%, transparent); }
  .ctrl-text { flex: 1; min-width: 0; }
  .ctrl-label { font-size: 14px; font-weight: 500; color: var(--primary-text-color); }
  .ctrl-desc { font-size: 12px; color: var(--secondary-text-color); }
  .ctrl-desc.pending { color: ${COLORS.charge}; animation: pulse 1.4s ease-in-out infinite; }
  .ctrl-value { font-size: 18px; font-weight: 600; color: var(--primary-text-color); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .slider-row { display: flex; align-items: center; gap: 6px; padding-left: 38px; }
  .slider { flex: 1; min-width: 0; -webkit-appearance: none; appearance: none; height: 6px; border-radius: 3px; margin: 0; cursor: pointer;
    background: linear-gradient(90deg, var(--c, ${COLORS.charge}) var(--p), var(--divider-color, #e0e0e0) var(--p)); }
  .slider::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; border-radius: 50%; background: #fff;
    border: 2px solid var(--c, ${COLORS.charge}); box-shadow: 0 1px 3px rgba(0,0,0,.3); }
  .slider::-moz-range-thumb { width: 18px; height: 18px; border-radius: 50%; background: #fff; border: 2px solid var(--c, ${COLORS.charge}); }
  .slider:disabled { opacity: .4; cursor: default; }
  .icon-btn { flex: none; width: 30px; height: 30px; border-radius: 50%; border: 0; display: grid; place-items: center; cursor: pointer;
    color: var(--primary-text-color); background: var(--secondary-background-color, rgba(127,127,127,.1)); }
  .icon-btn:disabled { opacity: .4; cursor: default; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; }
  .tile { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 12px; cursor: pointer; text-align: left;
    color: var(--primary-text-color); background: var(--secondary-background-color, rgba(127,127,127,.08));
    border: 1px solid transparent; transition: background .15s, border-color .15s; min-width: 0; }
  .tile:hover:not(:disabled) { border-color: color-mix(in srgb, var(--c) 45%, transparent); }
  .tile:disabled { cursor: default; }
  .tile.on { background: color-mix(in srgb, ${COLORS.climate} 12%, transparent); }
  .tile.confirm { border-color: ${COLORS.open}; background: color-mix(in srgb, ${COLORS.open} 12%, transparent); }
  .tile.busy { opacity: .8; }
  .tile-icon { flex: none; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; color: var(--c);
    background: color-mix(in srgb, var(--c) 16%, transparent); }
  .tile-text { display: flex; flex-direction: column; min-width: 0; }
  .tile-text b { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tile-text small { font-size: 11px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .wallbox { display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--divider-color, #e0e0e0); padding-top: 10px; }
  .wallbox .ctrl-icon { cursor: pointer; }
  .wallbox > .ctrl-head .ctrl-desc { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .wb-btn { flex: none; display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px 7px 10px; border-radius: 18px; border: 0;
    cursor: pointer; font-size: 13px; font-weight: 600; color: #fff; background: var(--c); white-space: nowrap; }
  .wb-btn:disabled { cursor: default; color: var(--secondary-text-color); background: var(--secondary-background-color, rgba(127,127,127,.12)); }
  .seg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; padding: 2px; border-radius: 12px;
    background: var(--secondary-background-color, rgba(127,127,127,.1)); }
  .seg-btn { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; min-width: 0; padding: 6px 4px;
    border: 0; border-radius: 10px; cursor: pointer; color: var(--secondary-text-color); background: transparent; transition: background .15s, color .15s; }
  .seg-btn b { display: inline-flex; align-items: center; gap: 3px; font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
  .seg-btn small { font-size: 11px; }
  .seg-btn.active { color: var(--primary-text-color); background: var(--card-background-color, #fff); box-shadow: 0 1px 3px rgba(0,0,0,.18); }
  .seg-btn.active b { color: ${COLORS.charge}; }
  .seg-btn:disabled { cursor: default; opacity: .5; }
  .seg-desc { font-size: 12px; color: var(--secondary-text-color); margin-top: -2px; }
  .seg-desc.pending { color: ${COLORS.charge}; animation: pulse 1.4s ease-in-out infinite; }
  .wallbox .ctrl { margin-top: 2px; }
  .pin { display: flex; gap: 6px; }
  .pin-input { flex: 1; min-width: 0; padding: 8px 10px; border-radius: 10px; font-size: 15px; letter-spacing: .2em;
    border: 1px solid var(--divider-color, #d0d0d0); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
  .pin-input::placeholder { letter-spacing: normal; }
  .pin button { padding: 8px 12px; border-radius: 10px; border: 0; cursor: pointer; font-size: 13px; font-weight: 600; }
  .pin-ok { color: #fff; background: ${COLORS.open}; }
  .pin-cancel { color: var(--primary-text-color); background: var(--secondary-background-color, rgba(127,127,127,.1)); }

  @media (max-width: 380px) {
    .big { font-size: 36px; }
    .slider-row { padding-left: 0; }
    .mid { font-size: 20px; }
  }
`;

/* ---------------------------------------------------------------- editor */

class MercedesEvCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
    else this._render();
  }

  _render() {
    if (!this._hass || !this._config) return;
    const lang = (this._hass.locale?.language || this._hass.language || "en").slice(0, 2);
    const labels = (I18N[lang] || I18N.en).editor;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => labels[s.name] || s.name;
      this._form.addEventListener("value-changed", (ev) => {
        const cfg = { ...ev.detail.value };
        if (cfg.entities) {
          const e = Object.fromEntries(Object.entries(cfg.entities).filter(([, v]) => v));
          if (Object.keys(e).length) cfg.entities = e;
          else delete cfg.entities;
        }
        this._config = cfg;
        fireEvent(this, "config-changed", { config: this._config });
      });
      this.appendChild(this._form);
    }
    const ent = (name, domain) => ({ name, selector: { entity: { domain } } });
    this._form.hass = this._hass;
    this._form.schema = [
      { name: "device", selector: { device: { integration: PLATFORM } } },
      { type: "grid", name: "", schema: [{ name: "title", selector: { text: {} } }, { name: "name", selector: { text: {} } }] },
      { name: "image", selector: { text: {} } },
      {
        type: "grid",
        name: "",
        schema: [
          { name: "show_controls", selector: { boolean: {} } },
          { name: "show_target", selector: { boolean: {} } },
          { name: "confirm_unlock", selector: { boolean: {} } },
          { name: "ask_pin", selector: { boolean: {} } },
        ],
      },
      { name: "target_step", selector: { number: { min: 1, max: 10, step: 1, mode: "box", unit_of_measurement: "%" } } },
      {
        type: "expandable",
        name: "",
        flatten: true,
        title: labels.wallbox,
        schema: [
          { name: "show_wallbox", selector: { boolean: {} } },
          { name: "wallbox", selector: { device: { integration: WB_PLATFORM } } },
          {
            type: "grid",
            name: "",
            schema: [
              { name: "wallbox_fast_current", selector: { number: { min: 6, max: 32, step: 1, mode: "box", unit_of_measurement: "A" } } },
              { name: "wallbox_slow_current", selector: { number: { min: 6, max: 32, step: 1, mode: "box", unit_of_measurement: "A" } } },
            ],
          },
          { name: "wallbox_battery_step", selector: { number: { min: 1, max: 20, step: 1, mode: "box", unit_of_measurement: "%" } } },
        ],
      },
      {
        type: "expandable",
        name: "entities",
        title: labels.entities,
        schema: [
          ent("soc", "sensor"),
          ent("range", "sensor"),
          ent("max_soc", ["number", "input_number"]),
          ent("charging_status", "sensor"),
          ent("charging_active", "binary_sensor"),
          ent("charging_power", "sensor"),
          ent("end_of_charge", "sensor"),
          ent("preclimate", "binary_sensor"),
          ent("preclimate_start", "button"),
          ent("preclimate_stop", "button"),
          ent("precond_switch", "switch"),
          ent("lock", "lock"),
          ent("lock_sensor", "sensor"),
          ent("windows", "binary_sensor"),
          ent("deck_lid", "binary_sensor"),
          ent("wb_mode", "select"),
          ent("wb_pv", "switch"),
          ent("wb_current", "number"),
          ent("wb_battery", "number"),
          ent("wb_start", "button"),
          ent("wb_stop", "button"),
          ent("wb_status", "sensor"),
          ent("wb_plug", "sensor"),
          ent("wb_reason", "sensor"),
          ent("wb_power", "sensor"),
        ],
      },
    ];
    this._form.data = { ...DEFAULTS, ...this._config };
  }
}

customElements.define("mercedes-ev-card", MercedesEvCard);
customElements.define("mercedes-ev-card-editor", MercedesEvCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "mercedes-ev-card",
  name: "Mercedes EV Card",
  description: "Elektro-Mercedes (Mercedes-Benz 2020 Integration): Ladestand, max. Ladestand, Reichweite, Vorklimatisierung, Schloss, offene Türen und Fenster – optional mit Fronius Wattpilot",
  preview: true,
  documentationURL: "https://github.com/zulu101/ha-mercedes-ev-card",
});

console.info(`%c MERCEDES-EV-CARD %c ${CARD_VERSION} `, "color:#fff;background:#00adef;font-weight:700", "color:#00adef;background:#fff");
