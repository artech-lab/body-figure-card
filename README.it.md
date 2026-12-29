# Body Figure Card

[![HACS Default](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/default)
[![GitHub release](https://img.shields.io/github/v/release/artech-lab/body-figure-card)](https://github.com/artech-lab/body-figure-card/releases)
[![Validate](https://github.com/artech-lab/body-figure-card/actions/workflows/validate.yml/badge.svg)](https://github.com/artech-lab/body-figure-card/actions/workflows/validate.yml)
[![Licenza: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](LICENSE)

[English](README.md) | **Italiano**

Una card per le plance di Home Assistant dedicata alle bilance smart: la tua **composizione corporea**
disegnata come fasce colorate dentro una sagoma umana, il **peso** con la sua **variazione negli ultimi 7
giorni**, muscoli, grasso e ossa in kg e %, il **BMI** sulla scala OMS, l'**acqua corporea**, l'**età
metabolica**, il **body score** e l'**energia spesa** negli ultimi giorni, una fiamma per giorno.

Aggiungila e funziona: trova da sola la tua bilancia (Bodymiscale, Withings e la maggior parte delle
integrazioni per bilance) e le calorie bruciate contate dal telefono (Health Connect). Niente YAML, niente
helper, nessun riavvio.

<img src="https://raw.githubusercontent.com/artech-lab/body-figure-card/main/images/light-it.png" alt="La card con dati dimostrativi, in italiano con il tema chiaro" width="440">

<sub>Immagini realizzate con dati dimostrativi inventati.</sub>

## Funzionalità

- **Nessuna configurazione**: il sensore del peso e i sensori di composizione corporea dello stesso
  dispositivo vengono trovati in automatico, in qualsiasi lingua. Se sulla bilancia salgono più persone,
  scegli nell'editor visuale il sensore del peso di ciascuna: gli altri sensori seguono.
- **Sagoma a fasce**: muscoli, grasso e ossa dai piedi in su, poi il resto del peso, nelle proporzioni
  dell'ultima pesata; accanto le stesse parti in kg e %.
- **Variazione del peso** negli ultimi 7 giorni (o nel numero di giorni che vuoi), dalle statistiche a lungo
  termine di Home Assistant: esatta anche dopo mesi, e senza nulla da creare.
- **BMI** su una barra con le cinque fasce OMS, **acqua corporea**, **età metabolica**, **body score** (un
  anello da 0 a 100) e ora dell'ultima rilevazione.
- **Energia spesa**: una fiamma per ciascuno degli ultimi 7 giorni (da 3 a 14), riempita fino alle kcal del
  giorno: ambra chiaro fino al metabolismo basale (l'energia spesa a riposo), arancione sopra (l'attività).
- **Tutto è cliccabile**: ogni valore, fascia, riga e fiamma apre la finestra di dettaglio del suo sensore, col
  mouse o da tastiera.
- **La tua sagoma**: qualsiasi PNG (ricalcato nel browser) o icona MDI può sostituire quella integrata.
- **Unità**: kg, lb o st come le riporta il sensore del peso; sensori di composizione in % o in qualsiasi unità
  di massa.
- **Italiano e inglese**, secondo la lingua e il formato dei numeri del profilo di Home Assistant.
- **Aspetto nativo**: colori del tema, modalità chiara e scura, layout a sezioni, impaginazione stretta per le
  colonne piccole, editor visuale per ogni opzione.

## Requisiti

- Home Assistant 2024.8 o successivo.
- Un sensore del peso (`kg`, `lb` o `st`). La card si arricchisce con i sensori di composizione corporea dello
  stesso dispositivo: muscoli, grasso, ossa, acqua, BMI, età metabolica, ora dell'ultima rilevazione.
  - **Xiaomi Mi Body Composition Scale** e altre bilance con impedenza: l'integrazione
    [Bodymiscale](https://github.com/dckiller51/bodymiscale) li calcola tutti, e la card usa ogni sensore che
    crea.
  - **Withings**: peso, percentuale di grasso, massa muscolare, massa ossea e idratazione dell'integrazione
    Withings.
  - **Qualsiasi altra integrazione** (Renpho, Etekcity, Garmin, Fitdays, ESPHome...): i sensori con
    *muscle/muscoli*, *fat/grasso*, *bone/ossa*, *water/acqua* o *BMI* nel nome vengono riconosciuti;
    altrimenti sceglili nell'editor.
- Per la variazione del peso il sensore del peso deve avere uno `state_class` (ce l'ha in quasi tutte le
  integrazioni), così Home Assistant ne conserva le statistiche a lungo termine.
- Facoltativo, per la sezione dell'energia: un sensore delle **calorie totali bruciate**, cumulativo (`kcal`,
  `state_class: total_increasing`), su qualsiasi dispositivo: per esempio *Total calories burned*
  dell'integrazione Health Connect su un telefono Android. Il metabolismo basale di Bodymiscale traccia la
  linea tra riposo e attività.

## Installazione

### HACS (consigliata)

[![Apri Home Assistant e questo repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=artech-lab&repository=body-figure-card&category=plugin)

1. Premi il pulsante qui sopra, oppure apri HACS (*Marketplace* da Home Assistant 2026.11) e cerca
   **Body Figure Card** (non serve aggiungere un repository personalizzato: la card è nello store
   predefinito di HACS).
2. Scaricala. HACS aggiunge da solo la risorsa della plancia.
3. Ricarica la pagina del browser.

### Manuale

1. Scarica `body-figure-card.js` dall'[ultima release](https://github.com/artech-lab/body-figure-card/releases/latest)
   e copialo in `/config/www/`.
2. *Impostazioni → Plance → ⋮ → Risorse → Aggiungi risorsa*: URL `/local/body-figure-card.js`, tipo
   **Modulo JavaScript**.
3. Ricarica la pagina del browser.

## Utilizzo

In una plancia: *Modifica → Aggiungi scheda → Body Figure Card*. Non serve altro:

```yaml
type: custom:body-figure-card
```

Ogni valore apre la finestra di dettaglio (storico e informazioni) del suo sensore: il peso, la variazione, ogni
fascia della sagoma e ogni riga della composizione (il resto del peso apre il peso), il BMI, l'acqua, l'età
metabolica, il body score, l'ora dell'ultima rilevazione, ogni fiamma (il sensore delle calorie) e l'etichetta
della linea del basale (il metabolismo basale). Da tastiera si raggiungono con Tab e si aprono con Invio o
Spazio. Passando sopra una fiamma, o selezionandola, compaiono il giorno, le sue kcal e quelle dell'attività.

La card nasconde ciò che non può mostrare: un sensore mancante, `unknown` o `unavailable` nasconde la sua riga o
il suo riquadro. In una card stretta la sagoma e il peso si riducono un po'; sotto circa 310 pixel
di larghezza la sagoma si sposta sopra i valori.

### Come vengono trovati i sensori

1. **Peso**: tra i sensori in un'unità di massa che si chiamano *weight* (anche *peso*, *poids*, *Gewicht*) o
   hanno la device class `weight`, quello il cui dispositivo ha più sensori di composizione corporea;
   Bodymiscale per primo. Obiettivi, peso ideale, massa magra, massa priva di grasso e sensori di tendenza
   vengono esclusi.
2. **Il resto**, sullo stesso dispositivo del sensore del peso: muscoli, grasso, ossa (in % o in un'unità di
   massa), acqua (%, massa o litri), BMI, età metabolica, body score, metabolismo basale (in kcal, con un
   valore) e un sensore timestamp con l'ora dell'ultima rilevazione. Grasso viscerale, muscolo scheletrico,
   acqua intra- ed extracellulare non vengono usati per la composizione.
3. **Calorie**, su qualsiasi dispositivo (Health Connect sta sul telefono, non sulla bilancia): un sensore
   cumulativo in kcal (`state_class` `total_increasing` o `total`) che si chiama *total calories*, *calories
   burned* o *total energy* (anche *calorie totali*). Le calorie attive, basali e a riposo vengono escluse; se
   ce n'è più d'uno, vince quello aggiornato più di recente.

I sensori nascosti vengono ignorati. Ogni sensore si può impostare a mano nell'editor; l'editor salva solo i
sensori che cambi, così la card continua a seguire la tua bilancia.

### Come vengono disegnate le fasce

Ogni parte viene convertita nell'unità del peso (una percentuale del peso, o una massa in qualsiasi unità) e
disegnata come una fascia alta quanto la sua quota del peso, dai piedi in su: muscoli, grasso, ossa, poi
**Altro** (il peso che resta, quando è almeno lo 0,5%). Con Bodymiscale muscoli, grasso e ossa danno insieme
tutto il peso, quindi *Altro* non compare. Le righe accanto alla sagoma riportano le stesse parti in kg e %.

### La variazione del peso

La card legge le statistiche orarie a lungo termine del sensore del peso attorno al momento di 7 giorni fa
(`change_days`) e mostra la differenza con il peso attuale, in verde se è sceso e in rosso se è salito. Home
Assistant conserva le statistiche per sempre, quindi la variazione è corretta qualunque sia la conservazione del
recorder e in qualunque momento ti sia pesato. Se il sensore del peso non ha statistiche (manca lo
`state_class`), la variazione non viene mostrata; puoi indicare un tuo sensore con `change_entity`.

### L'energia spesa

La card legge le statistiche giornaliere a lungo termine (il `change` di ogni giorno) del sensore delle calorie
per gli ultimi 7 giorni (`energy_days`, da 3 a 14), oggi compreso come giornata in corso, con i giorni del fuso
orario del server di Home Assistant. Ogni fiamma si riempie dal basso su una scala comune a tutti i giorni (da
1.200 kcal, o meno se un giorno o il metabolismo basale è più basso, a 4.000 kcal, o più se un giorno è più
alto): ambra chiaro fino al metabolismo basale, un gradiente arancione sopra. Una linea tratteggiata segna il
metabolismo basale; il giorno più alto ha il valore in rosso grassetto; oggi è semitrasparente con un contorno
tratteggiato. La media nell'intestazione conta solo i giorni completi. Senza un sensore del metabolismo basale
non c'è la linea e il colore è uno solo. Con meno di due giorni di statistiche la card lo dice invece di
disegnare le fiamme.

### Body score ed età metabolica

Body score ed età metabolica sono stime proprietarie della bilancia e della sua app (per esempio Zepp Life, come
le calcola Bodymiscale), non misure cliniche.

## Configurazione

Tutte le opzioni sono facoltative e disponibili nell'editor visuale.

| Opzione | Predefinito | Descrizione |
| --- | --- | --- |
| `title` | nome della persona, altrimenti "Composizione corporea" (tradotto) | Titolo della card. Senza titolo la card usa il nome della persona di Bodymiscale del sensore del peso. |
| `icon` | `mdi:human-handsup` | Icona dell'intestazione. |
| `weight_entity` | trovato automaticamente | Sensore del peso. Gli altri sensori vengono cercati sul suo dispositivo. |
| `decimals` | `1` | Decimali dei pesi (0–3). |
| `change_days` | `7` | Giorni della variazione del peso (1–365). |
| `energy_days` | `7` | Giorni del grafico dell'energia (3–14). |
| `show_change` | `true` | Variazione sotto il peso. |
| `show_details` | `true` | Acqua ed età metabolica. |
| `show_bmi` | `true` | Barra del BMI. |
| `show_body_score` | `true` | Anello del body score nell'intestazione. |
| `show_energy` | `true` | Sezione dell'energia spesa. |
| `muscle_entity`, `fat_entity`, `bone_entity` | trovati automaticamente | Sensori di composizione corporea, in % o in un'unità di massa. |
| `muscle_name`, `fat_name`, `bone_name`, `other_name` | Muscoli, Grasso, Ossa, Altro (tradotti) | Nomi delle parti. |
| `muscle_color`, `fat_color`, `bone_color`, `other_color` | `#26a69a`, `#ff8a65`, `#90a4ae`, `#607d8b` | Colori delle fasce (qualsiasi colore CSS). |
| `water_entity` | trovato automaticamente | Acqua corporea, in %, in un'unità di massa o in litri. |
| `metabolic_age_entity` | trovato automaticamente | Età metabolica in anni. |
| `bmi_entity` | trovato automaticamente | BMI. |
| `body_score_entity` | trovato automaticamente | Body score (0–100). |
| `last_entity` | trovato automaticamente | Sensore timestamp con l'ora dell'ultima rilevazione. |
| `energy_entity` | trovato automaticamente | Sensore cumulativo delle calorie totali bruciate (kcal). |
| `bmr_entity` | trovato automaticamente | Metabolismo basale (kcal al giorno). |
| `change_entity` | nessuno | Un sensore con la variazione del peso, usato al posto delle statistiche. |
| `figure_image` | nessuna | URL di un'immagine da usare come sagoma (vedi sotto). |
| `figure_icon` | nessuna | Icona MDI da usare come sagoma se manca l'immagine, es. `mdi:human-female`. |

Vedi [`examples/`](examples) per una configurazione completa.

### La tua sagoma

`figure_image` accetta l'URL di qualsiasi immagine: un PNG con sfondo trasparente, oppure una figura scura su
fondo chiaro (o chiara su fondo scuro). La card ne ricalca il contorno nel browser, a 512 pixel, e lo usa come
sagoma; i buchi vengono mantenuti. Metti l'immagine in `/config/www/` e usa `/local/nome.png`. Le immagini di
altri siti funzionano solo se il sito lo consente (CORS); se l'immagine non si carica, la console del browser lo
segnala e resta la sagoma integrata.

### Opzioni della precedente versione inline

Se usavi la card come risorsa inline prima della pubblicazione, la sua configurazione continua a funzionare:
`total_entity`, `seg1_*` (muscoli), `seg2_*` (grasso), `seg3_*` (ossa), `rest_*` e `age_entity` vengono letti
come le nuove opzioni; `unit` e `seg*_is_percent` non servono più (le unità arrivano dai sensori). Apri l'editor
visuale e cambia una qualsiasi opzione per salvare la configurazione con i nuovi nomi. Per usare la nuova sagoma
integrata, togli `figure_image`.

## Categorie del BMI

La categoria segue la classificazione dell'Organizzazione Mondiale della Sanità per gli adulti [1]:

| BMI | Categoria |
| --- | --- |
| sotto 18,5 | Sottopeso |
| 18,5 – 24,9 | Normopeso |
| 25 – 29,9 | Sovrappeso (pre-obesità) |
| 30 – 34,9 | Obesità I |
| 35 – 39,9 | Obesità II |
| 40 e oltre | Obesità III |

La barra va da 15 a 40 con una fascia per categoria fino all'obesità di classe II.

Il BMI non distingue i muscoli dal grasso e queste categorie non valgono per bambini, adolescenti, donne in
gravidanza o atleti.

## Lingue

Italiano e inglese, per la card e per l'editor visuale. La lingua segue il profilo di Home Assistant (le varianti
regionali come `it-CH` usano la loro lingua); per qualsiasi altra lingua si usa l'inglese. Numeri, date e ore
seguono la lingua, il formato dei numeri e il formato dell'ora (12 o 24 ore) del profilo.

Per aggiungere una lingua, copia il blocco `en` di `BFC_I18N` in [`dist/body-figure-card.js`](dist/body-figure-card.js),
traduci i testi e apri una pull request: i test unitari controllano che ci siano tutte le chiavi e tutti i
segnaposto (`{n}`, `{value}`...). Scrivi lettere accentate e simboli così come sono, senza escape: il file è
UTF-8. I testi più lunghi vanno bene: le etichette si accorciano con i puntini (il testo completo è nel
tooltip), i valori mai.

## Risoluzione dei problemi

- **"Nessun sensore di peso trovato"**: la card non ha trovato sensori in kg, lb o st che sembrino un peso.
  Sceglilo nell'editor.
- **Una parte manca o è sbagliata**: scegli il suo sensore nell'editor (*Composizione corporea*). I sensori di
  composizione devono essere in % o in un'unità di massa.
- **Nessuna variazione del peso**: il sensore del peso deve avere uno `state_class` e un po' di storia; il primo
  valore compare quando Home Assistant ha statistiche di `change_days` giorni fa. Controlla il sensore in
  *Strumenti per sviluppatori → Statistiche*.
- **Niente sezione dell'energia, o "Dati insufficienti"**: il sensore delle calorie deve essere cumulativo in
  kcal con uno `state_class`; sceglilo nell'editor (*Altri sensori*) se non è stato trovato. Il grafico ha
  bisogno delle statistiche di almeno due giorni.
- **L'immagine personalizzata non viene usata**: apri la console del browser (F12): una riga che inizia con
  `BODY-FIGURE-CARD: could not trace` indica il motivo (di solito un URL sbagliato o un sito senza CORS).
- **La card non compare nell'elenco delle schede**: ricarica la pagina del browser svuotando la cache dopo
  l'installazione o l'aggiornamento.
- **Due copie caricate**: la console del browser avvisa quando la card è caricata due volte (per esempio una
  precedente risorsa inline e HACS): tieni solo `/hacsfiles/body-figure-card/body-figure-card.js`.

## Sviluppo

```bash
npm test             # test unitari di ricerca dei sensori, unità, statistiche, energia, ricalco, traduzioni e codifica (Node 20+)
npm install && npx playwright install chromium   # una volta, per i comandi sotto
npm run test:e2e     # test nel browser con un Home Assistant simulato
npm run screenshots  # rigenera le immagini in images/ con dati dimostrativi
npm run figure       # ricalca di nuovo assets/figure.png nella sagoma integrata
```

## Avvertenze

Questa card mostra i valori calcolati dalla bilancia, dal telefono e dalle loro integrazioni; non è un dispositivo
medico e non fornisce consigli medici. La composizione corporea misurata dalle bilance domestiche è una stima;
body score ed età metabolica sono stime proprietarie della bilancia o della sua app (Zepp Life), non misure
cliniche. Bodymiscale,
Withings e gli altri nomi di prodotti appartengono ai rispettivi proprietari; questo progetto non è affiliato a
loro.

## Bibliografia

1. World Health Organization. *Obesity: preventing and managing the global epidemic. Report of a WHO
   consultation.* WHO Technical Report Series 894, Ginevra, 2000. [PMID 11234459](https://pubmed.ncbi.nlm.nih.gov/11234459/)

## Licenza

Copyright © 2026 The body-figure-card contributors. Distribuita con licenza
[GNU General Public License v3.0 o successiva](LICENSE). La sagoma integrata (`assets/figure.png`) fa parte del
progetto ed è distribuita con la stessa licenza.
