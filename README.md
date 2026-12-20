# Mercedes EV Card

Kompakte Lovelace-Karte für einen **elektrischen Mercedes-Benz** (z. B. GLB 250 / EQB) mit der HACS-Integration **[Mercedes-Benz 2020](https://github.com/ReneNulschDE/mbapi2020)** (`mbapi2020`).

**Anzeige**

- **Status-Symbole**: Schloss (grün = verriegelt, orange = entriegelt), Warnung bei offenen Türen oder Fenstern, Lüfter bei laufender Vorklimatisierung, Blitz beim Laden
- **Fahrzeugfoto (optional)**: Mit `image` zeigt die Karte rechts ein Bild deines Autos, die Status-Symbole liegen dann darauf. Ein Bild ist nicht enthalten (siehe [Eigenes Fahrzeugbild](#eigenes-fahrzeugbild)).
- **Ladestand** und **Reichweite**, Balken mit Markierung für den **maximalen Ladestand** sowie die Reichweite bei diesem Ladestand
- **Ladestatus** (Lädt · Leistung · Ende, Laden beendet, Nicht eingesteckt …)
- **Offene Türen und Fenster** im Klartext, z. B. „Tür vorne links, Heckklappe offen“, sonst „Alles geschlossen“

**Steuerung**

- **Maximalen Ladestand** direkt in der Ladestandsleiste einstellen: Der Punkt auf der Leiste markiert den maximalen Ladestand und lässt sich verschieben (10-%-Schritte, auch per Pfeiltasten). Darunter steht „Max. Ladestand 80 % · 343 km · Punkt ziehen zum Ändern“, während der Übertragung „Wird ans Fahrzeug übertragen …“. Werte unter dem Minimum der Integration (beim GLB 250 30 %) sind nicht möglich. Nur der Punkt selbst reagiert: Ein Tippen oder Wischen auf der Leiste (z. B. beim Scrollen auf einem Wand-Tablet) verändert den Wert nicht.
- **Verriegeln / Entriegeln**: Entriegeln mit Bestätigung (zweiter Tipp) und bei Bedarf PIN-Abfrage
- **Vorklimatisierung starten / stoppen**
- **Wallbox (optional, Fronius Wattpilot)**: siehe [Wallbox](#wallbox-fronius-wattpilot)

Ausgelöste Befehle bleiben sichtbar („Wird entriegelt …“), bis das Fahrzeug den neuen Zustand meldet. Meldet die Integration einen fehlgeschlagenen Befehl, zeigt die Karte den Fehler an.

Keine Abhängigkeiten, Deutsch und Englisch, Hell- und Dunkelmodus, visueller Editor.

## Voraussetzungen

Integration **Mercedes-Benz 2020** (mbapi2020). Die Karte findet das Fahrzeug und seine Entitäten automatisch über die Übersetzungsschlüssel der Integration, die Entitäts-IDs sind also egal:

| Rolle | Entität (Beispiel GLB 250) |
| :--- | :--- |
| `soc` | `sensor.…_state_of_charge` |
| `range` | `sensor.…_range_electric` |
| `range_max_soc` | `sensor.…_predicted_range_at_max_soc` |
| `max_soc` | `number.…_target_state_of_charge` |
| `charging_status`, `charging_active`, `charging_power`, `end_of_charge` | `sensor.…_charging_status`, `binary_sensor.…_charging_active`, `sensor.…_charging_power`, `sensor.…_end_of_charge` |
| `preclimate` | `binary_sensor.…_preclimate_status` |
| `preclimate_start`, `preclimate_stop` | `button.…_preclimate_start`, `button.…_preclimate_stop` (sonst `switch.…_vorklimatisierung`) |
| `lock` | `lock.…_lock` |
| `lock_sensor` | `sensor.…_lock` (Attribute: Türen, Heckklappe, Motorhaube) |
| `windows` | `binary_sensor.…_windows_closed` (Attribute: einzelne Fenster) |
| `deck_lid` | `binary_sensor.…_deck_lid` |
| `car` | `sensor.…_car` (Fehlermeldungen von Befehlen) |

### Wallbox (Fronius Wattpilot)

Ist die Integration **[Fronius Wattpilot Flex](https://github.com/JimboHamez/ha_wattpilot_flex)** (`wattpilot_flex`) eingerichtet, zeigt die Karte unter der Fahrzeugsteuerung einen Wallbox-Bereich. Die Wallbox wird automatisch gefunden (bei mehreren: `wallbox`), ausblenden mit `show_wallbox: false`.

- **Status**: warum gerade (nicht) geladen wird, z. B. „Lädt mit PV-Überschuss · 3,2 kW · 8,4 kWh“, „Wartet auf PV-Überschuss“, „Manuell gestoppt“, „Kein Auto angesteckt“
- **Laden starten / stoppen** in einer Taste: Während geladen wird, stoppt sie („Laden stoppen“), sonst startet sie („Laden starten“). Ohne angestecktes Auto ist sie gesperrt.
- **Modus** mit einem Tipp, jeweils mit kurzer Erklärung darunter:

| Modus | Was die Karte an der Wallbox einstellt |
| :--- | :--- |
| **PV-Überschuss** | Lademodus *Eco*, PV-Überschuss an, Ladestrom 16 A (damit der ganze Überschuss genutzt werden kann) |
| **Schnell (11 kW)** | Lademodus *Standard*, Ladestrom 16 A |
| **Langsam (4,2 kW)** | Lademodus *Standard*, Ladestrom 6 A |

  Ist an der Wallbox etwas anderes eingestellt (z. B. *Nächste Fahrt* oder 10 A), ist kein Modus markiert und die Karte zeigt die aktuelle Einstellung an. Die Stromstärken lassen sich mit `wallbox_fast_current` und `wallbox_slow_current` ändern.
- **Hausspeicher-Mindeststand** (nur im Modus PV-Überschuss): Schieberegler für die *PV-Batterie-Schwelle*. PV-Laden startet erst, wenn der Hausspeicher diesen Ladestand erreicht hat.

| Rolle | Entität (Beispiel Wattpilot) |
| :--- | :--- |
| `wb_mode` | `select.wattpilot_…_lademodus` |
| `wb_pv` | `switch.wattpilot_…_pv_uberschuss` |
| `wb_current` | `number.wattpilot_…_maximaler_ladestrom` (sonst `select.wattpilot_…_ladestrom_voreinstellung`) |
| `wb_battery` | `number.wattpilot_…_pv_batterie_schwelle` |
| `wb_start`, `wb_stop` | `button.wattpilot_…_laden_starten`, `button.wattpilot_…_laden_stoppen` |
| `wb_status`, `wb_plug`, `wb_reason` | `sensor.wattpilot_…_fahrzeugstatus`, `sensor.wattpilot_…_fahrzeug_verbunden`, `sensor.wattpilot_…_ladegrund` |
| `wb_power`, `wb_energy` | `sensor.wattpilot_…_ladeleistung`, `sensor.wattpilot_…_geladen_aktuelle_verbindung` |

„Laden stoppen“ bleibt an der Wallbox aktiv, bis du wieder „Laden starten“ tippst, auch wenn du den Modus wechselst.

### PIN zum Entriegeln

Das Entriegeln verlangt bei Mercedes eine PIN. Am einfachsten trägst du sie in den Optionen der Integration ein (**Einstellungen → Geräte & Dienste → Mercedes-Benz 2020 → Konfigurieren**). Dann entriegelt die Karte ohne Nachfrage. Ist keine PIN hinterlegt, fragt die Karte nach dem ersten Versuch danach. Die PIN wird nur für diesen einen Befehl verwendet und nirgends gespeichert. Mit `ask_pin: true` fragt die Karte immer.

## Installation

### HACS (benutzerdefiniertes Repository)

1. HACS → ⋮ → **Benutzerdefinierte Repositories** → `https://github.com/zulu101/ha-mercedes-ev-card`, Typ **Dashboard**.
2. **Mercedes EV Card** installieren und den Browser neu laden.

### Manuell

1. `mercedes-ev-card.js` nach `config/www/mercedes-ev-card.js` kopieren.
2. **Einstellungen → Dashboards → ⋮ → Ressourcen → Ressource hinzufügen**
   URL `/local/mercedes-ev-card.js`, Typ **JavaScript-Modul**.
3. Browser neu laden (ggf. Cache leeren).

## Konfiguration

Im Dashboard **Karte hinzufügen → Mercedes EV Card**. Das erste Elektrofahrzeug der Integration wird automatisch gewählt.

```yaml
type: custom:mercedes-ev-card
```

| Option | Typ | Standard | Beschreibung |
| :--- | :--- | :--- | :--- |
| `device` | string | automatisch | Fahrzeug-Gerät der Integration (bei mehreren Autos) |
| `title` | string | – | Überschrift der Karte |
| `name` | string | Modell | Name über dem Ladestand (ohne `name` wird zusätzlich das Kennzeichen angezeigt) |
| `image` | string | – | URL eines Fahrzeugbilds, z. B. `/local/glb250.webp`; Dateipfade wie `/homeassistant/www/…` werden umgewandelt (siehe unten) |
| `show_controls` | bool | `true` | Steuerung anzeigen |
| `show_target` | bool | `true` | Maximalen Ladestand in der Leiste verschiebbar machen (sonst nur Markierung) |
| `target_step` | number | `10` | Schrittweite des Reglers in % (Grenzen kommen aus der Entität, beim GLB 250 30–100 %) |
| `confirm_unlock` | bool | `true` | Entriegeln erst nach zweitem Tipp |
| `ask_pin` | bool | `false` | Beim Entriegeln immer nach der PIN fragen |
| `show_wallbox` | bool | `true` | Wallbox-Bereich anzeigen (nur wenn eine Wattpilot-Wallbox gefunden wird) |
| `wallbox` | string | automatisch | Wallbox-Gerät der Integration Fronius Wattpilot Flex |
| `wallbox_fast_current` | number | `16` | Ladestrom für „Schnell“ in A (16 A ≈ 11 kW) |
| `wallbox_slow_current` | number | `6` | Ladestrom für „Langsam“ in A (6 A ≈ 4,2 kW) |
| `wallbox_battery_step` | number | `5` | Schrittweite des Reglers für den Hausspeicher-Mindeststand in % |
| `entities` | map | – | Entitäten einzeln festlegen, Rollen siehe Tabellen oben |

### Beispiel: GLB 250 mit festen Entitäten

```yaml
type: custom:mercedes-ev-card
name: GLB 250
target_step: 5
entities:
  soc: sensor.w1n0000000a000000_state_of_charge
  range: sensor.w1n0000000a000000_range_electric
  range_max_soc: sensor.w1n0000000a000000_predicted_range_at_max_soc
  max_soc: number.aussenbereich_glb_250_target_state_of_charge
  charging_status: sensor.w1n0000000a000000_charging_status
  charging_active: binary_sensor.w1n0000000a000000_charging_active
  charging_power: sensor.w1n0000000a000000_charging_power
  end_of_charge: sensor.w1n0000000a000000_end_of_charge
  preclimate: binary_sensor.w1n0000000a000000_preclimate_status
  preclimate_start: button.aussenbereich_glb_250_preclimate_start
  preclimate_stop: button.aussenbereich_glb_250_preclimate_stop
  lock: lock.aussenbereich_glb_250_lock
  lock_sensor: sensor.w1n0000000a000000_lock
  windows: binary_sensor.w1n0000000a000000_windows_closed
  deck_lid: binary_sensor.w1n0000000a000000_deck_lid
```

Normalerweise ist das nicht nötig, `type: custom:mercedes-ev-card` reicht.

## Eigenes Fahrzeugbild

Die Karte bringt kein Foto mit. So bindest du eines ein:

1. Ein Bild des Autos besorgen, am besten **freigestellt** (transparenter Hintergrund, PNG oder WebP) im **Querformat**, etwa 500 px breit.
2. Nach `config/www/` kopieren, z. B. `config/www/glb250.webp` (über Samba, File editor oder Studio Code Server).
3. In der Karte eintragen:

```yaml
type: custom:mercedes-ev-card
image: /local/glb250.webp
```

Der Ordner `config/www/` ist im Browser unter `/local/` erreichbar. Trägst du stattdessen den Dateipfad ein, wie ihn File editor oder Studio Code Server anzeigen (`/homeassistant/www/glb250.webp` oder `/config/www/glb250.webp`), wandelt die Karte ihn selbst in `/local/glb250.webp` um.

Ohne `image` zeigt die Karte nur die Status-Symbole oben rechts.

## Bedienung

- Tipp auf Fahrzeug, Ladestand, Reichweite, Ladestatus oder den Hinweis „… offen“ öffnet den Verlauf der Entität.
- Tipp auf eine Fehlermeldung blendet sie aus.

## Demo

`demo/index.html` zeigt die Karte mit den Werten des GLB 250 und mehreren Szenarien (Laden, offene Türen, Vorklimatisierung, PIN-Abfrage) sowie einer simulierten Wattpilot-Wallbox. Lokal starten:

```bash
python3 -m http.server 8767
```

und `http://localhost:8767/demo/` öffnen.

## Lizenz

MIT. Die Icons stammen aus den Material Design Icons (Apache 2.0).
